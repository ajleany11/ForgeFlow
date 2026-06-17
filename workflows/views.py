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

from .models import Workflow, WorkflowEdge, WorkflowNode
from .serializers import (
    WorkflowBulkSerializer,
    WorkflowEdgeSerializer,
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

    def _assert_project_access(self, project, user):
        """Raise 403 if the user is not a member or creator of the project."""
        if project is None:
            return
        if not (project.created_by == user or project.members.filter(user=user).exists()):
            raise PermissionDenied('You do not have access to this project.')

    def perform_create(self, serializer):
        """Validate project access before creating the workflow."""
        project = serializer.validated_data.get('project')
        self._assert_project_access(project, self.request.user)
        serializer.save()

    def perform_update(self, serializer):
        """Validate project access before updating (supports changing the project FK)."""
        project = serializer.validated_data.get('project', serializer.instance.project)
        self._assert_project_access(project, self.request.user)
        serializer.save()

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
        serializer = WorkflowBulkSerializer(
            workflow,
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return Response(
            WorkflowSerializer(updated, context={'request': request}).data
        )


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

    def _resolve_and_check_workflow(self, workflow_id):
        """Look up the workflow by PK and check the user has project access."""
        user = self.request.user
        try:
            workflow = Workflow.objects.select_related('project__members').get(pk=workflow_id)
        except Workflow.DoesNotExist:
            raise ValidationError({'workflow': 'Workflow not found.'})
        if workflow.project and not (
            workflow.project.created_by == user or
            workflow.project.members.filter(user=user).exists()
        ):
            raise PermissionDenied('You do not have access to this workflow.')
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
        workflow = self._resolve_and_check_workflow(workflow_id)
        self._current_workflow = workflow
        serializer.save(workflow=workflow)

    def perform_update(self, serializer):
        """workflow is read-only — no re-validation needed on update."""
        serializer.save()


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
            serializer.save(workflow=source_node.workflow)
        else:
            serializer.save()

    def perform_update(self, serializer):
        """workflow is read-only — no re-validation needed on update."""
        serializer.save()


# ==================== UTILITY VIEWS ====================

class WorkflowsOverviewView(APIView):
    """
    GET /api/workflows/overview/

    Health check and metadata summary for the Workflows app.

    Returns a static JSON object confirming the backend endpoint is available.
    Used by the frontend to verify API readiness before loading the workflow editor.
    """

    permission_classes = [permissions.IsAuthenticated]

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

    Accepts the same body as POST /api/workflows/ (WorkflowBulkSerializer) and
    runs all validation rules (duplicate node_ids, start/end node requirements
    for non-draft workflows, edge source/target references, self-loops).

    Returns:
      200 { "valid": true,  "workflow": <validated_data> }  — passes all rules.
      400 { "valid": false, ... DRF error dict ... }        — validation failed.

    Use this to surface graph errors before the user submits a workflow for
    activation.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = WorkflowBulkSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        return Response({
            'valid': True,
            'workflow': serializer.validated_data,
        })
