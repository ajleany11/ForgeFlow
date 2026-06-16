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

    Derives a React Flow-compatible graph from ModelDefinition and
    RelationshipDefinition records for a given project.

    Query params:
      project       — project ID (required unless project_slug provided)
      project_slug  — project slug (alternative to project)
      canvas        — CanvasState ID; overlays saved node positions onto generated nodes
    """

    permission_classes = [permissions.IsAuthenticated]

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

    REL_TYPE_DISPLAY = {
        'fk': 'ForeignKey',
        'oto': 'OneToOneField',
        'mtm': 'ManyToManyField',
    }

    def _resolve_project(self, request):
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
                return None
            return get_object_or_404(user_projects, id=project_id)
        if project_slug:
            return get_object_or_404(user_projects, slug=project_slug)
        return None

    def _grid_position(self, idx, cols=4, col_width=320, row_height=260):
        return {'x': (idx % cols) * col_width, 'y': (idx // cols) * row_height}

    def get(self, request):
        project = self._resolve_project(request)
        if project is None:
            return Response(
                {'detail': 'Provide a "project" (id) or "project_slug" query parameter.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Load saved node positions from a canvas if one was specified
        saved_positions = {}
        canvas_id = request.query_params.get('canvas')
        if canvas_id:
            try:
                canvas = CanvasState.objects.get(id=canvas_id, project=project)
                for node in (canvas.nodes or []):
                    model_id = node.get('data', {}).get('model_id')
                    if model_id and node.get('position'):
                        saved_positions[int(model_id)] = node['position']
            except (CanvasState.DoesNotExist, ValueError, TypeError):
                pass

        # Build nodes — one per ModelDefinition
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

        # Build edges — only relationships where both ends are in this project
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
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CanvasStateSerializer

    def get_queryset(self):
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
        if self.action == 'list':
            return CanvasStateListSerializer
        return CanvasStateSerializer

    def _resolve_project(self, project_id):
        user = self.request.user
        project = get_object_or_404(Project, id=project_id)
        owns = project.created_by == user
        is_member = project.members.filter(user=user).exists()
        if not (owns or is_member):
            raise PermissionDenied("You do not have access to this project.")
        return project

    def _check_canvas_access(self, canvas):
        user = self.request.user
        project = canvas.project
        if project.created_by != user and not project.members.filter(user=user).exists():
            raise PermissionDenied("You do not have access to this canvas.")

    def perform_create(self, serializer):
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
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        serializer.save()

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    # ==================== NODE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='nodes')
    def nodes(self, request, pk=None):
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        node_list = list(canvas.nodes) if isinstance(canvas.nodes, list) else []

        if request.method == 'GET':
            return Response(node_list)

        # POST — add a new node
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
            canvas.save(update_fields=['nodes', 'updated_at'])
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
        canvas = self.get_object()
        self._check_canvas_access(canvas)
        edge_list = list(canvas.edges) if isinstance(canvas.edges, list) else []

        if request.method == 'GET':
            return Response(edge_list)

        # POST — add a new edge
        serializer = CanvasEdgeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        edge = serializer.validated_data
        edge_id = str(edge['id'])
        if any(str(e.get('id')) == edge_id for e in edge_list):
            return Response(
                {'id': f'An edge with id "{edge_id}" already exists on this canvas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        edge_list.append(edge)
        canvas.edges = edge_list
        canvas.save(update_fields=['edges', 'updated_at'])
        return Response(edge, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'],
            url_path=r'edges/(?P<edge_id>[^/.]+)')
    def edge_detail(self, request, pk=None, edge_id=None):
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
        edge_list[idx] = serializer.validated_data
        canvas.edges = edge_list
        canvas.save(update_fields=['edges', 'updated_at'])
        return Response(edge_list[idx])

    # ==================== VIEWPORT ENDPOINT ====================

    @action(detail=True, methods=['get', 'patch'], url_path='viewport')
    def viewport(self, request, pk=None):
        canvas = self.get_object()
        self._check_canvas_access(canvas)

        if request.method == 'GET':
            return Response(canvas.viewport or {})

        serializer = CanvasViewportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        canvas.viewport = serializer.validated_data
        canvas.save(update_fields=['viewport', 'updated_at'])
        return Response(canvas.viewport)
