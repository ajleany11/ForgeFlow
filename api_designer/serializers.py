from rest_framework import serializers

from models_routing.models import ModelDefinition, RouteDefinition

from .models import ApiEndpoint, ApiSchema

FIELD_TYPE_MAPPING = {
    'char': 'CharField',
    'text': 'CharField',
    'int': 'IntegerField',
    'float': 'FloatField',
    'bool': 'BooleanField',
    'date': 'DateField',
    'datetime': 'DateTimeField',
    'json': 'JSONField',
    'email': 'EmailField',
    'slug': 'SlugField',
    'url': 'URLField',
}

CHAR_LIKE_FIELDS = {'CharField', 'EmailField', 'SlugField', 'URLField', 'TextField'}


# ==================== API SCHEMA ====================

class ApiSchemaSerializer(serializers.ModelSerializer):
    endpoint_count = serializers.SerializerMethodField()

    class Meta:
        model = ApiSchema
        fields = [
            'id',
            'name',
            'description',
            'schema',
            'version',
            'endpoint_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'endpoint_count', 'created_at', 'updated_at']

    def get_endpoint_count(self, obj):
        return obj.request_endpoints.count() + obj.response_endpoints.count()


# ==================== API ENDPOINT ====================

class ApiEndpointSerializer(serializers.ModelSerializer):
    request_schema_name = serializers.CharField(source='request_schema.name', read_only=True)
    response_schema_name = serializers.CharField(source='response_schema.name', read_only=True)
    route_path = serializers.CharField(source='route_definition.url_pattern', read_only=True)
    project_name = serializers.CharField(source='project.name', read_only=True)
    method_display = serializers.CharField(source='get_method_display', read_only=True)

    class Meta:
        model = ApiEndpoint
        fields = [
            'id',
            'name',
            'path',
            'method',
            'method_display',
            'description',
            'request_schema',
            'request_schema_name',
            'response_schema',
            'response_schema_name',
            'route_definition',
            'route_path',
            'project',
            'project_name',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'request_schema_name',
            'response_schema_name',
            'route_path',
            'project_name',
            'method_display',
            'created_at',
            'updated_at',
        ]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('name cannot be blank.')
        return value

    def validate_method(self, value):
        valid = {'GET', 'POST', 'PUT', 'PATCH', 'DELETE'}
        normalized = value.strip().upper()
        if normalized not in valid:
            raise serializers.ValidationError(
                f'"{value}" is not a valid HTTP method. Valid choices: {sorted(valid)}'
            )
        return normalized

    def validate_path(self, value):
        value = value.strip()
        if not value.startswith('/'):
            raise serializers.ValidationError("Path must start with '/'.")
        return value


# ==================== DRF CODE PREVIEW ====================

class FieldPreviewSerializer(serializers.Serializer):
    name = serializers.CharField()
    field_type = serializers.CharField(required=False, default='CharField')
    required = serializers.BooleanField(required=False, default=False)
    unique = serializers.BooleanField(required=False, default=False)
    default = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    help_text = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')

    def to_internal_value(self, data):
        validated = super().to_internal_value(data)
        raw_type = validated.get('field_type', 'CharField')
        validated['field_type'] = FIELD_TYPE_MAPPING.get(raw_type.lower(), raw_type)
        return validated


class DRFPreviewSerializer(serializers.Serializer):
    route_definition = serializers.PrimaryKeyRelatedField(
        queryset=RouteDefinition.objects.all(),
        required=False,
        allow_null=True,
    )
    model_definition = serializers.PrimaryKeyRelatedField(
        queryset=ModelDefinition.objects.all(),
        required=False,
        allow_null=True,
    )
    fields = FieldPreviewSerializer(many=True, required=False)
    # When omitted, names are auto-derived from the model/route definition
    serializer_name = serializers.CharField(required=False, allow_null=True, default=None)
    viewset_name = serializers.CharField(required=False, allow_null=True, default=None)
    router_prefix = serializers.CharField(required=False, allow_null=True, default=None)
    router_basename = serializers.CharField(required=False, allow_null=True, default=None)

    def validate(self, attrs):
        if not attrs.get('route_definition') and not attrs.get('model_definition') and not attrs.get('fields'):
            raise serializers.ValidationError(
                'At least one of route_definition, model_definition, or fields must be provided.'
            )
        return attrs

    def _resolved_model(self):
        model_definition = self.validated_data.get('model_definition')
        if model_definition:
            return model_definition
        route_definition = self.validated_data.get('route_definition')
        if route_definition:
            return route_definition.model
        return None

    def get_field_definitions(self):
        if self.validated_data.get('fields'):
            return self.validated_data['fields']
        model = self._resolved_model()
        if model:
            return [
                {
                    'name': f.name,
                    'field_type': FIELD_TYPE_MAPPING.get(f.field_type, 'CharField'),
                    'required': f.required,
                    'unique': f.unique,
                    'default': f.default or '',
                    'help_text': f.help_text or '',
                }
                for f in model.fields.all()
            ]
        return []

    def build_serializer_name(self):
        name = self.validated_data.get('serializer_name')
        if name:
            return name
        model = self._resolved_model()
        return f'{model.name}Serializer' if model else 'GeneratedSerializer'

    def build_viewset_name(self):
        name = self.validated_data.get('viewset_name')
        if name:
            return name
        model = self._resolved_model()
        return f'{model.name}ViewSet' if model else 'GeneratedViewSet'

    def build_router_prefix(self):
        prefix = self.validated_data.get('router_prefix')
        if prefix:
            return prefix.strip('/')
        model = self._resolved_model()
        return (model.name.lower() + 's') if model else 'generated'

    def build_router_basename(self):
        basename = self.validated_data.get('router_basename')
        if basename:
            return basename
        model = self._resolved_model()
        return model.name.lower() if model else 'generated'

    def get_field_lines(self):
        fields = self.get_field_definitions()
        lines = []
        for field in fields:
            args = [f'required={field["required"]}']
            if field.get('default', '') != '':
                args.append(f'default={repr(field["default"])}')
            if field.get('help_text'):
                args.append(f'help_text={repr(field["help_text"])}')
            if field['field_type'] in CHAR_LIKE_FIELDS:
                args.append('allow_blank=True')
            lines.append(
                f"    {field['name']} = serializers.{field['field_type']}({', '.join(args)})"
            )
        return lines
