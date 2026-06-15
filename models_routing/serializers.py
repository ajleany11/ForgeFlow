from rest_framework import serializers

from .models import (
    FieldDefinition,
    ModelDefinition,
    RelationshipDefinition,
    RouteDefinition,
)


class FieldDefinitionSerializer(serializers.ModelSerializer):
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
        read_only_fields = ['id', 'model']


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
