from django.db import models as db_models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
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

    @action(detail=True, methods=['get', 'post'], url_path='fields')
    def fields(self, request, id=None):
        model = self.get_object()
        if request.method == 'GET':
            serializer = FieldDefinitionSerializer(model.fields.all(), many=True)
            return Response(serializer.data)

        serializer = FieldDefinitionSerializer(
            data=request.data,
            context={
                **self.get_serializer_context(),
                'model': model,
            },
        )
        if serializer.is_valid():
            serializer.save(model=model)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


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

    def get_serializer_context(self):
        context = super().get_serializer_context()
        model_id = self.kwargs.get('model_id')
        if model_id:
            context['model'] = get_object_or_404(
                ModelDefinition.objects.filter(
                    db_models.Q(project__created_by=self.request.user)
                    | db_models.Q(project__members__user=self.request.user)
                ).distinct(),
                id=model_id,
            )
        return context

    def perform_create(self, serializer):
        model = serializer.context.get('model')
        serializer.save(model=model)


class RelationshipDefinitionViewSet(viewsets.ModelViewSet):
    serializer_class = RelationshipDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return RelationshipDefinition.objects.filter(
            db_models.Q(from_model__project__created_by=user) | db_models.Q(from_model__project__members__user=user)
        ).distinct()


class RouteDefinitionViewSet(viewsets.ModelViewSet):
    serializer_class = RouteDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return RouteDefinition.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).distinct()


class ModelsRoutingOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Models & Routing',
            'status': 'ready',
            'description': 'Backend endpoint for live model definitions, relationships, and route metadata.',
        })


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

        # Validate ModelDefinition
        if 'model' in request.data:
            model_data = request.data['model']
            name = model_data.get('name', '').lower()
            app_label = model_data.get('app_label', '')

            if not name:
                errors.append({'field': 'model.name', 'message': 'Model name is required'})
            if not app_label:
                errors.append({'field': 'model.app_label', 'message': 'App label is required'})
            if name in RESERVED_WORDS:
                errors.append({'field': 'model.name', 'message': f'Model name "{name}" is a reserved word'})

            # Check for duplicate model
            if name and app_label:
                exists = ModelDefinition.objects.filter(name__iexact=name, app_label__iexact=app_label).exists()
                if exists:
                    errors.append({'field': 'model', 'message': f'Model "{app_label}.{name}" already exists'})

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

                # Check if models exist
                if from_model_id and not ModelDefinition.objects.filter(id=from_model_id).exists():
                    errors.append({
                        'field': f'relationships[{idx}].from_model',
                        'message': f'Model with ID {from_model_id} does not exist'
                    })
                if to_model_id and not ModelDefinition.objects.filter(id=to_model_id).exists():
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
