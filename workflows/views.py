"""
workflows/views.py

API views for the Workflows app — creating, managing, and validating
node-edge workflow graphs.

Views
-----
WorkflowViewSet     — CRUD for Workflow records; also exposes nested node and edge
                      CRUD via @action endpoints and a bulk-graph-replace action.
WorkflowNodeViewSet — flat CRUD for WorkflowNode records (all user-accessible nodes).
WorkflowEdgeViewSet — flat CRUD for WorkflowEdge records (all user-accessible edges).
WorkflowsOverviewView — health check / metadata summary endpoint.
WorkflowValidateView  — validate a workflow graph payload without persisting it.

URL layout (mounted at /api/workflows/)
----------------------------------------
  GET/POST           /api/workflows/                        list / create workflow
  GET/PUT/PATCH/DEL  /api/workflows/{id}/                   workflow detail
  GET/POST           /api/workflows/{id}/nodes/             nested node list / add
  GET/PUT/PATCH/DEL  /api/workflows/{id}/nodes/{node_id}/   nested node detail (by node_id string)
  GET/POST           /api/workflows/{id}/edges/             nested edge list / add
  GET/PUT/PATCH/DEL  /api/workflows/{id}/edges/{edge_pk}/   nested edge detail (by integer PK)
  POST               /api/workflows/{id}/bulk-update/       atomic replace of all nodes + edges
  POST               /api/workflows/{id}/validate/          structural analysis of a saved workflow
  POST               /api/workflows/{id}/simulate/          BFS execution simulation of a saved workflow
  GET/POST           /api/workflows/nodes/                  flat node list / create
  GET/PUT/PATCH/DEL  /api/workflows/nodes/{id}/             flat node detail
  GET/POST           /api/workflows/edges/                  flat edge list / create
  GET/PUT/PATCH/DEL  /api/workflows/edges/{id}/             flat edge detail
  GET                /api/workflows/overview/               metadata / health check
  POST               /api/workflows/validate/               pre-flight graph validation

Security
--------
Every ViewSet restricts its queryset to workflows (and nodes/edges within them)
that belong to projects where the requesting user is either the creator or a
ProjectMember.  perform_create() and perform_update() additionally validate
that the project FK in the request body refers to an accessible project,
preventing IDOR attacks where a user submits another user's project PK.
"""

from django.db import models as db_models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from projects.activity import log_project_activity
from projects.permissions import assert_project_write_access, has_project_access

from .models import Workflow, WorkflowEdge, WorkflowNode
from .serializers import (
    WorkflowBulkSerializer,
    WorkflowEdgeSerializer,
    WorkflowGraphValidationSerializer,
    WorkflowListSerializer,
    WorkflowNodeSerializer,
    WorkflowSerializer,
)


def _user_workflow_filter(user):
    """Return a Q object scoping workflows to the requesting user's projects."""
    return (
        db_models.Q(project__created_by=user) |
        db_models.Q(project__members__user=user)
    )


def _analyze_graph(nodes_data, edges_data):
    """
    Structural analysis of a workflow graph.

    Works on plain dicts so it can be used both for in-memory payloads
    (standalone validate endpoint) and for saved records (validate action).

    Parameters
    ----------
    nodes_data : list[dict]  — each dict must have 'node_id' and 'node_type'.
    edges_data : list[dict]  — each dict must have 'source_node_id' and 'target_node_id'.

    Returns
    -------
    (errors, warnings) — two lists of dicts, each with keys:
      code      : str  — machine-readable error code.
      message   : str  — human-readable description.
      node_id   : str|None — relevant node_id when applicable.
    """
    errors = []
    warnings = []

    if not nodes_data:
        errors.append({'code': 'no_nodes', 'message': 'Workflow has no nodes.', 'node_id': None})
        return errors, warnings

    # Build adjacency maps.
    outgoing = {n['node_id']: [] for n in nodes_data}
    incoming = {n['node_id']: [] for n in nodes_data}
    for edge in edges_data:
        src, tgt = edge['source_node_id'], edge['target_node_id']
        if src in outgoing and tgt in incoming:
            outgoing[src].append(tgt)
            incoming[tgt].append(src)

    # Start / end node presence.
    start_nodes = [n for n in nodes_data if n['node_type'] == 'start']
    end_nodes   = [n for n in nodes_data if n['node_type'] == 'end']
    if not start_nodes:
        errors.append({'code': 'no_start_node', 'message': 'Workflow has no start node.', 'node_id': None})
    if not end_nodes:
        errors.append({'code': 'no_end_node', 'message': 'Workflow has no end node.', 'node_id': None})

    # Dead-end non-end nodes (no outgoing edges).
    for node in nodes_data:
        nid = node['node_id']
        if node['node_type'] != 'end' and not outgoing[nid]:
            warnings.append({
                'code': 'dead_end',
                'message': f'Node "{nid}" ({node.get("label", nid)}) has no outgoing edges.',
                'node_id': nid,
            })
        if node['node_type'] != 'start' and not incoming[nid]:
            warnings.append({
                'code': 'no_incoming',
                'message': f'Node "{nid}" ({node.get("label", nid)}) has no incoming edges and may be unreachable.',
                'node_id': nid,
            })

    # Cycle detection via DFS colouring (WHITE=0, GRAY=1, BLACK=2).
    WHITE, GRAY, BLACK = 0, 1, 2
    color = {n['node_id']: WHITE for n in nodes_data}
    cycle_found = [False]

    def _dfs(node_id):
        color[node_id] = GRAY
        for neighbor in outgoing.get(node_id, []):
            if color.get(neighbor) == GRAY:
                cycle_found[0] = True
                return
            if color.get(neighbor) == WHITE:
                _dfs(neighbor)
        color[node_id] = BLACK

    for node in nodes_data:
        if color[node['node_id']] == WHITE:
            _dfs(node['node_id'])

    if cycle_found[0]:
        errors.append({
            'code': 'cycle_detected',
            'message': 'Workflow contains a cycle — execution would loop indefinitely.',
            'node_id': None,
        })

    # Reachability from the first start node.
    if start_nodes:
        reachable = set()
        stack = [start_nodes[0]['node_id']]
        while stack:
            current = stack.pop()
            if current in reachable:
                continue
            reachable.add(current)
            stack.extend(outgoing.get(current, []))

        for node in nodes_data:
            nid = node['node_id']
            if nid not in reachable and node['node_type'] != 'start':
                warnings.append({
                    'code': 'unreachable',
                    'message': f'Node "{nid}" ({node.get("label", nid)}) cannot be reached from the start node.',
                    'node_id': nid,
                })

    return errors, warnings


def _simulate_graph(nodes, edges, start_node_id=None):
    """
    BFS simulation of a saved workflow graph.

    Visits all reachable nodes starting from the designated start node.
    For condition/branching nodes all outgoing edges are followed simultaneously
    (the simulation shows every reachable path, not one specific branch).

    Parameters
    ----------
    nodes          : list[WorkflowNode]
    edges          : list[WorkflowEdge]  (source_node / target_node must be prefetched)
    start_node_id  : str|None — if None uses the first 'start' node found.

    Returns
    -------
    (result_dict, error_message)
    On success: (dict, None).  On failure: (None, str).
    """
    node_map = {n.node_id: n for n in nodes}

    # Build adjacency: node_id → list of {target, edge_label}.
    outgoing = {n.node_id: [] for n in nodes}
    for edge in edges:
        outgoing[edge.source_node.node_id].append({
            'target': edge.target_node.node_id,
            'edge_label': edge.label or '',
        })

    start_nodes = [n for n in nodes if n.node_type == 'start']
    if not start_nodes:
        return None, 'No start node found in this workflow.'

    if start_node_id:
        if start_node_id not in node_map:
            return None, f'start_node_id "{start_node_id}" not found in this workflow.'
        start = node_map[start_node_id]
    else:
        start = start_nodes[0]

    # BFS traversal.
    path = []
    visited = set()
    queue = [(start.node_id, None, '')]  # (current_id, came_from_id, edge_label)
    step = 1

    while queue:
        current_id, came_from, edge_label = queue.pop(0)
        if current_id in visited:
            continue
        visited.add(current_id)

        node = node_map[current_id]
        entry = {
            'step': step,
            'node_id': node.node_id,
            'node_type': node.node_type,
            'node_type_display': node.get_node_type_display(),
            'label': node.label,
            'description': node.description or '',
        }
        if came_from:
            entry['came_from'] = came_from
        if edge_label:
            entry['via_edge'] = edge_label

        path.append(entry)
        step += 1

        for next_edge in outgoing[current_id]:
            if next_edge['target'] not in visited:
                queue.append((next_edge['target'], current_id, next_edge['edge_label']))

    end_nodes_reached = [p for p in path if p['node_type'] == 'end']

    return {
        'simulation_path': path,
        'steps_executed': len(path),
        'end_nodes_reached': end_nodes_reached,
        'completed': len(end_nodes_reached) > 0,
        'unvisited_nodes': [
            {'node_id': n.node_id, 'node_type': n.node_type, 'label': n.label}
            for n in nodes if n.node_id not in visited
        ],
    }, None


# ==================== WORKFLOW ====================

class WorkflowViewSet(viewsets.ModelViewSet):
    """
    CRUD for Workflow records plus nested node/edge management and bulk-graph replace.

    List endpoints (GET /api/workflows/)
    ----------------------------------------
    Returns all workflows in projects where the requesting user is the creator
    or a ProjectMember.  Uses WorkflowListSerializer (counts only, no node/edge arrays).

    Query parameters
    ----------------
    ?project=<id>    — filter by project PK.
    ?status=<str>    — filter by status ('draft', 'active', 'archived').

    Detail endpoints (GET /api/workflows/{id}/)
    -------------------------------------------
    Returns the full workflow with nested nodes and edges (WorkflowSerializer).

    Create / update (POST, PUT, PATCH)
    ------------------------------------
    Accepts workflow metadata fields (name, description, status, project).
    'project' is optional and scoped to the user's projects — attempting to set
    a project the user cannot access raises 403 PermissionDenied.

    Nested node endpoints
    ---------------------
    GET/POST           /api/workflows/{id}/nodes/
    GET/PUT/PATCH/DEL  /api/workflows/{id}/nodes/{node_id}/

    Nested edge endpoints
    ---------------------
    GET/POST           /api/workflows/{id}/edges/
    GET/PUT/PATCH/DEL  /api/workflows/{id}/edges/{edge_pk}/

    Bulk update endpoint
    --------------------
    POST /api/workflows/{id}/bulk-update/
    Atomically replaces all nodes and edges in the workflow from a single payload.
    Useful for saving the full canvas state from a drag-and-drop editor.

    lookup_value_regex
    ------------------
    Restricted to '\\d+' so URL segments like 'nodes' and 'edges' do not
    accidentally match the {pk} pattern before the flat ViewSet routes.
    """

    permission_classes = [permissions.IsAuthenticated]
    lookup_value_regex = r'\d+'

    def get_serializer_class(self):
        if self.action == 'list':
            return WorkflowListSerializer
        if self.action in ('create', 'bulk_update_action'):
            return WorkflowBulkSerializer
        return WorkflowSerializer

    def list(self, request, *args, **kwargs):
        """
        GET /api/workflows/

        Returns the standard overview envelope the frontend workflow page expects,
        with the user's workflow list embedded under 'results'.

        Response shape:
          {
            "page": "Workflows",
            "status": "ready",
            "description": "...",
            "count": <int>,
            "results": [ <WorkflowListSerializer items> ]
          }
        """
        qs = self.filter_queryset(self.get_queryset())
        serializer = WorkflowListSerializer(
            qs, many=True, context=self.get_serializer_context()
        )
        return Response({
            'page': 'Workflows',
            'status': 'ready',
            'description': 'Backend endpoint for live Workflows metadata.',
            'count': qs.count(),
            'results': serializer.data,
        })

    def get_queryset(self):
        """Filter to workflows in the user's accessible projects."""
        user = self.request.user
        qs = Workflow.objects.filter(
            _user_workflow_filter(user)
        ).select_related('project').distinct()

        project_id = self.request.query_params.get('project')
        status_param = self.request.query_params.get('status')
        if project_id:
            qs = qs.filter(project_id=project_id)
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def _assert_project_access(self, project, user, require_write=False):
        """
        Raise 403 if the user is not a member or creator of the project, or
        — when require_write=True — if they are a 'reviewer' on it.
        """
        if project is None:
            return
        if not has_project_access(project, user):
            raise PermissionDenied('You do not have access to this project.')
        if require_write:
            assert_project_write_access(project, user)

    def perform_create(self, serializer):
        """Validate project access before creating the workflow."""
        project = serializer.validated_data.get('project')
        self._assert_project_access(project, self.request.user, require_write=True)
        workflow = serializer.save()
        if workflow.project:
            log_project_activity(
                workflow.project,
                self.request.user,
                'created',
                f'Created workflow: {workflow.name}',
                {'workflow_id': workflow.id},
                object_type='workflow',
                object_id=workflow.id,
                target_name=workflow.name,
            )

    def perform_update(self, serializer):
        """Validate project access before updating (supports changing the project FK)."""
        project = serializer.validated_data.get('project', serializer.instance.project)
        self._assert_project_access(project, self.request.user, require_write=True)
        workflow = serializer.save()
        if workflow.project:
            log_project_activity(
                workflow.project,
                self.request.user,
                'updated',
                f'Updated workflow: {workflow.name}',
                {'workflow_id': workflow.id},
                object_type='workflow',
                object_id=workflow.id,
                target_name=workflow.name,
            )

    def perform_destroy(self, instance):
        """Reviewers may not delete a workflow."""
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

    # ==================== NESTED NODES ====================

    @action(detail=True, methods=['get', 'post'], url_path='nodes')
    def nodes(self, request, pk=None):
        """
        GET  /api/workflows/{id}/nodes/
          Returns the ordered list of all nodes in the workflow.
          Query param: ?node_type=<str> to filter by node type.

        POST /api/workflows/{id}/nodes/
          Add a new node to the workflow.  node_id must be unique within
          the workflow — a 400 is returned if it already exists.
          The 'workflow' field is injected automatically; do not include it in the body.

          Body:
            node_id    (string, required) — e.g. 'step-1'
            node_type  (string, required) — start|task|approval|condition|notification|end
            label      (string, required)
            description (string, optional)
            x, y       (float, optional)  — canvas position
            config     (object, optional) — node-type-specific settings
        """
        workflow = self.get_object()

        if request.method == 'GET':
            node_type = request.query_params.get('node_type')
            qs = workflow.nodes.all()
            if node_type:
                qs = qs.filter(node_type=node_type)
            return Response(WorkflowNodeSerializer(qs, many=True).data)

        assert_project_write_access(workflow.project, request.user)
        serializer = WorkflowNodeSerializer(
            data=request.data,
            context={'request': request, 'workflow': workflow},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(workflow=workflow)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=['get', 'put', 'patch', 'delete'],
        url_path=r'nodes/(?P<node_id>[^/.]+)',
    )
    def node_detail(self, request, pk=None, node_id=None):
        """
        GET    /api/workflows/{id}/nodes/{node_id}/
          Retrieve a single node by its string node_id.

        PUT    /api/workflows/{id}/nodes/{node_id}/
          Full update.  All required fields (node_type, label, etc.) must be sent.

        PATCH  /api/workflows/{id}/nodes/{node_id}/
          Partial update.  Only fields included in the body are changed.

        DELETE /api/workflows/{id}/nodes/{node_id}/
          Delete the node. All edges connected to it are also deleted (CASCADE).
        """
        workflow = self.get_object()
        node = get_object_or_404(WorkflowNode, workflow=workflow, node_id=node_id)

        if request.method == 'GET':
            return Response(WorkflowNodeSerializer(node).data)

        assert_project_write_access(workflow.project, request.user)
        if request.method == 'DELETE':
            node.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        partial = request.method == 'PATCH'
        serializer = WorkflowNodeSerializer(
            node,
            data=request.data,
            partial=partial,
            context={'request': request, 'workflow': workflow},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    # ==================== NESTED EDGES ====================

    @action(detail=True, methods=['get', 'post'], url_path='edges')
    def edges(self, request, pk=None):
        """
        GET  /api/workflows/{id}/edges/
          Returns all edges in the workflow with source/target node details.

        POST /api/workflows/{id}/edges/
          Add a new edge between two existing nodes in this workflow.
          'source_node' and 'target_node' are the INTEGER PKs of WorkflowNode.
          The serializer validates they both belong to this workflow.

          Body:
            source_node  (integer, required) — PK of the source WorkflowNode
            target_node  (integer, required) — PK of the target WorkflowNode
            label        (string, optional)  — e.g. 'approved', 'rejected'
            config       (object, optional)
        """
        workflow = self.get_object()

        if request.method == 'GET':
            qs = workflow.edges.select_related('source_node', 'target_node').all()
            return Response(
                WorkflowEdgeSerializer(
                    qs, many=True,
                    context={'workflow': workflow, 'request': request},
                ).data
            )

        assert_project_write_access(workflow.project, request.user)
        serializer = WorkflowEdgeSerializer(
            data=request.data,
            context={'workflow': workflow, 'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(workflow=workflow)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=['get', 'put', 'patch', 'delete'],
        url_path=r'edges/(?P<edge_pk>[^/.]+)',
    )
    def edge_detail(self, request, pk=None, edge_pk=None):
        """
        GET    /api/workflows/{id}/edges/{edge_pk}/
          Retrieve a single edge by its integer database PK.

        PUT    /api/workflows/{id}/edges/{edge_pk}/
          Full update.  source_node and target_node must be sent.

        PATCH  /api/workflows/{id}/edges/{edge_pk}/
          Partial update.

        DELETE /api/workflows/{id}/edges/{edge_pk}/
          Delete the edge only (nodes are unaffected).
        """
        workflow = self.get_object()
        try:
            edge = WorkflowEdge.objects.select_related(
                'source_node', 'target_node'
            ).get(workflow=workflow, pk=edge_pk)
        except (WorkflowEdge.DoesNotExist, ValueError, TypeError):
            return Response({'detail': 'Edge not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            return Response(
                WorkflowEdgeSerializer(
                    edge, context={'workflow': workflow, 'request': request}
                ).data
            )

        assert_project_write_access(workflow.project, request.user)
        if request.method == 'DELETE':
            edge.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        partial = request.method == 'PATCH'
        serializer = WorkflowEdgeSerializer(
            edge,
            data=request.data,
            partial=partial,
            context={'workflow': workflow, 'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    # ==================== BULK GRAPH REPLACE ====================

    @action(detail=True, methods=['post'], url_path='bulk-update')
    def bulk_update_action(self, request, pk=None):
        """
        POST /api/workflows/{id}/bulk-update/

        Atomically replaces ALL nodes and edges in the workflow from a single
        payload.  All existing nodes (and their edges) are deleted first, then
        the new graph is created inside a single database transaction.

        Use this endpoint to save the full canvas state from a drag-and-drop
        workflow editor where the client holds the complete graph in memory.

        Body: same schema as POST /api/workflows/ (WorkflowBulkSerializer).
          name        (optional) — update the workflow name at the same time.
          description (optional) — update the description.
          status      (optional) — update the status.
          nodes       (list)     — the new nodes list (replaces all existing nodes).
          edges       (list)     — the new edges list (replaces all existing edges).

        Returns: full WorkflowSerializer response (includes nested nodes + edges).
        """
        workflow = self.get_object()
        assert_project_write_access(workflow.project, request.user)
        serializer = WorkflowBulkSerializer(
            workflow,
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        if updated.project:
            log_project_activity(
                updated.project,
                request.user,
                'updated',
                f'Updated workflow graph: {updated.name}',
                {'workflow_id': updated.id},
                object_type='workflow',
                object_id=updated.id,
                target_name=updated.name,
            )
        return Response(
            WorkflowSerializer(updated, context={'request': request}).data
        )

    # ==================== VALIDATE SAVED WORKFLOW ====================

    @action(detail=True, methods=['post'], url_path='validate')
    def validate_graph(self, request, pk=None):
        """
        POST /api/workflows/{id}/validate/

        Structural analysis of a saved workflow graph — does not modify anything.

        Checks performed
        ----------------
        - At least one 'start' node and one 'end' node exist.
        - No node (other than 'end') is a dead-end (has no outgoing edges).
        - No node (other than 'start') is orphaned (has no incoming edges).
        - No cycles exist in the graph (would cause infinite execution).
        - All nodes are reachable from the first start node.

        Response
        --------
        {
          "valid":        bool,
          "workflow_id":  int,
          "workflow_name": str,
          "status":       str,
          "node_count":   int,
          "edge_count":   int,
          "errors":   [ {"code": str, "message": str, "node_id": str|null} ],
          "warnings": [ {"code": str, "message": str, "node_id": str|null} ]
        }

        HTTP 200 is always returned regardless of validity — check the 'valid' field.
        """
        workflow = self.get_object()
        nodes = list(workflow.nodes.all())
        edges = list(
            workflow.edges.select_related('source_node', 'target_node').all()
        )

        # Convert to the dict format _analyze_graph expects.
        nodes_data = [
            {'node_id': n.node_id, 'node_type': n.node_type, 'label': n.label}
            for n in nodes
        ]
        edges_data = [
            {'source_node_id': e.source_node.node_id, 'target_node_id': e.target_node.node_id}
            for e in edges
        ]

        errors, warnings = _analyze_graph(nodes_data, edges_data)

        return Response({
            'valid': len(errors) == 0,
            'workflow_id': workflow.id,
            'workflow_name': workflow.name,
            'status': workflow.status,
            'node_count': len(nodes),
            'edge_count': len(edges),
            'errors': errors,
            'warnings': warnings,
        })

    # ==================== SIMULATE SAVED WORKFLOW ====================

    @action(detail=True, methods=['post'], url_path='simulate')
    def simulate(self, request, pk=None):
        """
        POST /api/workflows/{id}/simulate/

        BFS simulation of a saved workflow graph — does not modify anything.

        The simulation visits every node reachable from the chosen start node.
        For branching / condition nodes ALL outgoing edges are followed so the
        response shows every reachable path, not a single deterministic branch.

        Body (all optional)
        -------------------
        start_node_id : str — node_id of the start node to begin from.
                              Defaults to the first 'start'-type node found.

        Response
        --------
        {
          "workflow_id":   int,
          "workflow_name": str,
          "start_node_id": str,
          "simulation_path": [
            {
              "step":              int,
              "node_id":           str,
              "node_type":         str,
              "node_type_display": str,
              "label":             str,
              "description":       str,
              "came_from":         str|absent,   — node_id of the previous node
              "via_edge":          str|absent    — label of the traversed edge
            }, ...
          ],
          "steps_executed":    int,
          "end_nodes_reached": [ <path entries for end nodes> ],
          "completed":         bool,   — true if at least one end node was reached
          "unvisited_nodes":   [ {"node_id": str, "node_type": str, "label": str} ]
        }
        """
        workflow = self.get_object()
        nodes = list(workflow.nodes.all())
        edges = list(
            workflow.edges.select_related('source_node', 'target_node').all()
        )

        if not nodes:
            return Response(
                {'detail': 'Workflow has no nodes to simulate.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        start_node_id = request.data.get('start_node_id') or None
        result, error = _simulate_graph(nodes, edges, start_node_id)

        if error:
            return Response({'detail': error}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'workflow_id': workflow.id,
            'workflow_name': workflow.name,
            'start_node_id': result['simulation_path'][0]['node_id'] if result['simulation_path'] else None,
            **result,
        })


# ==================== FLAT NODE VIEWSET ====================

class WorkflowNodeViewSet(viewsets.ModelViewSet):
    """
    Flat CRUD for WorkflowNode records across all user-accessible workflows.

    Used when you want to manage nodes without going through the workflow URL.
    For in-workflow node management prefer the nested endpoints on WorkflowViewSet.

    Query parameters
    ----------------
    ?workflow=<id>   — filter nodes belonging to a specific workflow.
    ?node_type=<str> — filter by node type (start, task, approval, etc.).

    Create (POST /api/workflows/nodes/)
    ------------------------------------
    'workflow' must be provided in the request body as an integer PK.
    The view validates that the workflow belongs to a project the requesting
    user can access before saving.  The 'workflow' field in the serializer is
    read-only (injected by perform_create), so it will not appear in validated_data.

    lookup_value_regex
    ------------------
    Restricted to '\\d+' (integer PKs only).
    """

    serializer_class = WorkflowNodeSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_value_regex = r'\d+'

    def get_queryset(self):
        user = self.request.user
        qs = WorkflowNode.objects.filter(
            db_models.Q(workflow__project__created_by=user) |
            db_models.Q(workflow__project__members__user=user)
        ).select_related('workflow').distinct()

        workflow_id = self.request.query_params.get('workflow')
        node_type = self.request.query_params.get('node_type')
        if workflow_id:
            qs = qs.filter(workflow_id=workflow_id)
        if node_type:
            qs = qs.filter(node_type=node_type)
        return qs

    def _resolve_and_check_workflow(self, workflow_id, require_write=False):
        """Look up the workflow by PK and check the user has project access."""
        user = self.request.user
        try:
            workflow = Workflow.objects.select_related('project__members').get(pk=workflow_id)
        except Workflow.DoesNotExist:
            raise ValidationError({'workflow': 'Workflow not found.'})
        if workflow.project and not has_project_access(workflow.project, user):
            raise PermissionDenied('You do not have access to this workflow.')
        if require_write:
            assert_project_write_access(workflow.project, user)
        return workflow

    def get_serializer_context(self):
        """Inject the workflow into context when the instance is already loaded."""
        ctx = super().get_serializer_context()
        if hasattr(self, '_current_workflow'):
            ctx['workflow'] = self._current_workflow
        return ctx

    def perform_create(self, serializer):
        """
        Validate project access and inject the workflow FK.

        'workflow' is read-only in WorkflowNodeSerializer; the PK is read
        directly from request.data, looked up, access-checked, then injected
        via serializer.save(workflow=...).
        """
        raw_id = self.request.data.get('workflow')
        if not raw_id:
            raise ValidationError({'workflow': 'This field is required.'})
        try:
            workflow_id = int(raw_id)
        except (TypeError, ValueError):
            raise ValidationError({'workflow': 'Must be a valid integer workflow ID.'})
        workflow = self._resolve_and_check_workflow(workflow_id, require_write=True)
        self._current_workflow = workflow
        serializer.save(workflow=workflow)

    def perform_update(self, serializer):
        """workflow is read-only on update, but reviewers still can't write."""
        assert_project_write_access(serializer.instance.workflow.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        assert_project_write_access(instance.workflow.project, self.request.user)
        instance.delete()


# ==================== FLAT EDGE VIEWSET ====================

class WorkflowEdgeViewSet(viewsets.ModelViewSet):
    """
    Flat CRUD for WorkflowEdge records across all user-accessible workflows.

    Used when you want to manage edges without going through the workflow URL.
    For in-workflow edge management prefer the nested endpoints on WorkflowViewSet.

    Query parameters
    ----------------
    ?workflow=<id>   — filter edges belonging to a specific workflow.

    Create (POST /api/workflows/edges/)
    ------------------------------------
    'source_node' and 'target_node' are INTEGER PKs of WorkflowNode.
    The serializer's __init__ scopes both fields to the user's accessible
    nodes (IDOR protection).  The workflow FK is derived automatically from
    source_node.workflow in perform_create.

    lookup_value_regex
    ------------------
    Restricted to '\\d+' (integer PKs only).
    """

    serializer_class = WorkflowEdgeSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_value_regex = r'\d+'

    def get_queryset(self):
        user = self.request.user
        qs = WorkflowEdge.objects.filter(
            db_models.Q(workflow__project__created_by=user) |
            db_models.Q(workflow__project__members__user=user)
        ).select_related('workflow', 'source_node', 'target_node').distinct()

        workflow_id = self.request.query_params.get('workflow')
        if workflow_id:
            qs = qs.filter(workflow_id=workflow_id)
        return qs

    def perform_create(self, serializer):
        """
        Derive the workflow FK from the validated source_node and inject it.

        The source_node's queryset is already scoped to the user's accessible
        nodes in WorkflowEdgeSerializer.__init__, so this is safe — any
        source_node that passed validation belongs to a workflow the user
        can access.
        """
        source_node = serializer.validated_data.get('source_node')
        if source_node:
            assert_project_write_access(source_node.workflow.project, self.request.user)
            serializer.save(workflow=source_node.workflow)
        else:
            serializer.save()

    def perform_update(self, serializer):
        """workflow is read-only on update, but reviewers still can't write."""
        assert_project_write_access(serializer.instance.workflow.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        assert_project_write_access(instance.workflow.project, self.request.user)
        instance.delete()


# ==================== UTILITY VIEWS ====================

class WorkflowsOverviewView(APIView):
    """
    GET /api/workflows/overview/

    Health check and metadata summary for the Workflows app.

    Returns a static JSON object confirming the backend endpoint is available.
    Used by the frontend to verify API readiness before loading the workflow editor.
    """

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['workflows'], responses=OpenApiTypes.OBJECT)
    def get(self, request):
        return Response({
            'page': 'Workflows',
            'status': 'ready',
            'description': 'Backend endpoint for live Workflows metadata.',
        })


class WorkflowValidateView(APIView):
    """
    POST /api/workflows/validate/

    Pre-flight validation of a workflow graph payload without persisting it.
    Useful for validating a graph BEFORE creating the workflow record, or for
    testing a graph that isn't saved yet.

    For validating a workflow that already exists in the database, use the
    POST /api/workflows/{id}/validate/ action instead.

    Input
    -----
    Same shape as POST /api/workflows/ but 'name' is optional.
      status  (optional, default 'draft')
      nodes   (list of node dicts)
      edges   (list of edge dicts)

    Checks performed
    ----------------
    Layer 1 — serializer (WorkflowGraphValidationSerializer):
      - Duplicate node_id values.
      - For non-draft: must have at least one 'start' and one 'end' node.
      - All edge source_node_id / target_node_id reference existing nodes.
      - No self-loops, no duplicate edges.

    Layer 2 — structural (_analyze_graph):
      - At least one start node and one end node.
      - No dead-end non-end nodes.
      - No orphaned non-start nodes.
      - No cycles.
      - All nodes reachable from the first start node.

    Response
    --------
    Always returns HTTP 200.  Check the 'valid' field.

    {
      "valid":    bool,
      "errors":   [ {"code": str, "message": str, "node_id": str|null} ],
      "warnings": [ {"code": str, "message": str, "node_id": str|null} ]
    }

    On serializer-level failure (e.g. duplicate node_ids) the errors are
    normalised into the same structure and valid=false is returned — a 400
    is NOT raised so the client always receives a structured response.
    """

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['workflows'], request=WorkflowGraphValidationSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        serializer = WorkflowGraphValidationSerializer(
            data=request.data,
            context={'request': request},
        )

        # Collect serializer-level errors as structured issues.
        if not serializer.is_valid():
            errors = []
            for field, messages in serializer.errors.items():
                for msg in (messages if isinstance(messages, list) else [messages]):
                    errors.append({
                        'code': f'invalid_{field}',
                        'message': str(msg),
                        'node_id': None,
                    })
            return Response({'valid': False, 'errors': errors, 'warnings': []})

        nodes_data = serializer.validated_data.get('nodes', [])
        edges_data = serializer.validated_data.get('edges', [])

        errors, warnings = _analyze_graph(nodes_data, edges_data)

        return Response({
            'valid': len(errors) == 0,
            'errors': errors,
            'warnings': warnings,
        })
