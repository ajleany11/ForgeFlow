import re

from rest_framework import serializers

from .models import (
    FieldDefinition,
    ModelDefinition,
    RelationshipDefinition,
    RouteDefinition,
)

FIELD_RESERVED_WORDS = {
    'id', 'pk', 'class', 'def', 'import', 'from', 'return', 'if', 'for',
    'while', 'pass', 'object', 'type', 'lambda', 'none', 'true', 'false',
    'and', 'or', 'not', 'in', 'is', 'del', 'with', 'as', 'try', 'except',
    'finally', 'raise', 'yield', 'global', 'nonlocal', 'assert', 'break',
    'continue', 'else', 'elif', 'print', 'list', 'dict', 'set', 'tuple',
    'created_at', 'updated_at',
}

VALID_FIELD_TYPES = {choice[0] for choice in FieldDefinition.FIELD_TYPE_CHOICES}


class FieldDefinitionSerializer(serializers.ModelSerializer):
    field_type_display = serializers.CharField(source='get_field_type_display', read_only=True)
    model_name = serializers.CharField(source='model.name', read_only=True)

    class Meta:
        model = FieldDefinition
        fields = [
            'id',
            'model',
            'model_name',
            'name',
            'field_type',
            'field_type_display',
            'required',
            'unique',
            'default',
            'help_text',
            'order',
        ]
        read_only_fields = ['id', 'model', 'model_name', 'field_type_display']

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Field name cannot be empty.")
        if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', value):
            raise serializers.ValidationError(
                "Field name must be a valid identifier: letters, digits, and underscores only, "
                "and cannot start with a digit."
            )
        if value.lower() in FIELD_RESERVED_WORDS:
            raise serializers.ValidationError(
                f'"{value}" is a reserved word and cannot be used as a field name.'
            )
        return value

    def validate_field_type(self, value):
        if value not in VALID_FIELD_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not a valid field type. '
                f'Valid choices: {sorted(VALID_FIELD_TYPES)}'
            )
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
    from_model_app_label = serializers.CharField(source='from_model.app_label', read_only=True)
    to_model_name = serializers.CharField(source='to_model.name', read_only=True)
    to_model_app_label = serializers.CharField(source='to_model.app_label', read_only=True)
    relationship_type_display = serializers.CharField(source='get_relationship_type_display', read_only=True)

    class Meta:
        model = RelationshipDefinition
        fields = [
            'id',
            'from_model',
            'from_model_name',
            'from_model_app_label',
            'to_model',
            'to_model_name',
            'to_model_app_label',
            'relationship_type',
            'relationship_type_display',
            'field_name',
            'required',
            'help_text',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class RouteDefinitionSerializer(serializers.ModelSerializer):
    model_name = serializers.CharField(source='model.name', read_only=True)
    model_app_label = serializers.CharField(source='model.app_label', read_only=True)
    project_name = serializers.CharField(source='project.name', read_only=True, default=None)
    method_count = serializers.SerializerMethodField()

    class Meta:
        model = RouteDefinition
        fields = [
            'id',
            'model',
            'model_name',
            'model_app_label',
            'project',
            'project_name',
            'url_pattern',
            'methods',
            'method_count',
            'description',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'project', 'created_at', 'updated_at']

    def get_method_count(self, obj):
        return len(obj.methods) if obj.methods else 0

    def validate_methods(self, value):
        valid = {'GET', 'POST', 'PUT', 'PATCH', 'DELETE'}
        normalized = [m.strip().upper() for m in value if isinstance(m, str) and m.strip()]
        invalid = [m for m in normalized if m not in valid]
        if invalid:
            raise serializers.ValidationError(f"Invalid HTTP methods: {invalid}. Must be one of {sorted(valid)}.")
        return list(dict.fromkeys(normalized))

    def validate_url_pattern(self, value):
        if not value.startswith('/'):
            raise serializers.ValidationError("URL pattern must start with '/'.")
        return value
