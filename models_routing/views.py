"""
models_routing/views.py

Views for the Models & Routing app — the low-code schema layer that lets
users define Django-style models, fields, relationships, and HTTP routes
without writing code.

ViewSets
--------
ModelDefinitionViewSet      — CRUD for models, with nested endpoints for fields,
                              relationships, and routes.
FieldDefinitionViewSet      — flat CRUD for fields (also accessible nested under
                              models via ModelDefinitionViewSet).
RelationshipDefinitionViewSet — CRUD for model relationships (FK / OTO / MTM).
RouteDefinitionViewSet      — CRUD for HTTP routes, with /endpoint-status and
                              /generate-endpoints sub-actions.

APIViews
--------
ModelsRoutingOverviewView — health/readiness probe for the app.
FieldTypesView            — returns the full list of available field type choices
                            with display names and descriptions.
ValidationView            — pre-flight validation for model/field/relationship/route
                            data before the user submits a full create request.

Security model
--------------
All ViewSets scope their querysets to projects the requesting user created or
is a member of.  _validate_model_access() and _resolve_project() raise
PermissionDenied when an FK points to an inaccessible project or model.

RESERVED_WORDS — model and field names are rejected if they appear in this set
to prevent conflicts with Django internals and Python builtins.
"""

from django.db import models as db_models, transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from projects.permissions import assert_project_write_access

from .models import (
    FieldDefinition,
    ModelDefinition,
    RelationshipDefinition,
    RouteDefinition,
)
from .serializers import (
    FieldDefinitionSerializer,
    ModelDefinitionSerializer,
    RelationshipDefinitionSerializer,
    RouteDefinitionSerializer,
)

# Names that conflict with Django auto-fields, Python builtins, or keywords.
# Kept in sync with FIELD_RESERVED_WORDS in serializers.py — update both together.
RESERVED_WORDS = {
    'id', 'pk', 'created_at', 'updated_at',
    'class', 'def', 'import', 'from', 'return', 'if', 'for', 'while', 'pass',
    'object', 'type', 'lambda', 'none', 'true', 'false', 'and', 'or', 'not',
    'in', 'is', 'del', 'with', 'as', 'try', 'except', 'finally', 'raise',
    'yield', 'global', 'nonlocal', 'assert', 'break', 'continue', 'else',
    'elif', 'print', 'list', 'dict', 'set', 'tuple',
}


class ModelDefinitionViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for ModelDefinition records — named models within a project.

    Standard endpoints
    ------------------
    GET    /api/models-routing/models/
    POST   /api/models-routing/models/
    GET    /api/models-routing/models/{id}/
    PUT    /api/models-routing/models/{id}/
    PATCH  /api/models-routing/models/{id}/
    DELETE /api/models-routing/models/{id}/

    Filters on GET /models/
    -----------------------
    ?project=<id> — narrow to one project's models. Without this, the list
                    includes every model in every project the user can access.

    Uses lookup_field = 'id' (matches the URL kwarg 'id' in nested actions).

    Nested field endpoints
    ----------------------
    GET    /models/{id}/fields/              — list fields, ordered by order/name
    POST   /models/{id}/fields/              — add a field (model injected via save)
    GET    /models/{id}/fields/{field_id}/   — retrieve a single field
    PUT    /models/{id}/fields/{field_id}/   — full update
    PATCH  /models/{id}/fields/{field_id}/   — partial update
    DELETE /models/{id}/fields/{field_id}/   — delete
    POST   /models/{id}/reorder-fields/      — atomically set field.order values
      Body: { "order": [<field_id>, ...] }

    Nested relationship endpoints
    -----------------------------
    GET    /models/{id}/relationships/         — list outgoing relationships
    POST   /models/{id}/relationships/         — create (from_model injected)
    GET/PUT/PATCH/DELETE /models/{id}/relationships/{rel_id}/

    Nested route endpoints
    ----------------------
    GET    /models/{id}/routes/               — list routes for this model
    POST   /models/{id}/routes/               — create a route (model + project injected)
    GET/PUT/PATCH/DELETE /models/{id}/routes/{route_id}/

    Security
    --------
    perform_create validates project access before saving.
    Nested relationship and route writes inject from_model / model
    from the URL rather than trusting the request body.
    """

    serializer_class = ModelDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = 'id'

    def get_queryset(self):
        """
        Return models belonging to the user's accessible projects.

        ?project=<id> narrows to a single project — without this, every
        project a user belongs to shows the exact same full model list,
        since the access-control filter alone matches across all of them.
        """
        user = self.request.user
        qs = ModelDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).distinct()
        project_id = self.request.query_params.get('project')
        if project_id:
            qs = qs.filter(project_id=project_id)
        return qs

    def perform_create(self, serializer):
        """Validate project access before creating a new model definition."""
        project = serializer.validated_data.get('project')
        if project:
            user = self.request.user
            has_access = (
                project.created_by == user or
                project.members.filter(user=user).exists()
            )
            if not has_access:
                raise PermissionDenied('You do not have access to this project.')
            assert_project_write_access(project, user)
        serializer.save()

    def perform_update(self, serializer):
        """Reviewers may not edit model definitions."""
        assert_project_write_access(serializer.instance.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        """Reviewers may not delete model definitions."""
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

    # ==================== NESTED FIELD ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='fields')
    def fields(self, request, id=None):
        """
        GET  — list all fields for this model ordered by order then name.
        POST — create a field; 'model' is injected automatically.
        """
        model = self.get_object()
        if request.method == 'GET':
            serializer = FieldDefinitionSerializer(
                model.fields.select_related('model').order_by('order', 'name'), many=True
            )
            return Response(serializer.data)
        assert_project_write_access(model.project, request.user)
        serializer = FieldDefinitionSerializer(
            data=request.data,
            context={**self.get_serializer_context(), 'model': model},
        )
        if serializer.is_valid():
            serializer.save(model=model)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='fields/(?P<field_id>[^/.]+)')
    def field_detail(self, request, id=None, field_id=None):
        """GET / PUT / PATCH / DELETE for a single field on this model."""
        model = self.get_object()
        field = get_object_or_404(FieldDefinition.objects.select_related('model'), model=model, id=field_id)
        if request.method == 'GET':
            return Response(FieldDefinitionSerializer(field).data)
        assert_project_write_access(model.project, request.user)
        if request.method == 'DELETE':
            field.delete()
            return Response({'message': 'Field deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = FieldDefinitionSerializer(field, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], url_path='reorder-fields')
    def reorder_fields(self, request, id=None):
        """
        POST /models/{id}/reorder-fields/

        Atomically assign order values to fields based on position in the list.

        Body: { "order": [<field_id>, <field_id>, ...] }

        All provided IDs must belong to this model.  Uses transaction.atomic()
        so a partial failure leaves the model in its original ordering state.
        Returns the full ordered field list on success.
        """
        model = self.get_object()
        assert_project_write_access(model.project, request.user)
        field_ids = request.data.get('order', [])

        if not isinstance(field_ids, list) or not field_ids:
            return Response(
                {'error': '"order" must be a non-empty list of field IDs.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        model_field_ids = set(model.fields.values_list('id', flat=True))
        invalid = [fid for fid in field_ids if fid not in model_field_ids]
        if invalid:
            return Response(
                {'error': f'Field IDs not found on this model: {invalid}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            for order_idx, field_id in enumerate(field_ids):
                FieldDefinition.objects.filter(id=field_id, model=model).update(order=order_idx)

        serializer = FieldDefinitionSerializer(
            model.fields.select_related('model').order_by('order', 'name'), many=True
        )
        return Response(serializer.data)

    # ==================== NESTED RELATIONSHIP ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='relationships')
    def relationships(self, request, id=None):
        """
        GET  — list outgoing relationships from this model (i.e. where from_model=this).
        POST — create a relationship; 'from_model' is injected from the URL.
        """
        model = self.get_object()
        if request.method == 'GET':
            serializer = RelationshipDefinitionSerializer(
                model.outgoing_relationships.select_related('to_model').all(), many=True
            )
            return Response(serializer.data)
        assert_project_write_access(model.project, request.user)
        data = request.data.copy()
        data['from_model'] = model.id
        serializer = RelationshipDefinitionSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='relationships/(?P<rel_id>[^/.]+)')
    def relationship_detail(self, request, id=None, rel_id=None):
        """GET / PUT / PATCH / DELETE for a single relationship from this model."""
        model = self.get_object()
        rel = get_object_or_404(RelationshipDefinition, from_model=model, id=rel_id)
        if request.method == 'GET':
            return Response(RelationshipDefinitionSerializer(rel).data)
        assert_project_write_access(model.project, request.user)
        if request.method == 'DELETE':
            rel.delete()
            return Response({'message': 'Relationship deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        data = request.data.copy()
        data['from_model'] = model.id
        partial = request.method == 'PATCH'
        serializer = RelationshipDefinitionSerializer(rel, data=data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== NESTED ROUTE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='routes')
    def routes(self, request, id=None):
        """
        GET  — list all routes for this model.
        POST — create a route; 'model' and 'project' are injected from the model.
               Saving a route triggers sync_api_endpoints() via the model's save hook.
        """
        model = self.get_object()
        if request.method == 'GET':
            serializer = RouteDefinitionSerializer(
                model.routes.select_related('project').all(), many=True
            )
            return Response(serializer.data)
        assert_project_write_access(model.project, request.user)
        data = request.data.copy()
        data['model'] = model.id
        serializer = RouteDefinitionSerializer(data=data)
        if serializer.is_valid():
            serializer.save(project=model.project)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='routes/(?P<route_id>[^/.]+)')
    def route_detail(self, request, id=None, route_id=None):
        """GET / PUT / PATCH / DELETE for a single route on this model."""
        model = self.get_object()
        route = get_object_or_404(RouteDefinition, model=model, id=route_id)
        if request.method == 'GET':
            return Response(RouteDefinitionSerializer(route).data)
        assert_project_write_access(model.project, request.user)
        if request.method == 'DELETE':
            route.delete()
            return Response({'message': 'Route deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        data = request.data.copy()
        data['model'] = model.id
        partial = request.method == 'PATCH'
        serializer = RouteDefinitionSerializer(route, data=data, partial=partial)
        if serializer.is_valid():
            serializer.save(project=model.project)
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class FieldDefinitionViewSet(viewsets.ModelViewSet):
    """
    Flat CRUD ViewSet for FieldDefinition records.

    This provides a global /fields/ endpoint for use cases where the
    model ID is already known and the nested endpoint is not needed.
    The nested endpoint (ModelDefinitionViewSet.fields) is preferred
    when operating on a single model's fields.

    When 'model_id' is in the URL kwargs (nested router pattern), the
    queryset is automatically filtered to that model and access is
    validated via _get_scoped_model().

    Filters on GET /fields/
    -----------------------
    (No query param filters currently; use the nested endpoint for
    model-scoped filtering instead.)
    """

    serializer_class = FieldDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def _get_scoped_model(self, model_id):
        """
        Fetch a ModelDefinition by ID and ensure the user can access it.

        Returns a 404 if the model does not exist or if the user's projects
        do not include the model's project.
        """
        user = self.request.user
        return get_object_or_404(
            ModelDefinition.objects.filter(
                db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
            ),
            id=model_id,
        )

    def get_queryset(self):
        """Return fields scoped to the user's accessible projects."""
        user = self.request.user
        model_id = self.kwargs.get('model_id')
        base = FieldDefinition.objects.select_related('model').filter(
            db_models.Q(model__project__created_by=user) | db_models.Q(model__project__members__user=user)
        ).distinct()
        if model_id:
            return base.filter(model_id=model_id).order_by('order', 'name')
        return base

    def get_serializer_context(self):
        context = super().get_serializer_context()
        model_id = self.kwargs.get('model_id')
        if model_id:
            context['model'] = self._get_scoped_model(model_id)
        return context

    def perform_create(self, serializer):
        """If called from the nested router, inject and validate the model."""
        model_id = self.kwargs.get('model_id')
        if model_id:
            model = self._get_scoped_model(model_id)
            assert_project_write_access(model.project, self.request.user)
            serializer.save(model=model)
        else:
            serializer.save()

    def perform_update(self, serializer):
        """If called from the nested router, re-validate model access on update."""
        model_id = self.kwargs.get('model_id')
        if model_id:
            self._get_scoped_model(model_id)
        assert_project_write_access(serializer.instance.model.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        assert_project_write_access(instance.model.project, self.request.user)
        instance.delete()


class RelationshipDefinitionViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for RelationshipDefinition records — typed model links.

    Relationship types
    ------------------
    fk  — ForeignKey (many-to-one)
    oto — OneToOneField
    mtm — ManyToManyField

    Standard endpoints
    ------------------
    GET    /api/models-routing/relationships/
    POST   /api/models-routing/relationships/
    GET    /api/models-routing/relationships/{id}/
    PUT    /api/models-routing/relationships/{id}/
    PATCH  /api/models-routing/relationships/{id}/
    DELETE /api/models-routing/relationships/{id}/

    Filters on GET /relationships/
    -------------------------------
    ?project=<id>              — narrow to one project's relationships
    ?from_model=<id>          — filter by source model ID
    ?to_model=<id>            — filter by target model ID
    ?relationship_type=<str>  — filter by type code (fk, oto, mtm)

    Security
    --------
    _validate_model_access() checks that BOTH from_model and to_model belong
    to projects the user can access.  This prevents IDOR attacks where a user
    crafts a relationship that references a model in another user's project.
    """

    serializer_class = RelationshipDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def _user_model_ids(self):
        """Return the set of ModelDefinition PKs the user can access."""
        user = self.request.user
        return set(
            ModelDefinition.objects.filter(
                db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
            ).values_list('id', flat=True)
        )

    def get_queryset(self):
        """
        Return relationships where from_model is in the user's accessible projects.

        ?project=<id> narrows to one project's relationships — same gap as
        ModelDefinitionViewSet: without it, every project shows every
        relationship the user can access anywhere.
        """
        user = self.request.user
        qs = RelationshipDefinition.objects.filter(
            db_models.Q(from_model__project__created_by=user) |
            db_models.Q(from_model__project__members__user=user)
        ).select_related('from_model', 'to_model').distinct()

        project_id = self.request.query_params.get('project')
        from_model_id = self.request.query_params.get('from_model')
        to_model_id = self.request.query_params.get('to_model')
        rel_type = self.request.query_params.get('relationship_type')

        if project_id:
            qs = qs.filter(from_model__project_id=project_id)
        if from_model_id:
            qs = qs.filter(from_model_id=from_model_id)
        if to_model_id:
            qs = qs.filter(to_model_id=to_model_id)
        if rel_type:
            qs = qs.filter(relationship_type=rel_type)

        return qs

    def _validate_model_access(self, from_model, to_model):
        """
        Raise PermissionDenied if either model is not in the user's accessible projects.

        Called from both perform_create and perform_update to prevent IDOR
        via the from_model / to_model FK fields.
        """
        allowed = self._user_model_ids()
        if from_model and from_model.id not in allowed:
            raise PermissionDenied('You do not have access to the from_model.')
        if to_model and to_model.id not in allowed:
            raise PermissionDenied('You do not have access to the to_model.')

    def perform_create(self, serializer):
        from_model = serializer.validated_data.get('from_model')
        self._validate_model_access(from_model, serializer.validated_data.get('to_model'))
        if from_model:
            assert_project_write_access(from_model.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        assert_project_write_access(instance.from_model.project, self.request.user)
        instance.delete()

    def perform_update(self, serializer):
        assert_project_write_access(serializer.instance.from_model.project, self.request.user)
        self._validate_model_access(
            serializer.validated_data.get('from_model'),
            serializer.validated_data.get('to_model'),
        )
        serializer.save()


class RouteDefinitionViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for RouteDefinition records — HTTP route patterns for models.

    Saving a route automatically calls RouteDefinition.sync_api_endpoints()
    via the model's save() hook, creating/updating/deleting ApiEndpoint records
    to match the route's method list.

    Standard endpoints
    ------------------
    GET    /api/models-routing/routes/
    POST   /api/models-routing/routes/
    GET    /api/models-routing/routes/{id}/
    PUT    /api/models-routing/routes/{id}/
    PATCH  /api/models-routing/routes/{id}/
    DELETE /api/models-routing/routes/{id}/

    Sub-actions
    -----------
    GET  /routes/{id}/endpoint-status/
      Returns the sync status of each expected HTTP method — whether a
      corresponding ApiEndpoint exists, plus a list of orphaned endpoints
      (methods no longer in the route definition).

    POST /routes/{id}/generate-endpoints/
      Force-runs sync_api_endpoints() for this route and returns a summary
      of created/updated/deleted counts plus the current endpoint list.

    Filters on GET /routes/
    -----------------------
    ?model=<id>     — filter by model ID
    ?project=<id>   — filter by project ID
    ?method=<str>   — filter routes that include this HTTP method

    Security
    --------
    _resolve_project() derives the project from the submitted model and
    validates that the user has access.  'project' on the serializer is
    read-only and always injected here via serializer.save(project=project).
    """

    serializer_class = RouteDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = RouteDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).select_related('model', 'project').distinct()

        model_id = self.request.query_params.get('model')
        project_id = self.request.query_params.get('project')
        method = self.request.query_params.get('method')

        if model_id:
            qs = qs.filter(model_id=model_id)
        if project_id:
            qs = qs.filter(project_id=project_id)
        if method:
            qs = qs.filter(methods__contains=[method.upper()])

        return qs

    def _resolve_project(self, model):
        """
        Derive and validate the project from the submitted model.

        Returns None if the model has no project (global model).  Raises
        PermissionDenied if the model's project is not accessible to the user.
        Called from perform_create and perform_update to set the route's project.
        """
        if not model or not model.project:
            return None
        user = self.request.user
        project = model.project
        has_access = (
            project.created_by == user or
            project.members.filter(user=user).exists()
        )
        if not has_access:
            raise PermissionDenied("You do not have access to this model's project.")
        return project

    def perform_create(self, serializer):
        """Inject the resolved project and save; save() triggers endpoint sync."""
        project = self._resolve_project(serializer.validated_data.get('model'))
        assert_project_write_access(project, self.request.user)
        serializer.save(project=project)

    def perform_update(self, serializer):
        """Re-validate project access on update; save() triggers endpoint sync."""
        assert_project_write_access(serializer.instance.project, self.request.user)
        project = self._resolve_project(serializer.validated_data.get('model'))
        serializer.save(project=project)

    def perform_destroy(self, instance):
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

    @action(detail=True, methods=['get'], url_path='endpoint-status')
    def endpoint_status(self, request, pk=None):
        """
        GET /api/models-routing/routes/{id}/endpoint-status/

        Returns the current sync state between this route and its ApiEndpoints.

        For each HTTP method in the route's 'methods' list, reports whether
        a corresponding ApiEndpoint exists.  Also lists 'orphaned' endpoints —
        ApiEndpoint records that still reference this route but whose method is
        no longer in the route definition.

        Response shape
        --------------
        {
          route_id:           <int>,
          url_pattern:        <str>,
          is_synced:          <bool>,
          methods:            [{ method, synced, endpoint_id, path }],
          orphaned_endpoints: [{ method, endpoint_id, path, note }],
          summary:            { expected, synced, missing, orphaned },
        }
        """
        from api_designer.models import ApiEndpoint

        route = self.get_object()
        existing = {e.method: e for e in ApiEndpoint.objects.filter(route_definition=route)}
        expected_methods = route.normalize_methods(route.methods)

        method_status = [
            {
                'method': method,
                'synced': method in existing,
                'endpoint_id': existing[method].id if method in existing else None,
                'path': existing[method].path if method in existing else route.url_pattern,
            }
            for method in expected_methods
        ]

        # Endpoints whose method is no longer in the route definition.
        orphaned = [
            {
                'method': m,
                'endpoint_id': existing[m].id,
                'path': existing[m].path,
                'note': 'Method no longer in route definition',
            }
            for m in set(existing.keys()) - set(expected_methods)
        ]

        synced_count = sum(1 for m in method_status if m['synced'])
        return Response({
            'route_id': route.id,
            'url_pattern': route.url_pattern,
            'is_synced': synced_count == len(method_status) and not orphaned,
            'methods': method_status,
            'orphaned_endpoints': orphaned,
            'summary': {
                'expected': len(expected_methods),
                'synced': synced_count,
                'missing': len(expected_methods) - synced_count,
                'orphaned': len(orphaned),
            },
        })

    @action(detail=True, methods=['post'], url_path='generate-endpoints')
    def generate_endpoints(self, request, pk=None):
        """
        POST /api/models-routing/routes/{id}/generate-endpoints/

        Force-syncs ApiEndpoint records for this single route by calling
        route.sync_api_endpoints().  Counts created/updated/deleted by comparing
        ApiEndpoint IDs before and after the sync call.

        Response shape
        --------------
        {
          message:      "Synced endpoints for route '...'.",
          route_id:     <int>,
          url_pattern:  <str>,
          summary:      { created, updated, deleted },
          endpoints:    [<ApiEndpointSerializer data>],
        }
        """
        from api_designer.models import ApiEndpoint
        from api_designer.serializers import ApiEndpointSerializer

        route = self.get_object()
        assert_project_write_access(route.project, request.user)
        before_ids = set(ApiEndpoint.objects.filter(route_definition=route).values_list('id', flat=True))

        route.sync_api_endpoints()

        endpoints_qs = ApiEndpoint.objects.filter(route_definition=route)
        after_ids = set(endpoints_qs.values_list('id', flat=True))

        return Response({
            'message': f'Synced endpoints for route "{route.url_pattern}".',
            'route_id': route.id,
            'url_pattern': route.url_pattern,
            'summary': {
                'created': len(after_ids - before_ids),
                'updated': len(before_ids & after_ids),
                'deleted': len(before_ids - after_ids),
            },
            'endpoints': ApiEndpointSerializer(endpoints_qs, many=True).data,
        })


class ModelsRoutingOverviewView(APIView):
    """GET /api/models-routing/ — health/readiness probe for the Models & Routing app."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Models & Routing',
            'status': 'ready',
            'description': 'Backend endpoint for live model definitions, relationships, and route metadata.',
        })


class FieldTypesView(APIView):
    """
    GET /api/models-routing/field-types/

    Returns the complete list of available FieldDefinition field types with
    their display names and descriptions.  The frontend uses this to populate
    the field type dropdown when a user is designing a model.

    Response shape
    --------------
    {
      field_types: [
        { value: "char", display: "CharField", description: "Short text up to 200 characters" },
        ...
      ]
    }
    """

    permission_classes = [permissions.IsAuthenticated]

    FIELD_TYPE_META = {
        'char':     {'display': 'CharField',     'description': 'Short text up to 200 characters'},
        'text':     {'display': 'TextField',     'description': 'Long text, unlimited length'},
        'int':      {'display': 'IntegerField',  'description': 'Whole number'},
        'float':    {'display': 'FloatField',    'description': 'Decimal number'},
        'bool':     {'display': 'BooleanField',  'description': 'True or False'},
        'date':     {'display': 'DateField',     'description': 'Date only (YYYY-MM-DD)'},
        'datetime': {'display': 'DateTimeField', 'description': 'Date and time'},
        'json':     {'display': 'JSONField',     'description': 'Arbitrary JSON data'},
        'email':    {'display': 'EmailField',    'description': 'Validated email address'},
        'slug':     {'display': 'SlugField',     'description': 'URL-safe identifier'},
        'url':      {'display': 'URLField',      'description': 'Validated URL'},
    }

    def get(self, request):
        field_types = [
            {
                'value': value,
                'display': meta['display'],
                'description': meta['description'],
            }
            for value, meta in self.FIELD_TYPE_META.items()
        ]
        return Response({'field_types': field_types})


class ValidationView(APIView):
    """
    POST /api/models-routing/validate/

    Pre-flight validation for model, field, relationship, and route data.
    Returns a list of field-level errors without persisting anything.

    The frontend calls this endpoint before submitting a full create request
    to give the user inline feedback on reserved words, duplicate names,
    invalid URL patterns, and inaccessible FK references.

    Request body (all sections optional)
    -------------------------------------
    {
      model:         { name, app_label, project },
      fields:        [{ name, field_type }],
      relationships: [{ from_model, to_model }],
      routes:        [{ url_pattern, methods, model }],
    }

    Response
    --------
    200: { valid: true, message: "All validations passed" }
    400: { valid: false, errors: [{ field, message }] }

    Validation rules
    ----------------
    model:
      - name and app_label are required
      - name must not be in RESERVED_WORDS
      - (name, app_label, project) must be unique within the user's projects

    fields:
      - name and field_type are required per field
      - name must not be in RESERVED_WORDS
      - names must be unique within the submitted list

    relationships:
      - from_model and to_model are required and must exist in the user's projects

    routes:
      - url_pattern is required and must start with '/'
      - at least one HTTP method is required; all methods must be valid
      - (url_pattern, model) must be unique within the submitted list and
        must not already exist in the database
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        errors = []
        user = request.user
        user_models = ModelDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        )

        # ---- Validate ModelDefinition ----
        if 'model' in request.data:
            model_data = request.data['model']
            name = model_data.get('name', '').lower()
            app_label = model_data.get('app_label', '')
            project_id = model_data.get('project')

            if not name:
                errors.append({'field': 'model.name', 'message': 'Model name is required'})
            if not app_label:
                errors.append({'field': 'model.app_label', 'message': 'App label is required'})
            if name in RESERVED_WORDS:
                errors.append({'field': 'model.name', 'message': f'Model name "{name}" is a reserved word'})

            if name and app_label:
                qs = user_models.filter(name__iexact=name, app_label__iexact=app_label)
                if project_id:
                    qs = qs.filter(project_id=project_id)
                if qs.exists():
                    errors.append({'field': 'model', 'message': f'Model "{app_label}.{name}" already exists in this project'})

        # ---- Validate FieldDefinitions ----
        if 'fields' in request.data and isinstance(request.data['fields'], list):
            field_names = set()
            for idx, field in enumerate(request.data['fields']):
                field_name = field.get('name', '').lower()
                field_type = field.get('field_type', '')

                if not field_name:
                    errors.append({
                        'field': f'fields[{idx}].name',
                        'message': 'Field name is required'
                    })
                if not field_type:
                    errors.append({
                        'field': f'fields[{idx}].field_type',
                        'message': 'Field type is required'
                    })
                if field_name in RESERVED_WORDS:
                    errors.append({
                        'field': f'fields[{idx}].name',
                        'message': f'Field name "{field_name}" is a reserved word'
                    })
                if field_name in field_names:
                    errors.append({
                        'field': f'fields[{idx}].name',
                        'message': f'Duplicate field name "{field_name}"'
                    })
                field_names.add(field_name)

        # ---- Validate RelationshipDefinitions ----
        if 'relationships' in request.data and isinstance(request.data['relationships'], list):
            user_model_ids = set(user_models.values_list('id', flat=True))
            for idx, rel in enumerate(request.data['relationships']):
                from_model_id = rel.get('from_model')
                to_model_id = rel.get('to_model')

                if not from_model_id:
                    errors.append({
                        'field': f'relationships[{idx}].from_model',
                        'message': 'From model is required'
                    })
                if not to_model_id:
                    errors.append({
                        'field': f'relationships[{idx}].to_model',
                        'message': 'To model is required'
                    })

                if from_model_id and from_model_id not in user_model_ids:
                    errors.append({
                        'field': f'relationships[{idx}].from_model',
                        'message': f'Model with ID {from_model_id} does not exist'
                    })
                if to_model_id and to_model_id not in user_model_ids:
                    errors.append({
                        'field': f'relationships[{idx}].to_model',
                        'message': f'Model with ID {to_model_id} does not exist'
                    })

        # ---- Validate RouteDefinitions ----
        valid_http_methods = {'GET', 'POST', 'PUT', 'PATCH', 'DELETE'}
        if 'routes' in request.data and isinstance(request.data['routes'], list):
            seen_patterns: dict[str, int] = {}
            for idx, route in enumerate(request.data['routes']):
                url_pattern = route.get('url_pattern', '').strip()
                methods = route.get('methods', [])
                model_id = route.get('model')

                if not url_pattern:
                    errors.append({
                        'field': f'routes[{idx}].url_pattern',
                        'message': 'URL pattern is required'
                    })
                elif not url_pattern.startswith('/'):
                    errors.append({
                        'field': f'routes[{idx}].url_pattern',
                        'message': "URL pattern must start with '/'"
                    })

                if not methods:
                    errors.append({
                        'field': f'routes[{idx}].methods',
                        'message': 'At least one HTTP method is required'
                    })
                else:
                    invalid_methods = [
                        m for m in methods
                        if isinstance(m, str) and m.strip().upper() not in valid_http_methods
                    ]
                    if invalid_methods:
                        errors.append({
                            'field': f'routes[{idx}].methods',
                            'message': f'Invalid HTTP methods: {invalid_methods}'
                        })

                if url_pattern and model_id:
                    route_key = f'{model_id}:{url_pattern}'
                    if route_key in seen_patterns:
                        errors.append({
                            'field': f'routes[{idx}].url_pattern',
                            'message': f'Duplicate url_pattern "{url_pattern}" for this model (conflicts with routes[{seen_patterns[route_key]}])'
                        })
                    else:
                        seen_patterns[route_key] = idx
                    if user_models.filter(id=model_id, routes__url_pattern=url_pattern).exists():
                        errors.append({
                            'field': f'routes[{idx}].url_pattern',
                            'message': f'A route with url_pattern "{url_pattern}" already exists for this model'
                        })

        if errors:
            return Response({
                'valid': False,
                'errors': errors
            }, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'valid': True,
            'message': 'All validations passed'
        }, status=status.HTTP_200_OK)
