"""
api_designer/serializers.py

Serializers for the API Designer app — managing API schemas, endpoints,
and generating DRF boilerplate code from model definitions.

Classes
-------
ApiSchemaSerializer      — a reusable JSON schema object (request or response body).
ApiEndpointSerializer    — a single HTTP endpoint with method, path, and optional
                           schema links; validates method and path format.
FieldPreviewSerializer   — one field entry in a manual DRF preview request.
DRFPreviewSerializer     — the full preview request; resolves fields from a
                           ModelDefinition or RouteDefinition and builds the
                           names used in generated code.
"""

from django.db import models as db_models
from rest_framework import serializers

from models_routing.models import ModelDefinition, RouteDefinition

from .models import ApiEndpoint, ApiSchema, PERMISSION_CHOICES

# Maps FieldDefinition.field_type short codes to DRF serializer field class names.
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

# Field types that accept allow_blank=True in DRF (all produce string output).
CHAR_LIKE_FIELDS = {'CharField', 'EmailField', 'SlugField', 'URLField', 'TextField'}


# ==================== API SCHEMA ====================

class ApiSchemaSerializer(serializers.ModelSerializer):
    """
    Serializes an ApiSchema — a reusable JSON schema definition that can be
    attached to ApiEndpoints as a request or response body contract.

    ApiSchemas are global (not project-scoped) so they can be shared across
    projects and reused on multiple endpoints.

    Computed read-only fields
    -------------------------
    endpoint_count — total number of ApiEndpoints referencing this schema as
                     either a request_schema or a response_schema.

    Writable fields
    ---------------
    name        — must be unique across all schemas.
    description — optional human-readable description.
    schema      — the raw JSON schema object (JSONField, no format enforcement).
    version     — optional version string (e.g. '1.0', 'v2').

    Filters available on GET /api/api-designer/schemas/
      ?name=<str>  — case-insensitive name search.
    """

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
        """Sum of endpoints using this schema as either request or response body."""
        return obj.request_endpoints.count() + obj.response_endpoints.count()


# ==================== API ENDPOINT ====================

class ApiEndpointSerializer(serializers.ModelSerializer):
    """
    Serializes an ApiEndpoint — a single HTTP endpoint definition with a path,
    method, optional schema references, and an optional link to a RouteDefinition.

    Endpoints can be created manually or auto-generated from RouteDefinition
    records via RouteDefinition.sync_api_endpoints() (called on route save)
    or the POST /api/api-designer/endpoints/generate/ bulk action.

    Read-only computed fields
    -------------------------
    request_schema_name  — name of the linked request ApiSchema (if any).
    response_schema_name — name of the linked response ApiSchema (if any).
    route_path           — url_pattern of the linked RouteDefinition (if any).
    project_name         — name of the linked Project (if any).
    method_display       — human-readable HTTP method label.

    Writable fields
    ---------------
    name             — endpoint label; validated non-blank.
    path             — URL path, must start with '/'; whitespace stripped.
    method           — HTTP method string; normalised to uppercase; must be one
                       of GET, POST, PUT, PATCH, DELETE.
    description      — optional text description.
    request_schema   — optional FK to ApiSchema used as the request body.
    response_schema  — optional FK to ApiSchema used as the response body.
    route_definition — optional FK to the RouteDefinition that generated this
                       endpoint.  The view validates that the route belongs to
                       a project the requesting user can access.
    project          — optional FK to Project; access is validated in the view.

    Constraints (model level):
      unique(project, path, method)

    Filters available on GET /api/api-designer/endpoints/
      ?project=<id>          — filter by project ID.
      ?route_definition=<id> — filter by route definition ID.
      ?method=<str>          — filter by HTTP method (case-insensitive).
      ?path=<str>            — case-insensitive path substring search.
      ?unlinked=true         — return only endpoints with no route_definition.
    """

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
            'permission',
            'tags',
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
        """Strip whitespace and reject blank endpoint names."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('name cannot be blank.')
        return value

    def validate_method(self, value):
        """Normalise to uppercase and reject non-standard HTTP methods."""
        valid = {'GET', 'POST', 'PUT', 'PATCH', 'DELETE'}
        normalized = value.strip().upper()
        if normalized not in valid:
            raise serializers.ValidationError(
                f'"{value}" is not a valid HTTP method. Valid choices: {sorted(valid)}'
            )
        return normalized

    def validate_path(self, value):
        """Strip whitespace and require the path to begin with a forward slash."""
        value = value.strip()
        if not value.startswith('/'):
            raise serializers.ValidationError("Path must start with '/'.")
        return value

    def validate_permission(self, value):
        """Allow only the DRF permission classes supported by the MVP."""
        valid = {choice[0] for choice in PERMISSION_CHOICES}
        if value not in valid:
            raise serializers.ValidationError(
                f'"{value}" is not a supported permission. Valid choices: {sorted(valid)}'
            )
        return value

    def validate_tags(self, value):
        """Normalize tags to a trimmed, de-duplicated string array."""
        if value in (None, ''):
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError('Tags must be a list of strings.')

        normalized = []
        seen = set()
        for item in value:
            if not isinstance(item, str):
                raise serializers.ValidationError('Tags must be a list of strings.')
            tag = item.strip()
            key = tag.lower()
            if tag and key not in seen:
                normalized.append(tag)
                seen.add(key)
        return normalized


# ==================== DRF CODE PREVIEW ====================

class FieldPreviewSerializer(serializers.Serializer):
    """
    Validates a single field entry in a manual DRF preview request.

    Used inside DRFPreviewSerializer.fields when the caller provides an
    explicit list of fields rather than pointing to a ModelDefinition.

    Fields
    ------
    name       — field attribute name in the generated serializer class.
    field_type — short code or DRF class name; mapped through FIELD_TYPE_MAPPING
                 so 'char' becomes 'CharField', 'int' becomes 'IntegerField', etc.
                 Unknown values are passed through as-is.
    required   — emitted as required=True/False in the generated code.
    unique     — recorded but not currently emitted (serializer-level uniqueness
                 requires a validator referencing the queryset).
    default    — emitted as default=<value> when non-empty.
    help_text  — emitted as help_text=<value> when non-empty.
    """

    name = serializers.CharField()
    field_type = serializers.CharField(required=False, default='CharField')
    required = serializers.BooleanField(required=False, default=False)
    unique = serializers.BooleanField(required=False, default=False)
    default = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    help_text = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')

    def to_internal_value(self, data):
        """Map field_type short codes to DRF class names after base validation."""
        validated = super().to_internal_value(data)
        raw_type = validated.get('field_type', 'CharField')
        validated['field_type'] = FIELD_TYPE_MAPPING.get(raw_type.lower(), raw_type)
        return validated


class DRFPreviewSerializer(serializers.Serializer):
    """
    Validates a full DRF code preview request and provides helpers that the
    view calls to build the three code blocks (serializer, viewset, router).

    Input sources (at least one required)
    --------------------------------------
    model_definition  — PK of a ModelDefinition; fields are read from the
                        model's FieldDefinition records.
    route_definition  — PK of a RouteDefinition; the linked model's fields
                        are used (model_definition takes precedence if both
                        are provided).
    fields            — explicit list of FieldPreviewSerializer entries;
                        takes precedence over model/route definition fields.

    Optional name overrides
    -----------------------
    serializer_name — defaults to '{ModelName}Serializer' or 'GeneratedSerializer'.
    viewset_name    — defaults to '{ModelName}ViewSet' or 'GeneratedViewSet'.
    router_prefix   — defaults to '{modelname}s' or 'generated'.
    router_basename — defaults to '{modelname}' or 'generated'.

    Generated output (returned by the view)
    ----------------------------------------
    When model_definition or route_definition is provided without explicit fields,
    the view generates a ModelSerializer with a Meta class listing all field names.
    When explicit fields are provided, the view generates a plain Serializer with
    individual field declarations.
    """

    route_definition = serializers.PrimaryKeyRelatedField(
        queryset=RouteDefinition.objects.none(),  # scoped to user in __init__
        required=False,
        allow_null=True,
    )
    model_definition = serializers.PrimaryKeyRelatedField(
        queryset=ModelDefinition.objects.none(),  # scoped to user in __init__
        required=False,
        allow_null=True,
    )
    fields = FieldPreviewSerializer(many=True, required=False)
    # When omitted, names are auto-derived from the resolved model.
    serializer_name = serializers.CharField(required=False, allow_null=True, default=None)
    viewset_name = serializers.CharField(required=False, allow_null=True, default=None)
    router_prefix = serializers.CharField(required=False, allow_null=True, default=None)
    router_basename = serializers.CharField(required=False, allow_null=True, default=None)

    def __init__(self, *args, **kwargs):
        """
        Scope model_definition and route_definition querysets to the requesting
        user's accessible projects to prevent IDOR via unrestricted PKRelatedField.
        """
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            user_q = (
                db_models.Q(project__created_by=user) |
                db_models.Q(project__members__user=user)
            )
            self.fields['model_definition'].queryset = (
                ModelDefinition.objects.filter(user_q).distinct()
            )
            self.fields['route_definition'].queryset = (
                RouteDefinition.objects.filter(user_q).distinct()
            )

    def validate(self, attrs):
        """Require at least one source of field information."""
        if not attrs.get('route_definition') and not attrs.get('model_definition') and not attrs.get('fields'):
            raise serializers.ValidationError(
                'At least one of route_definition, model_definition, or fields must be provided.'
            )
        return attrs

    def _resolved_model(self):
        """
        Return the ModelDefinition to use for name derivation and field lookup.

        Priority: model_definition > route_definition.model > None.
        """
        model_definition = self.validated_data.get('model_definition')
        if model_definition:
            return model_definition
        route_definition = self.validated_data.get('route_definition')
        if route_definition:
            return route_definition.model
        return None

    def get_field_definitions(self):
        """
        Return the list of field dicts used to generate serializer field lines.

        If explicit 'fields' were provided they are returned as-is (already
        validated by FieldPreviewSerializer).  Otherwise fields are loaded
        from the resolved model's FieldDefinition records.
        """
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
        """Return the serializer class name; auto-derives from model if not supplied."""
        name = self.validated_data.get('serializer_name')
        if name:
            return name
        model = self._resolved_model()
        return f'{model.name}Serializer' if model else 'GeneratedSerializer'

    def build_viewset_name(self):
        """Return the ViewSet class name; auto-derives from model if not supplied."""
        name = self.validated_data.get('viewset_name')
        if name:
            return name
        model = self._resolved_model()
        return f'{model.name}ViewSet' if model else 'GeneratedViewSet'

    def build_router_prefix(self):
        """
        Return the router URL prefix (without leading/trailing slashes).
        Auto-derives as lowercase model name + 's' (e.g. 'users').
        """
        prefix = self.validated_data.get('router_prefix')
        if prefix:
            return prefix.strip('/')
        model = self._resolved_model()
        return (model.name.lower() + 's') if model else 'generated'

    def build_router_basename(self):
        """Return the router basename; auto-derives as lowercase model name."""
        basename = self.validated_data.get('router_basename')
        if basename:
            return basename
        model = self._resolved_model()
        return model.name.lower() if model else 'generated'

    def get_field_lines(self):
        """
        Build the list of Python source lines for each serializer field.

        Each line is indented with 4 spaces and looks like:
          field_name = serializers.CharField(required=False, allow_blank=True)

        Char-like field types automatically get allow_blank=True added.
        Returns an empty list when there are no field definitions (the view
        substitutes ['    pass'] to keep the class body valid Python).
        """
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
