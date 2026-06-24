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

import re

from django.db import models as db_models
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from projects.permissions import assert_project_write_access

from .models import ApiEndpoint, ApiSchema
from .serializers import ApiEndpointSerializer, ApiSchemaSerializer, DRFPreviewSerializer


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
    if project is None:
        return
    has_access = (
        project.created_by == user or
        project.members.filter(user=user).exists()
    )
    if not has_access:
        raise PermissionDenied('You do not have access to this project.')


def _class_name(value, fallback='Generated'):
    """Convert endpoint labels/paths into a conservative Python class name stem."""
    parts = re.findall(r'[A-Za-z0-9]+', value or '')
    name = ''.join(part[:1].upper() + part[1:] for part in parts)
    return name or fallback


def _router_prefix_from_path(path):
    """Use the endpoint path as a stable router prefix without leading API noise."""
    cleaned = (path or '').strip('/').replace('<', '').replace('>', '')
    parts = [part for part in cleaned.split('/') if part and not part.startswith(':')]
    if parts and parts[0].lower() == 'api':
        parts = parts[1:]
    return '/'.join(parts) or 'generated'


def _sample_for_json_schema(schema):
    """Build a deterministic sample object from a small JSON Schema subset."""
    if not isinstance(schema, dict):
        return schema if schema is not None else {}

    if 'example' in schema:
        return schema['example']
    if 'default' in schema:
        return schema['default']

    schema_type = schema.get('type')
    if schema_type == 'object' or 'properties' in schema:
        return {
            key: _sample_for_json_schema(value)
            for key, value in (schema.get('properties') or {}).items()
        }
    if schema_type == 'array':
        return [_sample_for_json_schema(schema.get('items') or {})]
    if schema_type == 'integer':
        return 1
    if schema_type == 'number':
        return 1.0
    if schema_type == 'boolean':
        return True
    if schema_type == 'null':
        return None
    return 'string'


def _sample_for_field(field):
    """Map ForgeFlow model field types to simple mock response values."""
    field_type = (field.field_type or '').lower()
    if field_type == 'int':
        return 1
    if field_type == 'float':
        return 1.0
    if field_type == 'bool':
        return True
    if field_type == 'date':
        return '2026-06-24'
    if field_type == 'datetime':
        return '2026-06-24T12:00:00Z'
    if field_type == 'json':
        return {}
    if field_type == 'email':
        return 'user@example.com'
    if field_type == 'url':
        return 'https://example.com'
    return f'sample_{field.name}'


def _model_sample(model, include_id=True):
    """Create a deterministic request/response sample from model fields."""
    if not model:
        return {}
    sample = {'id': 1} if include_id else {}
    for field in model.fields.all():
        sample[field.name] = _sample_for_field(field)
    return sample


def _fields_from_schema(schema):
    """Convert JSON schema properties into explicit DRF preview fields."""
    if not isinstance(schema, dict):
        return []
    properties = schema.get('properties')
    if not isinstance(properties, dict):
        return []

    required = set(schema.get('required') or [])
    type_map = {
        'string': 'CharField',
        'integer': 'IntegerField',
        'number': 'FloatField',
        'boolean': 'BooleanField',
        'object': 'JSONField',
        'array': 'JSONField',
    }
    return [
        {
            'name': name,
            'field_type': type_map.get((definition or {}).get('type'), 'CharField'),
            'required': name in required,
            'unique': False,
            'default': '',
            'help_text': (definition or {}).get('description', ''),
        }
        for name, definition in properties.items()
    ]


def _build_drf_preview(preview_serializer, permission='IsAuthenticated'):
    """Build serializer, viewset, and router code from a validated preview serializer."""
    serializer_name = preview_serializer.build_serializer_name()
    viewset_name = preview_serializer.build_viewset_name()
    router_prefix = preview_serializer.build_router_prefix()
    router_basename = preview_serializer.build_router_basename()
    model = preview_serializer._resolved_model()

    if model and not preview_serializer.validated_data.get('fields'):
        field_names = ['id'] + [f.name for f in model.fields.select_related('model').all()]
        fields_repr = '[' + ', '.join(f"'{n}'" for n in field_names) + ']'
        serializer_code = '\n'.join([
            'from rest_framework import serializers',
            '',
            '',
            f'class {serializer_name}(serializers.ModelSerializer):',
            '    class Meta:',
            f'        model = {model.name}  # {model.app_label}.{model.name}',
            f'        fields = {fields_repr}',
        ])
        queryset_line = f'    queryset = {model.name}.objects.all()'
    else:
        field_lines = preview_serializer.get_field_lines() or ['    pass']
        serializer_code = '\n'.join([
            'from rest_framework import serializers',
            '',
            '',
            f'class {serializer_name}(serializers.Serializer):',
            *field_lines,
        ])
        queryset_line = '    queryset = []  # Replace with your queryset'

    viewset_code = '\n'.join([
        'from rest_framework import permissions, viewsets',
        f'from .serializers import {serializer_name}',
        '',
        '',
        f'class {viewset_name}(viewsets.ModelViewSet):',
        f'    serializer_class = {serializer_name}',
        f'    permission_classes = [permissions.{permission}]',
        queryset_line,
    ])

    router_code = '\n'.join([
        'from rest_framework.routers import DefaultRouter',
        f'from .views import {viewset_name}',
        '',
        '',
        'router = DefaultRouter()',
        f"router.register(r'{router_prefix}', {viewset_name}, basename='{router_basename}')",
        '',
        'urlpatterns = router.urls',
    ])

    return {
        'serializer': serializer_code,
        'viewset': viewset_code,
        'router': router_code,
    }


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
        """Prefetch related endpoints for the endpoint_count computed field."""
        qs = ApiSchema.objects.prefetch_related('request_endpoints', 'response_endpoints').all()
        name = self.request.query_params.get('name')
        if name:
            qs = qs.filter(name__icontains=name)
        return qs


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
        serializer.save()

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
        serializer.save()

    def perform_destroy(self, instance):
        """Reviewers may not delete endpoints."""
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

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
                {'error': '"route_ids" must be a list of route IDs.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if project_id is not None:
            try:
                project_id = int(project_id)
            except (TypeError, ValueError):
                return Response(
                    {'error': '"project" must be an integer project ID.'},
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

    @action(detail=True, methods=['get'], url_path='preview')
    def preview(self, request, pk=None):
        """
        GET /api/api-designer/endpoints/{id}/preview/

        Return DRF serializer/viewset/router code plus deterministic mock request
        and response samples for the selected endpoint.
        """
        endpoint = self.get_object()
        warnings = []
        model = endpoint.route_definition.model if endpoint.route_definition else None

        preview_payload = {
            'serializer_name': f'{_class_name(endpoint.name)}Serializer',
            'viewset_name': f'{_class_name(endpoint.name)}ViewSet',
            'router_prefix': _router_prefix_from_path(endpoint.path),
            'router_basename': _router_prefix_from_path(endpoint.path).replace('/', '-'),
        }

        if endpoint.route_definition_id:
            preview_payload['route_definition'] = endpoint.route_definition_id
        elif endpoint.response_schema:
            preview_payload['fields'] = _fields_from_schema(endpoint.response_schema.schema)
            warnings.append('Endpoint is not linked to a route definition; preview uses the response schema.')
        elif endpoint.request_schema:
            preview_payload['fields'] = _fields_from_schema(endpoint.request_schema.schema)
            warnings.append('Endpoint is not linked to a route definition; preview uses the request schema.')
        else:
            preview_payload['fields'] = []
            warnings.append('Endpoint is not linked to a route definition or schema.')

        preview_serializer = DRFPreviewSerializer(
            data=preview_payload,
            context={'request': request},
        )
        preview_serializer.is_valid(raise_exception=True)
        code = _build_drf_preview(preview_serializer, permission=endpoint.permission)

        if not model:
            warnings.append('No model mapping is available for this endpoint.')
        if not endpoint.request_schema:
            warnings.append('No request schema is attached.')
        if not endpoint.response_schema:
            warnings.append('No response schema is attached.')

        request_sample = (
            _sample_for_json_schema(endpoint.request_schema.schema)
            if endpoint.request_schema
            else _model_sample(model, include_id=False)
        )
        response_sample = (
            _sample_for_json_schema(endpoint.response_schema.schema)
            if endpoint.response_schema
            else _model_sample(model, include_id=True)
        )

        return Response({
            **code,
            'request_sample': request_sample,
            'response_sample': response_sample,
            'warnings': warnings,
        }, status=status.HTTP_200_OK)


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
        return Response(_build_drf_preview(serializer), status=status.HTTP_200_OK)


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
