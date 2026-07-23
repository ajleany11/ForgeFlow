"""
api_designer/views.py

Views for the API Designer app.

Three ViewSet/View classes:
  ApiSchemaViewSet     — CRUD for reusable JSON schema objects.
  ApiEndpointViewSet   — CRUD for HTTP endpoint definitions, with a bulk
                         /generate action that syncs endpoints from routes.
  APIDesignerViewSet   — a single /preview action that generates DRF
                         serializer, viewset, and router boilerplate code.
  APIDesignerOverviewView — lightweight stats endpoint for the designer UI.

Security:
  - get_queryset() always scopes to the requesting user's projects.
  - perform_create/perform_update call _check_project_access() and
    _check_route_definition_access() to prevent IDOR on FK fields.
"""

from django.db import models as db_models
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from projects.activity import log_project_activity
from projects.permissions import assert_project_write_access, has_project_access

from .models import ApiEndpoint, ApiSchema
from .serializers import ApiEndpointSerializer, ApiSchemaSerializer, DRFPreviewSerializer


def _render_preview(preview_serializer, permission_requirement='IsAuthenticated'):
    serializer_name = preview_serializer.build_serializer_name()
    viewset_name = preview_serializer.build_viewset_name()
    router_prefix = preview_serializer.build_router_prefix()
    router_basename = preview_serializer.build_router_basename()
    model = preview_serializer._resolved_model()
    if model and not preview_serializer.validated_data.get('fields'):
        field_names = ['id'] + [field.name for field in model.fields.select_related('model').all()]
        fields_repr = '[' + ', '.join(f"'{name}'" for name in field_names) + ']'
        serializer_code = '\n'.join([
            'from rest_framework import serializers', '', '',
            f'class {serializer_name}(serializers.ModelSerializer):', '    class Meta:',
            f'        model = {model.name}  # {model.app_label}.{model.name}', f'        fields = {fields_repr}',
        ])
    else:
        field_lines = preview_serializer.get_field_lines() or ['    pass']
        serializer_code = '\n'.join(['from rest_framework import serializers', '', '', f'class {serializer_name}(serializers.Serializer):', *field_lines])
    permission_class = permission_requirement.strip() or 'IsAuthenticated'
    viewset_code = '\n'.join([
        'from rest_framework import permissions, viewsets', f'from .serializers import {serializer_name}', '', '',
        f'class {viewset_name}(viewsets.ModelViewSet):', f'    serializer_class = {serializer_name}',
        f'    permission_classes = [permissions.{permission_class}]', '    queryset = []  # Replace with your queryset',
    ])
    router_code = '\n'.join([
        'from rest_framework.routers import DefaultRouter', f'from .views import {viewset_name}', '', '',
        'router = DefaultRouter()', f"router.register(r'{router_prefix}', {viewset_name}, basename='{router_basename}')", '', 'urlpatterns = router.urls',
    ])
    return {'serializer': serializer_code, 'viewset': viewset_code, 'router': router_code}


def _mock_from_schema(schema):
    if not schema:
        return {}
    payload = schema.schema or {}
    def build(value):
        if 'example' in value:
            return value['example']
        kind = value.get('type')
        if kind == 'object':
            return {key: build(item) for key, item in value.get('properties', {}).items()}
        if kind == 'array':
            return [build(value.get('items', {}))]
        if kind in ('integer', 'number'):
            return 0
        if kind == 'boolean':
            return False
        return value.get('default', 'example')
    return build(payload)


def _user_project_filter(user):
    """
    Return a Q filter that matches projects where the user is the creator
    or a member.  Used by get_queryset() to scope endpoint listings.
    """
    return (
        db_models.Q(project__created_by=user) |
        db_models.Q(project__members__user=user)
    )


def _check_project_access(project, user):
    """
    Raise PermissionDenied if the user cannot access the given project.

    A None project is treated as globally accessible (no project scoping).
    Called during create and update to validate the 'project' FK.
    """
    if project is not None and not has_project_access(project, user):
        raise PermissionDenied('You do not have access to this project.')


# ==================== API SCHEMA ====================

class ApiSchemaViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for ApiSchema — reusable JSON schema objects.

    ApiSchemas are global (not project-scoped) so the same schema can be
    attached to endpoints across multiple projects as a request or response
    body contract.

    Endpoints
    ---------
    GET    /api/api-designer/schemas/       — list all schemas
    POST   /api/api-designer/schemas/       — create a schema
    GET    /api/api-designer/schemas/{id}/  — retrieve
    PUT    /api/api-designer/schemas/{id}/  — full update
    PATCH  /api/api-designer/schemas/{id}/  — partial update
    DELETE /api/api-designer/schemas/{id}/  — delete

    Filters on GET /schemas/
    ------------------------
    ?name=<str> — case-insensitive name substring search
    """

    serializer_class = ApiSchemaSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        """Schemas are globally readable; prefetch endpoints for the count field."""
        qs = ApiSchema.objects.prefetch_related('request_endpoints', 'response_endpoints').all()
        name = self.request.query_params.get('name')
        if name:
            qs = qs.filter(name__icontains=name)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        schema = serializer.instance
        if schema.created_by_id and schema.created_by_id != self.request.user.id:
            raise PermissionDenied('Only the creator of this schema can modify it.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.created_by_id and instance.created_by_id != self.request.user.id:
            raise PermissionDenied('Only the creator of this schema can delete it.')
        instance.delete()


# ==================== API ENDPOINT ====================

class ApiEndpointViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for ApiEndpoint — individual HTTP endpoint definitions.

    Endpoints can be created manually or auto-generated from RouteDefinition
    records via the /generate action or RouteDefinition.sync_api_endpoints().

    Standard endpoints
    ------------------
    GET    /api/api-designer/endpoints/
    POST   /api/api-designer/endpoints/
    GET    /api/api-designer/endpoints/{id}/
    PUT    /api/api-designer/endpoints/{id}/
    PATCH  /api/api-designer/endpoints/{id}/
    DELETE /api/api-designer/endpoints/{id}/

    Bulk action
    -----------
    POST /api/api-designer/endpoints/generate/
      Body: { project: <id>, route_ids: [<id>, ...] }
      Calls RouteDefinition.sync_api_endpoints() on each matching route.
      Returns: routes_processed, summary { created, updated, deleted }, errors.

    Filters on GET /endpoints/
    --------------------------
    ?project=<id>          — filter by project
    ?route_definition=<id> — filter by linked route
    ?method=<str>          — filter by HTTP method (case-insensitive)
    ?path=<str>            — case-insensitive path substring search
    ?unlinked=true         — return only endpoints with no route_definition

    Security
    --------
    get_queryset() includes project__isnull=True so global (unlinked) endpoints
    are always visible.  perform_create/perform_update validate both the
    'project' FK and the 'route_definition' FK to prevent IDOR.
    """

    serializer_class = ApiEndpointSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        """Scope to the user's projects plus unlinked (project=null) endpoints."""
        user = self.request.user
        # Scope strictly to the user's projects — project__isnull=True is removed
        # from the base filter because it would expose every auto-generated
        # endpoint with a null project to all authenticated users (data leak).
        qs = ApiEndpoint.objects.select_related(
            'request_schema', 'response_schema', 'route_definition', 'project'
        ).filter(
            _user_project_filter(user)
        ).distinct()

        project_id = self.request.query_params.get('project')
        route_id = self.request.query_params.get('route_definition')
        method = self.request.query_params.get('method')
        path = self.request.query_params.get('path')
        unlinked = self.request.query_params.get('unlinked')

        if project_id:
            qs = qs.filter(project_id=project_id)
        if route_id:
            qs = qs.filter(route_definition_id=route_id)
        if method:
            qs = qs.filter(method=method.upper())
        if path:
            qs = qs.filter(path__icontains=path)
        if unlinked == 'true':
            qs = qs.filter(route_definition__isnull=True)

        return qs

    def _check_route_definition_access(self, route_definition, user):
        """
        Ensure the linked route belongs to an accessible project (or has no project).

        A route with project=None is treated as globally accessible.
        Called alongside _check_project_access in perform_create/perform_update.
        """
        if route_definition is None:
            return
        project = route_definition.project
        if project is not None:
            _check_project_access(project, user)

    def perform_create(self, serializer):
        """Validate project and route_definition access before saving a new endpoint."""
        user = self.request.user
        project = serializer.validated_data.get('project')
        route_definition = serializer.validated_data.get('route_definition')
        _check_project_access(project, user)
        self._check_route_definition_access(route_definition, user)
        assert_project_write_access(project, user)
        endpoint = serializer.save()
        if endpoint.project:
            log_project_activity(
                endpoint.project,
                user,
                'created',
                f'Created API endpoint: {endpoint.method} {endpoint.path}',
                {'endpoint_id': endpoint.id, 'method': endpoint.method, 'path': endpoint.path},
                object_type='endpoint',
                object_id=endpoint.id,
                target_name=f'{endpoint.method} {endpoint.path}',
            )

    def perform_update(self, serializer):
        """Re-validate project and route_definition access on every update."""
        user = self.request.user
        project = serializer.validated_data.get('project', serializer.instance.project)
        route_definition = serializer.validated_data.get(
            'route_definition', serializer.instance.route_definition
        )
        _check_project_access(project, user)
        self._check_route_definition_access(route_definition, user)
        assert_project_write_access(project, user)
        endpoint = serializer.save()
        if endpoint.project:
            log_project_activity(
                endpoint.project,
                user,
                'updated',
                f'Updated API endpoint: {endpoint.method} {endpoint.path}',
                {'endpoint_id': endpoint.id, 'method': endpoint.method, 'path': endpoint.path},
                object_type='endpoint',
                object_id=endpoint.id,
                target_name=f'{endpoint.method} {endpoint.path}',
            )

    def perform_destroy(self, instance):
        """Reviewers may not delete endpoints."""
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

    @action(detail=True, methods=['get'], url_path='preview')
    def preview(self, request, pk=None):
        endpoint = self.get_object()
        if not endpoint.route_definition_id:
            return Response({'detail': 'Link this endpoint to a model route before previewing generated DRF code.'}, status=status.HTTP_400_BAD_REQUEST)
        preview_serializer = DRFPreviewSerializer(
            data={'route_definition': endpoint.route_definition_id}, context={'request': request}
        )
        preview_serializer.is_valid(raise_exception=True)
        return Response(_render_preview(preview_serializer, endpoint.permission_requirement))

    @action(detail=True, methods=['get'], url_path='mock-response')
    def mock_response(self, request, pk=None):
        endpoint = self.get_object()
        return Response({'endpoint_id': endpoint.id, 'sample': _mock_from_schema(endpoint.response_schema)})

    @action(detail=False, methods=['post'], url_path='generate')
    def generate(self, request):
        """
        POST /api/api-designer/endpoints/generate/

        Bulk-syncs ApiEndpoint records from RouteDefinition records by calling
        RouteDefinition.sync_api_endpoints() on each matched route.

        Request body
        ------------
        project   — (optional) integer project ID; limits routes to one project.
        route_ids — (optional) list of route IDs; further limits which routes
                    are synced.  If omitted, all accessible routes are processed.

        Response
        --------
        {
          message: "Processed N route(s).",
          routes_processed: N,
          summary: { created: N, updated: N, deleted: N },
          errors: [{ route_id, url_pattern, error }]
        }

        Each route's sync is independent; errors from one route do not stop
        the rest.  The counts are computed by comparing ApiEndpoint IDs before
        and after each sync call.
        """
        from models_routing.models import RouteDefinition

        user = request.user
        project_id = request.data.get('project')
        route_ids = request.data.get('route_ids')

        if route_ids is not None and not isinstance(route_ids, list):
            return Response(
                {'detail': '"route_ids" must be a list of route IDs.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if project_id is not None:
            try:
                project_id = int(project_id)
            except (TypeError, ValueError):
                return Response(
                    {'detail': '"project" must be an integer project ID.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        routes_qs = RouteDefinition.objects.filter(
            db_models.Q(project__created_by=user) |
            db_models.Q(project__members__user=user)
        ).select_related('model', 'project').distinct()

        if project_id:
            routes_qs = routes_qs.filter(project_id=project_id)
        if route_ids:
            routes_qs = routes_qs.filter(id__in=route_ids)

        total_created = total_updated = total_deleted = routes_processed = 0
        errors = []

        for route in routes_qs:
            try:
                assert_project_write_access(route.project, user)
                before_ids = set(
                    ApiEndpoint.objects.filter(route_definition=route).values_list('id', flat=True)
                )
                route.sync_api_endpoints()
                after_ids = set(
                    ApiEndpoint.objects.filter(route_definition=route).values_list('id', flat=True)
                )
                total_created += len(after_ids - before_ids)
                total_updated += len(before_ids & after_ids)
                total_deleted += len(before_ids - after_ids)
                routes_processed += 1
            except Exception as exc:
                errors.append({
                    'route_id': route.id,
                    'url_pattern': route.url_pattern,
                    'error': str(exc),
                })

        return Response({
            'message': f'Processed {routes_processed} route(s).',
            'routes_processed': routes_processed,
            'summary': {
                'created': total_created,
                'updated': total_updated,
                'deleted': total_deleted,
            },
            'errors': errors,
        })


# ==================== DRF CODE PREVIEW ====================

class APIDesignerViewSet(viewsets.ViewSet):
    """
    ViewSet with a single 'preview' action for generating DRF code snippets.

    POST /api/api-designer/preview/
      Accepts a DRFPreviewSerializer payload and returns three Python code
      strings: serializer, viewset, and router registration.

      The generated code is display-only — it is never persisted or executed.
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = DRFPreviewSerializer

    @extend_schema(tags=['api-designer'], request=DRFPreviewSerializer, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=['post'], url_path='preview')
    def preview(self, request):
        """
        Generate DRF boilerplate from a model/route definition or explicit fields.

        Input validation is handled by DRFPreviewSerializer (see serializers.py).

        Code generation rules
        ---------------------
        - If model_definition (or route_definition.model) is provided WITHOUT
          explicit 'fields', a ModelSerializer with a Meta class is generated
          that lists all field names from the model's FieldDefinition records.
        - If explicit 'fields' are provided (or no model is available), a plain
          Serializer with individual field declarations is generated.
        - An empty serializer body is kept valid by inserting 'pass'.

        Response
        --------
        {
          serializer: "<Python source string>",
          viewset:    "<Python source string>",
          router:     "<Python source string>",
        }
        """
        serializer = DRFPreviewSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        return Response(_render_preview(serializer), status=status.HTTP_200_OK)


# ==================== OVERVIEW ====================

class APIDesignerOverviewView(APIView):
    """
    GET /api/api-designer/

    Returns a summary of the API Designer app with counts scoped to the
    requesting user's projects.  Used by the frontend navigation/overview page.

    Response
    --------
    {
      page: "API Designer",
      status: "ready",
      description: "...",
      stats: { endpoints: N, schemas: N }
    }
    """

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['api-designer'], responses=OpenApiTypes.OBJECT)
    def get(self, request):
        user = request.user
        endpoint_count = ApiEndpoint.objects.filter(
            _user_project_filter(user)
        ).distinct().count()
        schema_count = ApiSchema.objects.count()

        return Response({
            'page': 'API Designer',
            'status': 'ready',
            'description': 'Manage API endpoints, schemas, and generate DRF code previews.',
            'stats': {
                'endpoints': endpoint_count,
                'schemas': schema_count,
            },
        })
