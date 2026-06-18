"""
designer/views.py

Views for the Architecture Designer app.

Two main surfaces:
  1. ERDDataView — a read-only APIView that builds a React Flow-compatible
     graph from ModelDefinition and RelationshipDefinition records.
  2. CanvasStateViewSet — full CRUD for CanvasState records plus nested
     endpoints for nodes, edges, and viewport that operate on the JSON
     arrays stored in the database row.

Security model:
  - All views require IsAuthenticated.
  - Project access is checked by matching project.created_by or
    project.members before serving any canvas or ERD data.
  - CanvasState.project is injected server-side in perform_create; any
    project value in the request body is silently ignored.
"""

from django.db import models as db_models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from models_routing.models import ModelDefinition, RelationshipDefinition
from projects.models import Project

from .models import CanvasState
from .serializers import (
    CanvasEdgeSerializer,
    CanvasNodeSerializer,
    CanvasStateListSerializer,
    CanvasStateSerializer,
    CanvasViewportSerializer,
)


class ArchitectureView(APIView):
    """GET /api/architecture/ — health/readiness probe for the designer app."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Architecture',
            'status': 'ready',
            'description': 'Backend endpoint for architecture page metadata.',
        })


class ERDDataView(APIView):
    """
    GET /api/architecture/erd/

    Derives a React Flow-compatible node-edge graph from the current
    ModelDefinition and RelationshipDefinition records for a given project.
    The frontend renders this directly as a React Flow <ReactFlow> graph.

    Query parameters
    ----------------
    project      — project ID (integer; required unless project_slug is used).
    project_slug — project URL slug (alternative identifier to project).
    canvas       — ID of a saved CanvasState; when provided, existing node
                   positions from that canvas are overlaid onto the generated
                   nodes so the user's layout is preserved between page loads.

    Response shape
    --------------
    {
      project: { id, name, slug },
      nodes: [{ id, type, position, data }],   // React Flow node objects
      edges: [{ id, source, target, ... }],     // React Flow edge objects
      metadata: { model_count, relationship_count, canvas_positions_applied }
    }

    Node structure (type='modelNode')
    ---------------------------------
    data.model_id        — PK of the ModelDefinition
    data.name            — model class name
    data.app_label       — Django app label
    data.description     — optional description
    data.fields          — list of field dicts (id, name, field_type, ...)
    data.field_count     — len(fields)

    Edge structure
    --------------
    id            — 'rel-{relationship_id}'
    source        — 'model-{from_model_id}'
    target        — 'model-{to_model_id}'
    type          — 'smoothstep'
    animated      — true for ManyToManyField (drawn as dashed line)
    label         — human-readable relationship type string

    Access control
    --------------
    Only models and relationships belonging to the requesting user's
    accessible projects are returned.  Edges are filtered to
    from_model__project=project AND to_model__project=project to prevent
    cross-project dangling edges from appearing.
    """

    permission_classes = [permissions.IsAuthenticated]

    # Maps FieldDefinition.field_type short codes to full Django field class names.
    FIELD_TYPE_DISPLAY = {
        'char': 'CharField',
        'text': 'TextField',
        'int': 'IntegerField',
        'float': 'FloatField',
        'bool': 'BooleanField',
        'date': 'DateField',
        'datetime': 'DateTimeField',
        'json': 'JSONField',
        'email': 'EmailField',
        'slug': 'SlugField',
        'url': 'URLField',
    }

    # Maps RelationshipDefinition.relationship_type codes to Django relationship class names.
    REL_TYPE_DISPLAY = {
        'fk': 'ForeignKey',
        'oto': 'OneToOneField',
        'mtm': 'ManyToManyField',
    }

    def _resolve_project(self, request):
        """
        Resolve the project from 'project' (ID) or 'project_slug' query params.

        Returns the Project object if found and accessible, or None if neither
        param was provided (the caller returns a 400 prompting for one).
        Raises ValidationError (-> 400) if 'project' was provided but isn't a
        valid integer, rather than silently treating it as "not provided" and
        returning a misleading "provide a project" message.
        """
        user = request.user
        user_projects = Project.objects.filter(
            db_models.Q(created_by=user) | db_models.Q(members__user=user)
        ).distinct()
        project_id = request.query_params.get('project')
        project_slug = request.query_params.get('project_slug')
        if project_id:
            try:
                project_id = int(project_id)
            except (TypeError, ValueError):
                raise ValidationError({'project': 'Must be a valid integer project ID.'})
            return get_object_or_404(user_projects, id=project_id)
        if project_slug:
            return get_object_or_404(user_projects, slug=project_slug)
        return None

    def _grid_position(self, idx, cols=4, col_width=320, row_height=260):
        """Compute a default grid position for a model node that has no saved position."""
        return {'x': (idx % cols) * col_width, 'y': (idx // cols) * row_height}

    def get(self, request):
        project = self._resolve_project(request)
        if project is None:
            return Response(
                {'detail': 'Provide a "project" (id) or "project_slug" query parameter.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Load saved node positions from a canvas if one was specified.
        # Keyed by model_id (int) so we can O(1) look up per node below.
        saved_positions = {}
        canvas_id = request.query_params.get('canvas')
        if canvas_id:
            try:
                canvas = CanvasState.objects.get(id=canvas_id, project=project)
                for node in (canvas.nodes or []):
                    # 'data' may be stored as explicit null on rows written
                    # before bulk save validation was added; `.get('data', {})`
                    # only applies its default when the key is missing, not
                    # when it's present with value None, so guard explicitly.
                    model_id = (node.get('data') or {}).get('model_id')
                    if model_id and node.get('position'):
                        saved_positions[int(model_id)] = node['position']
            except (CanvasState.DoesNotExist, ValueError, TypeError):
                pass

        # Build one React Flow node per ModelDefinition in the project.
        model_qs = (
            ModelDefinition.objects
            .filter(project=project)
            .prefetch_related('fields')
            .order_by('app_label', 'name')
        )

        nodes = []
        for idx, model in enumerate(model_qs):
            position = saved_positions.get(model.id) or self._grid_position(idx)
            fields = [
                {
                    'id': f.id,
                    'name': f.name,
                    'field_type': f.field_type,
                    'field_type_display': self.FIELD_TYPE_DISPLAY.get(f.field_type, f.field_type),
                    'required': f.required,
                    'unique': f.unique,
                    'default': f.default,
                    'help_text': f.help_text,
                    'order': f.order,
                }
                for f in model.fields.order_by('order', 'name')
            ]
            nodes.append({
                'id': f'model-{model.id}',
                'type': 'modelNode',
                'position': position,
                'data': {
                    'model_id': model.id,
                    'name': model.name,
                    'app_label': model.app_label,
                    'description': model.description,
                    'fields': fields,
                    'field_count': len(fields),
                },
            })

        # Build one React Flow edge per RelationshipDefinition.
        # Filter both ends to this project to prevent cross-project dangling edges.
        rel_qs = (
            RelationshipDefinition.objects
            .filter(from_model__project=project, to_model__project=project)
            .select_related('from_model', 'to_model')
        )

        edges = []
        for rel in rel_qs:
            rel_display = self.REL_TYPE_DISPLAY.get(rel.relationship_type, rel.relationship_type)
            edges.append({
                'id': f'rel-{rel.id}',
                'source': f'model-{rel.from_model_id}',
                'target': f'model-{rel.to_model_id}',
                'type': 'smoothstep',
                'animated': rel.relationship_type == 'mtm',
                'label': rel_display,
                'data': {
                    'relationship_id': rel.id,
                    'relationship_type': rel.relationship_type,
                    'relationship_type_display': rel_display,
                    'field_name': rel.field_name,
                    'required': rel.required,
                    'help_text': rel.help_text,
                },
            })

        return Response({
            'project': {
                'id': project.id,
                'name': project.name,
                'slug': project.slug,
            },
            'nodes': nodes,
            'edges': edges,
            'metadata': {
                'model_count': len(nodes),
                'relationship_count': len(edges),
                'canvas_positions_applied': bool(saved_positions),
            },
        })


class CanvasStateViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for CanvasState records.

    Standard endpoints
    ------------------
    GET    /api/architecture/canvases/           — list (lightweight, no nodes/edges)
    POST   /api/architecture/canvases/           — create
    GET    /api/architecture/canvases/{id}/      — retrieve (full nodes + edges)
    PUT    /api/architecture/canvases/{id}/      — full update
    PATCH  /api/architecture/canvases/{id}/      — partial update
    DELETE /api/architecture/canvases/{id}/      — delete

    Nested node/edge/viewport endpoints (custom @action routes)
    -----------------------------------------------------------
    GET    /canvases/{id}/nodes/                 — list all nodes
    POST   /canvases/{id}/nodes/                 — add a node (validates with CanvasNodeSerializer)
    GET    /canvases/{id}/nodes/{node_id}/       — retrieve a single node
    PUT    /canvases/{id}/nodes/{node_id}/       — replace a node
    PATCH  /canvases/{id}/nodes/{node_id}/       — merge update a node
    DELETE /canvases/{id}/nodes/{node_id}/       — remove a node

    (Same structure for /edges/ and PATCH /viewport/.)

    Serializer selection
    --------------------
    list action     → CanvasStateListSerializer  (omits nodes/edges arrays)
    all other actions → CanvasStateSerializer    (full payload)

    Filters on GET /canvases/
    -------------------------
    ?project=<id>          — filter by project ID
    ?project_slug=<slug>   — filter by project slug
    ?canvas_type=<type>    — filter by canvas_type (e.g. 'erd', 'flow')

    Security
    --------
    get_queryset() enforces ownership/membership at the query level.
    perform_create() validates project access and then injects the project
    object via serializer.save(project=project) — the 'project' field in
    the request body is used only to look up the Project, not trusted directly.
    A pre-flight uniqueness check (project + name) returns a clean 400
    instead of letting the IntegrityError bubble up as a 500.
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CanvasStateSerializer

    def get_queryset(self):
        """Return canvases belonging to the current user's projects."""
        user = self.request.user
        qs = CanvasState.objects.select_related('project').filter(
            db_models.Q(project__created_by=user) |
            db_models.Q(project__members__user=user)
        ).distinct()

        project_id = self.request.query_params.get('project')
        if project_id:
            qs = qs.filter(project__id=project_id)

        project_slug = self.request.query_params.get('project_slug')
        if project_slug:
            qs = qs.filter(project__slug=project_slug)

        canvas_type = self.request.query_params.get('canvas_type')
        if canvas_type:
            qs = qs.filter(canvas_type=canvas_type)

        return qs

    def get_serializer_class(self):
        """Use the lightweight list serializer on list action to avoid large payloads."""
        if self.action == 'list':
            return CanvasStateListSerializer
        return CanvasStateSerializer

    def _resolve_project(self, project_id):
        """
        Fetch a Project by ID and raise PermissionDenied if the user cannot access it.

        Called from perform_create to validate the project before saving.
        """
        user = self.request.user
        project = get_object_or_404(Project, id=project_id)
        owns = project.created_by == user
        is_member = project.members.filter(user=user).exists()
        if not (owns or is_member):
            raise PermissionDenied("You do not have access to this project.")
        return project

    def _check_canvas_access(self, canvas):
        """Raise PermissionDenied if the user cannot access the canvas's project."""
        user = self.request.user
        project = canvas.project
        if project.created_by != user and not project.members.filter(user=user).exists():
            raise PermissionDenied("You do not have access to this canvas.")

    def perform_create(self, serializer):
        """
        Validate project access and enforce the (project, name) uniqueness constraint.

        DRF's UniqueTogetherValidator is skipped for read-only fields, so we
        run a manual pre-flight check to return a clean 400 instead of a 500
        IntegrityError from the database.
        """
        project_id = self.request.data.get('project')
        if not project_id:
            raise ValidationError({'project': 'This field is required.'})
        try:
            project_id = int(project_id)
        except (TypeError, ValueError):
            raise ValidationError({'project': 'Must be a valid integer project ID.'})
        project = self._resolve_project(project_id)
        name = serializer.validated_data.get('name', 'Untitled Canvas')
        if CanvasState.objects.filter(project=project, name=name).exists():
            raise ValidationError(
                {'name': f'A canvas named "{name}" already exists for this project.'}
            )
        serializer.save(project=project)

    def perform_update(self, serializer):
        """Re-check canvas access on every update to prevent IDOR on stale tokens."""
        self._check_canvas_access(serializer.instance)
        serializer.save()

    # ==================== NODE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='nodes')
    def nodes(self, request, pk=None):
        """
        GET  — return the full nodes array.
        POST — validate and append a new node; reject duplicate node IDs.
        """
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        node_list = list(canvas.nodes) if isinstance(canvas.nodes, list) else []

        if request.method == 'GET':
            return Response(node_list)

        serializer = CanvasNodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        node = serializer.validated_data
        node_id = str(node['id'])
        if any(str(n.get('id')) == node_id for n in node_list):
            return Response(
                {'id': f'A node with id "{node_id}" already exists on this canvas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        node_list.append(node)
        canvas.nodes = node_list
        canvas.save(update_fields=['nodes', 'updated_at'])
        return Response(node, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'],
            url_path=r'nodes/(?P<node_id>[^/.]+)')
    def node_detail(self, request, pk=None, node_id=None):
        """
        GET    — return the single node matching node_id.
        PUT    — fully replace the node (re-validates with CanvasNodeSerializer).
        PATCH  — merge incoming fields with existing node data, then re-validate.
        DELETE — remove the node, plus any edges that reference it (cascade —
                 there is no DB-level FK to enforce this for JSON-array storage).
        """
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        node_list = list(canvas.nodes) if isinstance(canvas.nodes, list) else []
        idx = next((i for i, n in enumerate(node_list) if str(n.get('id')) == str(node_id)), None)
        if idx is None:
            return Response({'detail': 'Node not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            return Response(node_list[idx])

        if request.method == 'DELETE':
            node_list.pop(idx)
            canvas.nodes = node_list
            edge_list = list(canvas.edges) if isinstance(canvas.edges, list) else []
            canvas.edges = [
                e for e in edge_list
                if str(e.get('source')) != str(node_id) and str(e.get('target')) != str(node_id)
            ]
            canvas.save(update_fields=['nodes', 'edges', 'updated_at'])
            return Response(status=status.HTTP_204_NO_CONTENT)

        partial = request.method == 'PATCH'
        data = {**node_list[idx], **request.data} if partial else request.data
        serializer = CanvasNodeSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        node_list[idx] = serializer.validated_data
        canvas.nodes = node_list
        canvas.save(update_fields=['nodes', 'updated_at'])
        return Response(node_list[idx])

    # ==================== EDGE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='edges')
    def edges(self, request, pk=None):
        """
        GET  — return the full edges array.
        POST — validate and append a new edge; reject duplicate edge IDs.
        """
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        edge_list = list(canvas.edges) if isinstance(canvas.edges, list) else []

        if request.method == 'GET':
            return Response(edge_list)

        serializer = CanvasEdgeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        edge = serializer.validated_data
        edge_id = str(edge['id'])
        if any(str(e.get('id')) == edge_id for e in edge_list):
            return Response(
                {'id': f'An edge with id "{edge_id}" already exists on this canvas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        node_ids = {str(n.get('id')) for n in (canvas.nodes or [])}
        if str(edge['source']) not in node_ids or str(edge['target']) not in node_ids:
            return Response(
                {'edge': 'source and target must reference node ids that exist on this canvas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        edge_list.append(edge)
        canvas.edges = edge_list
        canvas.save(update_fields=['edges', 'updated_at'])
        return Response(edge, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'],
            url_path=r'edges/(?P<edge_id>[^/.]+)')
    def edge_detail(self, request, pk=None, edge_id=None):
        """
        GET    — return the single edge matching edge_id.
        PUT    — fully replace the edge (re-validates with CanvasEdgeSerializer).
        PATCH  — merge incoming fields with existing edge data, then re-validate.
        DELETE — remove the edge from the array.
        """
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        edge_list = list(canvas.edges) if isinstance(canvas.edges, list) else []
        idx = next((i for i, e in enumerate(edge_list) if str(e.get('id')) == str(edge_id)), None)
        if idx is None:
            return Response({'detail': 'Edge not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            return Response(edge_list[idx])

        if request.method == 'DELETE':
            edge_list.pop(idx)
            canvas.edges = edge_list
            canvas.save(update_fields=['edges', 'updated_at'])
            return Response(status=status.HTTP_204_NO_CONTENT)

        partial = request.method == 'PATCH'
        data = {**edge_list[idx], **request.data} if partial else request.data
        serializer = CanvasEdgeSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        edge = serializer.validated_data
        node_ids = {str(n.get('id')) for n in (canvas.nodes or [])}
        if str(edge['source']) not in node_ids or str(edge['target']) not in node_ids:
            return Response(
                {'edge': 'source and target must reference node ids that exist on this canvas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        edge_list[idx] = edge
        canvas.edges = edge_list
        canvas.save(update_fields=['edges', 'updated_at'])
        return Response(edge_list[idx])

    # ==================== VIEWPORT ENDPOINT ====================

    @action(detail=True, methods=['get', 'patch'], url_path='viewport')
    def viewport(self, request, pk=None):
        """
        GET   — return the current viewport state { x, y, zoom }.
        PATCH — replace the viewport with validated CanvasViewportSerializer data.

        Used by the frontend to persist the user's pan/zoom position between
        page reloads without requiring a full canvas save.
        """
        canvas = self.get_object()
        self._check_canvas_access(canvas)

        if request.method == 'GET':
            return Response(canvas.viewport or {})

        serializer = CanvasViewportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        canvas.viewport = serializer.validated_data
        canvas.save(update_fields=['viewport', 'updated_at'])
        return Response(canvas.viewport)
