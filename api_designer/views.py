from django.db import models as db_models
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ApiEndpoint, ApiSchema
from .serializers import ApiEndpointSerializer, ApiSchemaSerializer, DRFPreviewSerializer


def _user_project_filter(user):
    return (
        db_models.Q(project__created_by=user) |
        db_models.Q(project__members__user=user)
    )


def _check_project_access(project, user):
    if project is None:
        return
    has_access = (
        project.created_by == user or
        project.members.filter(user=user).exists()
    )
    if not has_access:
        raise PermissionDenied('You do not have access to this project.')


# ==================== API SCHEMA ====================

class ApiSchemaViewSet(viewsets.ModelViewSet):
    serializer_class = ApiSchemaSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = ApiSchema.objects.prefetch_related('request_endpoints', 'response_endpoints').all()
        name = self.request.query_params.get('name')
        if name:
            qs = qs.filter(name__icontains=name)
        return qs


# ==================== API ENDPOINT ====================

class ApiEndpointViewSet(viewsets.ModelViewSet):
    serializer_class = ApiEndpointSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = ApiEndpoint.objects.select_related(
            'request_schema', 'response_schema', 'route_definition', 'project'
        ).filter(
            _user_project_filter(user) | db_models.Q(project__isnull=True)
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
        """Ensure the linked route belongs to an accessible project (or has no project)."""
        if route_definition is None:
            return
        project = route_definition.project
        if project is not None:
            _check_project_access(project, user)

    def perform_create(self, serializer):
        user = self.request.user
        project = serializer.validated_data.get('project')
        route_definition = serializer.validated_data.get('route_definition')
        _check_project_access(project, user)
        self._check_route_definition_access(route_definition, user)
        serializer.save()

    def perform_update(self, serializer):
        user = self.request.user
        project = serializer.validated_data.get('project', serializer.instance.project)
        route_definition = serializer.validated_data.get(
            'route_definition', serializer.instance.route_definition
        )
        _check_project_access(project, user)
        self._check_route_definition_access(route_definition, user)
        serializer.save()

    @action(detail=False, methods=['post'], url_path='generate')
    def generate(self, request):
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
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['post'], url_path='preview')
    def preview(self, request):
        serializer = DRFPreviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        serializer_name = serializer.build_serializer_name()
        viewset_name = serializer.build_viewset_name()
        router_prefix = serializer.build_router_prefix()
        router_basename = serializer.build_router_basename()

        model = serializer._resolved_model()

        if model and not serializer.validated_data.get('fields'):
            # Generate a ModelSerializer with a Meta class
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
        else:
            field_lines = serializer.get_field_lines()
            if not field_lines:
                field_lines = ['    pass']
            serializer_code = '\n'.join([
                'from rest_framework import serializers',
                '',
                '',
                f'class {serializer_name}(serializers.Serializer):',
                *field_lines,
            ])

        viewset_code = '\n'.join([
            'from rest_framework import viewsets',
            f'from .serializers import {serializer_name}',
            '',
            '',
            f'class {viewset_name}(viewsets.ModelViewSet):',
            f'    serializer_class = {serializer_name}',
            '    queryset = []  # Replace with your queryset',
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

        return Response({
            'serializer': serializer_code,
            'viewset': viewset_code,
            'router': router_code,
        }, status=status.HTTP_200_OK)


# ==================== OVERVIEW ====================

class APIDesignerOverviewView(APIView):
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
