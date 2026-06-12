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
            'project',
            'model',
            'name',
            'field_type',
            'required',
            'unique',
            'default',
            'help_text',
            'order',
        ]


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
