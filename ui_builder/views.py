from django.db import models as db_models, transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ComponentBinding, Page, PageComponent
from .serializers import (
    ComponentBindingSerializer,
    PageComponentSerializer,
    PageComponentSummarySerializer,
    PageListSerializer,
    PageSerializer,
)


def _user_page_filter(user):
    return (
        db_models.Q(project__created_by=user) |
        db_models.Q(project__members__user=user)
    )


def _check_page_access(page, user):
    project = page.project
    if project is None:
        return
    if project.created_by != user and not project.members.filter(user=user).exists():
        raise PermissionDenied('You do not have access to this page.')


def _check_component_access(component, user):
    _check_page_access(component.page, user)


# ==================== PAGE ====================

class PageViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'list':
            return PageListSerializer
        return PageSerializer

    def get_queryset(self):
        user = self.request.user
        # Include pages scoped to user's projects OR pages with no project yet assigned
        qs = Page.objects.filter(
            _user_page_filter(user) | db_models.Q(project__isnull=True)
        ).distinct()

        project_id = self.request.query_params.get('project')
        status_param = self.request.query_params.get('status')
        slug = self.request.query_params.get('slug')
        name = self.request.query_params.get('name')

        if project_id:
            qs = qs.filter(project_id=project_id)
        if status_param:
            qs = qs.filter(status=status_param)
        if slug:
            qs = qs.filter(slug=slug)
        if name:
            qs = qs.filter(name__icontains=name)

        return qs

    def perform_create(self, serializer):
        project = serializer.validated_data.get('project')
        if project:
            user = self.request.user
            if project.created_by != user and not project.members.filter(user=user).exists():
                raise PermissionDenied('You do not have access to this project.')
        serializer.save()

    def perform_update(self, serializer):
        project = serializer.validated_data.get('project', serializer.instance.project)
        if project:
            user = self.request.user
            if project.created_by != user and not project.members.filter(user=user).exists():
                raise PermissionDenied('You do not have access to this project.')
        serializer.save()

    # ==================== NESTED COMPONENT ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='components')
    def components(self, request, pk=None):
        page = self.get_object()
        if request.method == 'GET':
            component_type = request.query_params.get('component_type')
            parent_id = request.query_params.get('parent')
            qs = page.components.select_related('page').prefetch_related('children', 'bindings')
            if component_type:
                qs = qs.filter(component_type=component_type)
            if parent_id:
                qs = qs.filter(parent_id=parent_id)
            elif request.query_params.get('root_only'):
                qs = qs.filter(parent=None)
            serializer = PageComponentSummarySerializer(qs.order_by('order'), many=True)
            return Response(serializer.data)
        # Inject page into the data so the required page field validates correctly
        data = request.data.copy()
        data['page'] = page.id
        serializer = PageComponentSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'],
            url_path='components/(?P<component_pk>[^/.]+)')
    def component_detail(self, request, pk=None, component_pk=None):
        page = self.get_object()
        component = get_object_or_404(
            PageComponent.objects.prefetch_related('bindings', 'children'),
            page=page, pk=component_pk,
        )
        if request.method == 'GET':
            return Response(PageComponentSerializer(component).data)
        if request.method == 'DELETE':
            component.delete()
            return Response({'message': 'Component deleted.'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = PageComponentSerializer(component, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], url_path='reorder-components')
    def reorder_components(self, request, pk=None):
        page = self.get_object()
        component_ids = request.data.get('order', [])
        if not isinstance(component_ids, list) or not component_ids:
            return Response(
                {'error': '"order" must be a non-empty list of component PKs.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        page_component_ids = set(page.components.values_list('id', flat=True))
        invalid = [cid for cid in component_ids if cid not in page_component_ids]
        if invalid:
            return Response(
                {'error': f'Component PKs not found on this page: {invalid}'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        with transaction.atomic():
            for idx, cid in enumerate(component_ids):
                PageComponent.objects.filter(id=cid, page=page).update(order=idx)
        serializer = PageComponentSummarySerializer(
            page.components.order_by('order'), many=True
        )
        return Response(serializer.data)


# ==================== PAGE COMPONENT ====================

class PageComponentViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'list':
            return PageComponentSummarySerializer
        return PageComponentSerializer

    def get_queryset(self):
        user = self.request.user
        qs = PageComponent.objects.filter(
            db_models.Q(page__project__created_by=user) |
            db_models.Q(page__project__members__user=user)
        ).select_related('page').distinct()

        page_id = self.request.query_params.get('page')
        component_type = self.request.query_params.get('component_type')
        parent_id = self.request.query_params.get('parent')

        if page_id:
            qs = qs.filter(page_id=page_id)
        if component_type:
            qs = qs.filter(component_type=component_type)
        if parent_id:
            qs = qs.filter(parent_id=parent_id)

        return qs.order_by('order')

    def perform_create(self, serializer):
        page = serializer.validated_data.get('page')
        if page:
            _check_page_access(page, self.request.user)
        serializer.save()

    def perform_update(self, serializer):
        page = serializer.validated_data.get('page', serializer.instance.page)
        if page:
            _check_page_access(page, self.request.user)
        serializer.save()

    # ==================== NESTED BINDING ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='bindings')
    def bindings(self, request, pk=None):
        component = self.get_object()
        if request.method == 'GET':
            binding_type = request.query_params.get('binding_type')
            qs = component.bindings.select_related('component__page')
            if binding_type:
                qs = qs.filter(binding_type=binding_type)
            return Response(ComponentBindingSerializer(qs, many=True).data)
        data = request.data.copy()
        data['component'] = component.id
        serializer = ComponentBindingSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'],
            url_path='bindings/(?P<binding_pk>[^/.]+)')
    def binding_detail(self, request, pk=None, binding_pk=None):
        component = self.get_object()
        binding = get_object_or_404(
            ComponentBinding.objects.select_related('component__page'),
            component=component, pk=binding_pk,
        )
        if request.method == 'GET':
            return Response(ComponentBindingSerializer(binding).data)
        if request.method == 'DELETE':
            binding.delete()
            return Response({'message': 'Binding deleted.'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = ComponentBindingSerializer(binding, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ==================== COMPONENT BINDING ====================

class ComponentBindingViewSet(viewsets.ModelViewSet):
    serializer_class = ComponentBindingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = ComponentBinding.objects.filter(
            db_models.Q(component__page__project__created_by=user) |
            db_models.Q(component__page__project__members__user=user) |
            db_models.Q(component__page__project__isnull=True)
        ).select_related('component__page').distinct()

        component_id = self.request.query_params.get('component')
        binding_type = self.request.query_params.get('binding_type')
        page_id = self.request.query_params.get('page')

        if component_id:
            qs = qs.filter(component_id=component_id)
        if binding_type:
            qs = qs.filter(binding_type=binding_type)
        if page_id:
            qs = qs.filter(component__page_id=page_id)

        return qs

    def perform_create(self, serializer):
        component = serializer.validated_data.get('component')
        if component:
            _check_component_access(component, self.request.user)
        serializer.save()

    def perform_update(self, serializer):
        component = serializer.validated_data.get('component', serializer.instance.component)
        if component:
            _check_component_access(component, self.request.user)
        serializer.save()


# ==================== OVERVIEW ====================

class UIBuilderOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        page_count = Page.objects.filter(_user_page_filter(user)).distinct().count()
        component_count = PageComponent.objects.filter(
            db_models.Q(page__project__created_by=user) |
            db_models.Q(page__project__members__user=user)
        ).distinct().count()

        return Response({
            'page': 'UI Builder',
            'status': 'ready',
            'description': 'Manage pages, components, and component-data bindings.',
            'stats': {
                'pages': page_count,
                'components': component_count,
            },
        })
