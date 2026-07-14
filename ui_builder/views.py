"""
ui_builder/views.py

Views for the UI Builder app — managing pages, page components, and
component data bindings.

Three ViewSets + one overview view:
  PageViewSet            — CRUD for pages, with nested component endpoints.
  PageComponentViewSet   — CRUD for components, with nested binding endpoints.
  ComponentBindingViewSet — CRUD for bindings (flat resource).
  UIBuilderOverviewView  — lightweight stats endpoint.

Security model:
  - All views require IsAuthenticated.
  - get_queryset() scopes by project membership (created_by or members).
  - _check_page_access / _check_component_access raise PermissionDenied on
    IDOR attempts during create/update.
  - Pages with no project (project=null) are visible to all authenticated
    users; this supports draft/unattached pages.
"""

from django.db import models as db_models, transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from projects.activity import log_project_activity
from projects.permissions import assert_project_write_access, has_project_access

from .models import ComponentBinding, Page, PageComponent
from .serializers import (
    ComponentBindingSerializer,
    PageComponentSerializer,
    PageComponentSummarySerializer,
    PageListSerializer,
    PageSerializer,
)


def _user_page_filter(user):
    """
    Return a Q filter matching pages where the user is the project creator
    or a project member.  Used to scope queryset-level access.
    """
    return (
        db_models.Q(project__created_by=user) |
        db_models.Q(project__members__user=user)
    )


def _check_page_access(page, user):
    """
    Raise PermissionDenied if the user cannot access the given page's project.

    Pages with no project (project=None) are globally accessible to any
    authenticated user — they are unattached drafts.
    """
    project = page.project
    if project is not None and not has_project_access(project, user):
        raise PermissionDenied('You do not have access to this page.')


def _check_component_access(component, user):
    """Raise PermissionDenied if the user cannot access the component's page."""
    _check_page_access(component.page, user)


# ==================== PAGE ====================

class PageViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for Page records, with nested component endpoints.

    Standard endpoints
    ------------------
    GET    /api/ui-builder/pages/
    POST   /api/ui-builder/pages/
    GET    /api/ui-builder/pages/{id}/
    PUT    /api/ui-builder/pages/{id}/
    PATCH  /api/ui-builder/pages/{id}/
    DELETE /api/ui-builder/pages/{id}/

    Nested component endpoints (custom @action routes)
    --------------------------------------------------
    GET    /pages/{id}/components/               — list components (summary)
    POST   /pages/{id}/components/               — add a component
    GET    /pages/{id}/components/{cid}/         — retrieve full component + bindings
    PUT    /pages/{id}/components/{cid}/         — full update
    PATCH  /pages/{id}/components/{cid}/         — partial update
    DELETE /pages/{id}/components/{cid}/         — delete
    POST   /pages/{id}/reorder-components/       — reorder all components atomically

    Serializer selection
    --------------------
    list action     → PageListSerializer     (omits components array)
    all other actions → PageSerializer       (full payload with nested components)

    Filters on GET /pages/
    ----------------------
    ?project=<id>    — filter by project ID
    ?status=<str>    — filter by status value
    ?slug=<str>      — filter by exact slug
    ?name=<str>      — case-insensitive name substring search

    Nested component filters (GET /pages/{id}/components/)
    -------------------------------------------------------
    ?component_type=<str> — filter by component type
    ?parent=<id>          — filter by parent component ID
    ?root_only=true       — only top-level components (parent=null)
    """

    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        """Use the lightweight list serializer on list action."""
        if self.action == 'list':
            return PageListSerializer
        return PageSerializer

    def get_queryset(self):
        """
        Return pages belonging to the current user's projects.

        project__isnull=True is intentionally excluded: including it would expose
        every draft page (any user's unlinked page) to every authenticated user
        because _check_page_access() returns immediately when project is None.
        """
        user = self.request.user
        qs = Page.objects.filter(
            _user_page_filter(user)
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
        """Validate project access before saving a new page."""
        project = serializer.validated_data.get('project')
        if project:
            user = self.request.user
            if not has_project_access(project, user):
                raise PermissionDenied('You do not have access to this project.')
            assert_project_write_access(project, user)
        page = serializer.save()
        if page.project:
            log_project_activity(
                page.project,
                self.request.user,
                'created',
                f'Created UI page: {page.name}',
                {'page_id': page.id, 'slug': page.slug},
                object_type='page',
                object_id=page.id,
                target_name=page.name,
            )

    def perform_update(self, serializer):
        """Re-validate project access on every update."""
        project = serializer.validated_data.get('project', serializer.instance.project)
        if project:
            user = self.request.user
            if not has_project_access(project, user):
                raise PermissionDenied('You do not have access to this project.')
            assert_project_write_access(project, user)
        page = serializer.save()
        if page.project:
            log_project_activity(
                page.project,
                self.request.user,
                'updated',
                f'Updated UI page: {page.name}',
                {'page_id': page.id, 'slug': page.slug},
                object_type='page',
                object_id=page.id,
                target_name=page.name,
            )

    def perform_destroy(self, instance):
        """Reviewers may not delete pages."""
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

    # ==================== NESTED COMPONENT ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='components')
    def components(self, request, pk=None):
        """
        GET  — list all components on this page (summary view, no bindings inline).
               Supports ?component_type, ?parent, and ?root_only filters.
        POST — create a new component on this page; 'page' is injected automatically.
        """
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
        assert_project_write_access(page.project, request.user)
        # Inject the page PK so the required 'page' field validates correctly.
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
        """
        GET    — retrieve a single component with full bindings list.
        PUT    — fully replace the component.
        PATCH  — partial update.
        DELETE — delete the component and all its bindings (cascade).
        """
        page = self.get_object()
        component = get_object_or_404(
            PageComponent.objects.prefetch_related('bindings', 'children'),
            page=page, pk=component_pk,
        )
        if request.method == 'GET':
            return Response(PageComponentSerializer(component).data)
        assert_project_write_access(page.project, request.user)
        if request.method == 'DELETE':
            component.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = PageComponentSerializer(component, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], url_path='reorder-components')
    def reorder_components(self, request, pk=None):
        """
        POST /pages/{id}/reorder-components/

        Atomically sets the 'order' field of each component to its position
        in the submitted list.

        Body: { "order": [<component_pk>, <component_pk>, ...] }

        All provided PKs must belong to this page.  Any PKs from the page
        not included in the list retain their existing order (they are not
        zeroed out or removed).  Uses transaction.atomic() so a partial failure
        does not leave the page in an inconsistent state.
        """
        page = self.get_object()
        assert_project_write_access(page.project, request.user)
        component_ids = request.data.get('order', [])
        if not isinstance(component_ids, list) or not component_ids:
            return Response(
                {'detail': '"order" must be a non-empty list of component PKs.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        page_component_ids = set(page.components.values_list('id', flat=True))
        invalid = [cid for cid in component_ids if cid not in page_component_ids]
        if invalid:
            return Response(
                {'detail': f'Component PKs not found on this page: {invalid}'},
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
    """
    CRUD ViewSet for PageComponent records, with nested binding endpoints.

    Standard endpoints
    ------------------
    GET    /api/ui-builder/components/
    POST   /api/ui-builder/components/
    GET    /api/ui-builder/components/{id}/
    PUT    /api/ui-builder/components/{id}/
    PATCH  /api/ui-builder/components/{id}/
    DELETE /api/ui-builder/components/{id}/

    Nested binding endpoints
    ------------------------
    GET    /components/{id}/bindings/           — list bindings (with ?binding_type filter)
    POST   /components/{id}/bindings/           — add a binding ('component' injected)
    GET    /components/{id}/bindings/{bid}/     — retrieve a single binding
    PUT    /components/{id}/bindings/{bid}/     — full update
    PATCH  /components/{id}/bindings/{bid}/     — partial update
    DELETE /components/{id}/bindings/{bid}/     — delete

    Serializer selection
    --------------------
    list action     → PageComponentSummarySerializer (counts only)
    all other actions → PageComponentSerializer     (full payload with bindings)

    Filters on GET /components/
    ---------------------------
    ?page=<id>             — filter by page ID
    ?component_type=<str>  — filter by component type
    ?parent=<id>           — filter by parent component ID

    Results are ordered by 'order' ascending.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'list':
            return PageComponentSummarySerializer
        return PageComponentSerializer

    def get_queryset(self):
        """Scope to components on pages in the user's projects."""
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
        """Validate page access before creating a component."""
        page = serializer.validated_data.get('page')
        if page:
            _check_page_access(page, self.request.user)
            assert_project_write_access(page.project, self.request.user)
        serializer.save()

    def perform_update(self, serializer):
        """Re-validate page access on every update."""
        page = serializer.validated_data.get('page', serializer.instance.page)
        if page:
            _check_page_access(page, self.request.user)
            assert_project_write_access(page.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        """Reviewers may not delete components."""
        assert_project_write_access(instance.page.project, self.request.user)
        instance.delete()

    # ==================== NESTED BINDING ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='bindings')
    def bindings(self, request, pk=None):
        """
        GET  — list all bindings on this component.
               Supports ?binding_type filter.
        POST — create a binding; 'component' is injected automatically.
        """
        component = self.get_object()
        if request.method == 'GET':
            binding_type = request.query_params.get('binding_type')
            qs = component.bindings.select_related('component__page')
            if binding_type:
                qs = qs.filter(binding_type=binding_type)
            return Response(ComponentBindingSerializer(qs, many=True, context={'request': request}).data)
        assert_project_write_access(component.page.project, request.user)
        data = request.data.copy()
        data['component'] = component.id
        serializer = ComponentBindingSerializer(data=data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'],
            url_path='bindings/(?P<binding_pk>[^/.]+)')
    def binding_detail(self, request, pk=None, binding_pk=None):
        """
        GET    — retrieve a single binding.
        PUT    — fully replace (note: 'component' is immutable, see serializer).
        PATCH  — partial update.
        DELETE — delete the binding.
        """
        component = self.get_object()
        binding = get_object_or_404(
            ComponentBinding.objects.select_related('component__page'),
            component=component, pk=binding_pk,
        )
        if request.method == 'GET':
            return Response(ComponentBindingSerializer(binding, context={'request': request}).data)
        assert_project_write_access(component.page.project, request.user)
        if request.method == 'DELETE':
            binding.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = ComponentBindingSerializer(binding, data=request.data, partial=partial, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ==================== COMPONENT BINDING ====================

class ComponentBindingViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for ComponentBinding records (flat resource endpoint).

    Provides direct access to bindings without going through a component.
    Most binding operations should use the nested endpoint on
    PageComponentViewSet (/components/{id}/bindings/) because the component
    context is already known.  This flat ViewSet is provided for bulk reads
    and cross-component queries.

    Filters on GET /bindings/
    -------------------------
    ?component=<id>    — filter by component ID
    ?binding_type=<str> — filter by binding type
    ?page=<id>         — filter by page ID (via component__page)

    Security
    --------
    Includes project__isnull=True so bindings on unlinked pages are visible.
    perform_create/perform_update validate component access before saving.
    """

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
        """Validate component (and its page/project) access before creating."""
        component = serializer.validated_data.get('component')
        if component:
            _check_component_access(component, self.request.user)
            assert_project_write_access(component.page.project, self.request.user)
        serializer.save()

    def perform_update(self, serializer):
        """Re-validate component access on every update."""
        component = serializer.validated_data.get('component', serializer.instance.component)
        if component:
            _check_component_access(component, self.request.user)
            assert_project_write_access(component.page.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        """Reviewers may not delete bindings."""
        assert_project_write_access(instance.component.page.project, self.request.user)
        instance.delete()


# ==================== OVERVIEW ====================

class UIBuilderOverviewView(APIView):
    """
    GET /api/ui-builder/

    Returns a summary of the UI Builder app scoped to the requesting user's
    projects.  Used by the frontend navigation/overview page.

    Response
    --------
    {
      page: "UI Builder",
      status: "ready",
      description: "...",
      stats: { pages: N, components: N }
    }
    """

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['ui-builder'], responses=OpenApiTypes.OBJECT)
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
