from rest_framework import serializers
import re

from .models import (
    FieldDefinition,
    ModelDefinition,
    RelationshipDefinition,
    RouteDefinition,
)

RESERVED_FIELD_NAMES = {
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


class FieldDefinitionSerializer(serializers.ModelSerializer):
    model = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = FieldDefinition
        fields = [
            'id',
            'model',
            'name',
            'field_type',
            'required',
            'unique',
            'default',
            'help_text',
            'order',
        ]

    def validate_name(self, value):
        normalized_name = value.strip()
        if not normalized_name:
            raise serializers.ValidationError('Field name is required.')
        if not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', normalized_name):
            raise serializers.ValidationError(
                'Field name must start with a letter or underscore and contain only letters, numbers, and underscores.'
            )
        if normalized_name.lower() in RESERVED_FIELD_NAMES:
            raise serializers.ValidationError(f'Field name "{normalized_name}" is reserved.')

        model = self.context.get('model') or getattr(self.instance, 'model', None)
        if model:
            duplicate_fields = FieldDefinition.objects.filter(
                model=model,
                name__iexact=normalized_name,
            )
            if self.instance:
                duplicate_fields = duplicate_fields.exclude(pk=self.instance.pk)
            if duplicate_fields.exists():
                raise serializers.ValidationError('A field with this name already exists on the model.')

        return normalized_name

    def validate_order(self, value):
        if value < 0:
            raise serializers.ValidationError('Order must be zero or greater.')
        return value


class ModelDefinitionSerializer(serializers.ModelSerializer):
    fields = FieldDefinitionSerializer(many=True, read_only=True)

    class Meta:
        model = ModelDefinition
        fields = [
            'id',
            'name',
            'app_label',
            'description',
            'project',
            'fields',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class RelationshipDefinitionSerializer(serializers.ModelSerializer):
    from_model_name = serializers.CharField(source='from_model.name', read_only=True)
    to_model_name = serializers.CharField(source='to_model.name', read_only=True)

    class Meta:
        model = RelationshipDefinition
        fields = [
            'id',
            'from_model',
            'from_model_name',
            'to_model',
            'to_model_name',
            'relationship_type',
            'field_name',
            'required',
            'help_text',
        ]


class RouteDefinitionSerializer(serializers.ModelSerializer):
    model_name = serializers.CharField(source='model.name', read_only=True)

    class Meta:
        model = RouteDefinition
        fields = [
            'id',
            'model',
            'model_name',
            'url_pattern',
            'methods',
            'description',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']
