from django.db import models as db_models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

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
        project = self._resolve_project(project_id)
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
