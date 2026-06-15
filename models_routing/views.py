from django.db import models as db_models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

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


RESERVED_WORDS = {
    'id',
    'name',
    'created_at',
    'updated_at',
    'class',
    'def',
    'import',
    'from',
    'return',
    'if',
    'for',
    'while',
    'pass',
    'object',
}


class ModelDefinitionViewSet(viewsets.ModelViewSet):
    serializer_class = ModelDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = 'id'

    def get_queryset(self):
        user = self.request.user
        return ModelDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).distinct()

    def perform_create(self, serializer):
        project = serializer.validated_data.get('project')
        if project:
            user = self.request.user
            has_access = (
                project.created_by == user or
                project.members.filter(user=user).exists()
            )
            if not has_access:
                raise PermissionDenied('You do not have access to this project.')
        serializer.save()

    @action(detail=True, methods=['get'], url_path='fields')
    def list_fields(self, request, id=None):
        model = self.get_object()
        serializer = FieldDefinitionSerializer(model.fields.all(), many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='fields')
    def create_field(self, request, id=None):
        model = self.get_object()
        serializer = FieldDefinitionSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(model=model)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'], url_path='fields/(?P<field_id>[^/.]+)')
    def get_field(self, request, id=None, field_id=None):
        model = self.get_object()
        field = get_object_or_404(FieldDefinition, model=model, id=field_id)
        return Response(FieldDefinitionSerializer(field).data)

    @action(detail=True, methods=['put'], url_path='fields/(?P<field_id>[^/.]+)')
    def update_field(self, request, id=None, field_id=None):
        model = self.get_object()
        field = get_object_or_404(FieldDefinition, model=model, id=field_id)
        serializer = FieldDefinitionSerializer(field, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['patch'], url_path='fields/(?P<field_id>[^/.]+)')
    def partial_update_field(self, request, id=None, field_id=None):
        model = self.get_object()
        field = get_object_or_404(FieldDefinition, model=model, id=field_id)
        serializer = FieldDefinitionSerializer(field, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['delete'], url_path='fields/(?P<field_id>[^/.]+)')
    def delete_field(self, request, id=None, field_id=None):
        model = self.get_object()
        field = get_object_or_404(FieldDefinition, model=model, id=field_id)
        field.delete()
        return Response({'message': 'Field deleted successfully'}, status=status.HTTP_204_NO_CONTENT)

    # ==================== RELATIONSHIP ENDPOINTS ====================

    @action(detail=True, methods=['get'], url_path='relationships')
    def list_relationships(self, request, id=None):
        model = self.get_object()
        serializer = RelationshipDefinitionSerializer(
            model.outgoing_relationships.select_related('to_model').all(), many=True
        )
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='relationships')
    def create_relationship(self, request, id=None):
        model = self.get_object()
        data = request.data.copy()
        data['from_model'] = model.id
        serializer = RelationshipDefinitionSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'], url_path='relationships/(?P<rel_id>[^/.]+)')
    def get_relationship(self, request, id=None, rel_id=None):
        model = self.get_object()
        rel = get_object_or_404(RelationshipDefinition, from_model=model, id=rel_id)
        return Response(RelationshipDefinitionSerializer(rel).data)

    @action(detail=True, methods=['put'], url_path='relationships/(?P<rel_id>[^/.]+)')
    def update_relationship(self, request, id=None, rel_id=None):
        model = self.get_object()
        rel = get_object_or_404(RelationshipDefinition, from_model=model, id=rel_id)
        data = request.data.copy()
        data['from_model'] = model.id
        serializer = RelationshipDefinitionSerializer(rel, data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['patch'], url_path='relationships/(?P<rel_id>[^/.]+)')
    def partial_update_relationship(self, request, id=None, rel_id=None):
        model = self.get_object()
        rel = get_object_or_404(RelationshipDefinition, from_model=model, id=rel_id)
        serializer = RelationshipDefinitionSerializer(rel, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['delete'], url_path='relationships/(?P<rel_id>[^/.]+)')
    def delete_relationship(self, request, id=None, rel_id=None):
        model = self.get_object()
        rel = get_object_or_404(RelationshipDefinition, from_model=model, id=rel_id)
        rel.delete()
        return Response({'message': 'Relationship deleted successfully'}, status=status.HTTP_204_NO_CONTENT)


class FieldDefinitionViewSet(viewsets.ModelViewSet):
    serializer_class = FieldDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        model_id = self.kwargs.get('model_id')
        base = FieldDefinition.objects.filter(
            db_models.Q(model__project__created_by=user) | db_models.Q(model__project__members__user=user)
        ).distinct()
        if model_id:
            return base.filter(model_id=model_id)
        return base

    def perform_create(self, serializer):
        model_id = self.kwargs.get('model_id')
        if model_id:
            user = self.request.user
            model = get_object_or_404(
                ModelDefinition.objects.filter(
                    db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
                ),
                id=model_id,
            )
            serializer.save(model=model)
        else:
            serializer.save()


class RelationshipDefinitionViewSet(viewsets.ModelViewSet):
    serializer_class = RelationshipDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def _user_model_ids(self):
        user = self.request.user
        return set(
            ModelDefinition.objects.filter(
                db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
            ).values_list('id', flat=True)
        )

    def get_queryset(self):
        user = self.request.user
        qs = RelationshipDefinition.objects.filter(
            db_models.Q(from_model__project__created_by=user) |
            db_models.Q(from_model__project__members__user=user)
        ).select_related('from_model', 'to_model').distinct()

        from_model_id = self.request.query_params.get('from_model')
        to_model_id = self.request.query_params.get('to_model')
        rel_type = self.request.query_params.get('relationship_type')

        if from_model_id:
            qs = qs.filter(from_model_id=from_model_id)
        if to_model_id:
            qs = qs.filter(to_model_id=to_model_id)
        if rel_type:
            qs = qs.filter(relationship_type=rel_type)

        return qs

    def _validate_model_access(self, from_model, to_model):
        allowed = self._user_model_ids()
        if from_model and from_model.id not in allowed:
            raise PermissionDenied('You do not have access to the from_model.')
        if to_model and to_model.id not in allowed:
            raise PermissionDenied('You do not have access to the to_model.')

    def perform_create(self, serializer):
        self._validate_model_access(
            serializer.validated_data.get('from_model'),
            serializer.validated_data.get('to_model'),
        )
        serializer.save()

    def perform_update(self, serializer):
        self._validate_model_access(
            serializer.validated_data.get('from_model'),
            serializer.validated_data.get('to_model'),
        )
        serializer.save()


class RouteDefinitionViewSet(viewsets.ModelViewSet):
    serializer_class = RouteDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return RouteDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).distinct()

    def perform_create(self, serializer):
        model = serializer.validated_data.get('model')
        if model and model.project:
            user = self.request.user
            project = model.project
            has_access = (
                project.created_by == user or
                project.members.filter(user=user).exists()
            )
            if not has_access:
                raise PermissionDenied('You do not have access to this model\'s project.')
            serializer.save(project=project)
        else:
            serializer.save()


class ModelsRoutingOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Models & Routing',
            'status': 'ready',
            'description': 'Backend endpoint for live model definitions, relationships, and route metadata.',
        })


class ValidationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        errors = []
        user = request.user
        user_models = ModelDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        )

        # Validate ModelDefinition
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

        # Validate FieldDefinition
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

        # Validate RelationshipDefinition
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

        # Validate RouteDefinition
        if 'routes' in request.data and isinstance(request.data['routes'], list):
            for idx, route in enumerate(request.data['routes']):
                url_pattern = route.get('url_pattern', '')
                methods = route.get('methods', [])

                if not url_pattern:
                    errors.append({
                        'field': f'routes[{idx}].url_pattern',
                        'message': 'URL pattern is required'
                    })
                if not methods:
                    errors.append({
                        'field': f'routes[{idx}].methods',
                        'message': 'At least one HTTP method is required'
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
