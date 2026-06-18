"""
models_routing/serializers.py

Serializers for the Models & Routing app — the schema layer that lets users
define Django-style models, fields, relationships, and HTTP routes without
writing code.

Classes
-------
FieldDefinitionSerializer    — a single field on a model (name, type, constraints).
ModelDefinitionSerializer    — a full model with its fields nested inline.
RelationshipDefinitionSerializer — a FK/OneToOne/ManyToMany link between two models.
RouteDefinitionSerializer    — an HTTP route pattern and method list for a model;
                               saving this record also auto-creates/syncs ApiEndpoint
                               records via RouteDefinition.sync_api_endpoints().
"""

import re

from rest_framework import serializers

from .models import (
    FieldDefinition,
    ModelDefinition,
    RelationshipDefinition,
    RouteDefinition,
)

# Python identifiers that map to Django auto-fields or Python builtins and
# must not be used as user-defined field names.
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
    """
    Serializes a single FieldDefinition — one column on a model.

    Read-only computed fields
    -------------------------
    field_type_display — human-readable field type label (e.g. 'CharField').
    model_name         — name of the owning ModelDefinition.

    Writable fields
    ---------------
    name       — Python identifier; validated against FIELD_RESERVED_WORDS and
                 the regex ^[a-zA-Z_][a-zA-Z0-9_]*$.
    field_type — must be one of the short codes in FieldDefinition.FIELD_TYPE_CHOICES
                 (char, text, int, float, bool, date, datetime, json, email, slug, url).
    required   — maps to blank=False / null=False in the generated model.
    unique     — maps to unique=True in the generated model.
    default    — stored as text; interpreted at code-generation time.
    help_text  — surface as help_text= in the generated model field.
    order      — integer used to sort fields in the ERD and code preview.

    Note: 'model' is read-only because the owning model is injected by the view
    via serializer.save(model=model) on the nested endpoint.
    """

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
        """
        Enforce Python identifier rules and reject reserved words.

        Rules:
        - Must not be blank after stripping whitespace.
        - Must match ^[a-zA-Z_][a-zA-Z0-9_]*$ (valid Python identifier).
        - Must not be in FIELD_RESERVED_WORDS (Django auto-fields, builtins,
          Python keywords).
        """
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
        """Reject unknown field type codes."""
        if value not in VALID_FIELD_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not a valid field type. '
                f'Valid choices: {sorted(VALID_FIELD_TYPES)}'
            )
        return value

    def validate(self, attrs):
        """
        Reject a field name that already exists on the same model.

        'model' is read-only here (injected by the view via serializer.save(model=...)),
        so it is not present in attrs. The view passes it through context['model']
        instead; updates fall back to the existing instance's model.
        """
        model = self.context.get('model') or (self.instance.model if self.instance else None)
        name = attrs.get('name', self.instance.name if self.instance else None)
        if model and name:
            conflict_qs = FieldDefinition.objects.filter(model=model, name__iexact=name)
            if self.instance:
                conflict_qs = conflict_qs.exclude(id=self.instance.id)
            if conflict_qs.exists():
                raise serializers.ValidationError(
                    {'name': f'A field named "{name}" already exists on this model.'}
                )
        return attrs


class ModelDefinitionSerializer(serializers.ModelSerializer):
    """
    Serializes a ModelDefinition — a named model belonging to a project.

    The 'fields' array is nested read-only so that a GET request returns
    all fields inline.  To create or modify fields use the nested endpoints:
      POST   /api/models-routing/models/{id}/fields/
      PUT    /api/models-routing/models/{id}/fields/{field_id}/
      PATCH  /api/models-routing/models/{id}/fields/{field_id}/
      DELETE /api/models-routing/models/{id}/fields/{field_id}/

    Constraints (enforced at model level):
      unique_together = ('name', 'project')
    """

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

    def validate_name(self, value):
        """
        Enforce Python identifier rules and reject reserved words.

        'name' becomes a generated Django model class name, so it must follow
        the same identifier rules as FieldDefinitionSerializer.validate_name.
        """
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Model name cannot be empty.")
        if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', value):
            raise serializers.ValidationError(
                "Model name must be a valid identifier: letters, digits, and underscores only, "
                "and cannot start with a digit."
            )
        if value.lower() in FIELD_RESERVED_WORDS:
            raise serializers.ValidationError(
                f'"{value}" is a reserved word and cannot be used as a model name.'
            )
        return value

    def validate_app_label(self, value):
        """Require app_label to be a valid identifier (used as the Django app label)."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError("App label cannot be empty.")
        if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', value):
            raise serializers.ValidationError(
                "App label must be a valid identifier: letters, digits, and underscores only, "
                "and cannot start with a digit."
            )
        return value

    def validate(self, attrs):
        """
        Catch case-insensitive duplicate (name, project) pairs.

        The DB unique_together=('name', 'project') constraint (and DRF's
        auto-generated UniqueTogetherValidator) only catch exact-string
        duplicates. Two models named "Order" and "order" in the same project
        would both pass that check but collide as generated Python class
        names/files on case-insensitive filesystems (e.g. Windows, macOS).
        """
        name = attrs.get('name', self.instance.name if self.instance else None)
        project = attrs.get('project', self.instance.project if self.instance else None)
        if name and project:
            conflict_qs = ModelDefinition.objects.filter(project=project, name__iexact=name)
            if self.instance:
                conflict_qs = conflict_qs.exclude(id=self.instance.id)
            if conflict_qs.exists():
                raise serializers.ValidationError(
                    {'name': f'A model named "{name}" already exists in this project.'}
                )
        return attrs


class RelationshipDefinitionSerializer(serializers.ModelSerializer):
    """
    Serializes a RelationshipDefinition — a typed link between two models.

    Relationship types
    ------------------
    fk  — ForeignKey (many-to-one); drawn as a solid line in the ERD.
    oto — OneToOneField; drawn as a solid line in the ERD.
    mtm — ManyToManyField; drawn as an animated dashed line in the ERD.

    Read-only computed fields
    -------------------------
    from_model_name      — name of the source model.
    from_model_app_label — app_label of the source model.
    to_model_name        — name of the target model.
    to_model_app_label   — app_label of the target model.
    relationship_type_display — human-readable label (e.g. 'ForeignKey').

    Access control note
    -------------------
    Both from_model and to_model must belong to projects the requesting user
    can access.  This is validated in RelationshipDefinitionViewSet before
    saving.

    Constraints (enforced at model level):
      unique_together = ('from_model', 'to_model', 'relationship_type')
    """

    from_model_name = serializers.CharField(source='from_model.name', read_only=True)
    from_model_app_label = serializers.CharField(source='from_model.app_label', read_only=True)
    to_model_name = serializers.CharField(source='to_model.name', read_only=True)
    to_model_app_label = serializers.CharField(source='to_model.app_label', read_only=True)
    relationship_type_display = serializers.CharField(
        source='get_relationship_type_display', read_only=True
    )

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

    def validate_field_name(self, value):
        """
        Enforce identifier rules on field_name, same as FieldDefinitionSerializer.

        field_name becomes the attribute name of the generated FK/O2O/M2M field
        on from_model, so it must be a valid, non-reserved Python identifier.
        Blank is allowed — codegen falls back to a name derived from to_model.
        """
        value = value.strip()
        if not value:
            return value
        if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*$', value):
            raise serializers.ValidationError(
                "field_name must be a valid identifier: letters, digits, and underscores only, "
                "and cannot start with a digit."
            )
        if value.lower() in FIELD_RESERVED_WORDS:
            raise serializers.ValidationError(
                f'"{value}" is a reserved word and cannot be used as field_name.'
            )
        return value

    def validate(self, attrs):
        """
        Reject a field_name that collides with an existing field or another
        relationship's field_name on the same from_model — both would become
        attributes on the same generated model class.
        """
        from_model = attrs.get('from_model', self.instance.from_model if self.instance else None)
        field_name = attrs.get('field_name', self.instance.field_name if self.instance else '')

        if from_model and field_name:
            if FieldDefinition.objects.filter(model=from_model, name__iexact=field_name).exists():
                raise serializers.ValidationError(
                    {'field_name': f'"{field_name}" conflicts with an existing field on this model.'}
                )
            conflict_qs = RelationshipDefinition.objects.filter(
                from_model=from_model, field_name__iexact=field_name
            )
            if self.instance:
                conflict_qs = conflict_qs.exclude(id=self.instance.id)
            if conflict_qs.exists():
                raise serializers.ValidationError(
                    {'field_name': f'"{field_name}" is already used by another relationship on this model.'}
                )
        return attrs


class RouteDefinitionSerializer(serializers.ModelSerializer):
    """
    Serializes a RouteDefinition — an HTTP route pattern attached to a model.

    Saving a RouteDefinition automatically syncs ApiEndpoint records via
    RouteDefinition.sync_api_endpoints() (called in the model's save() hook).
    Each method in the 'methods' list gets its own ApiEndpoint row with the
    same url_pattern as path.  Removing a method or deleting the route also
    removes the corresponding ApiEndpoint records.

    Read-only computed fields
    -------------------------
    model_name      — name of the owning model.
    model_app_label — app_label of the owning model.
    project_name    — name of the project (null if the model has no project).
    method_count    — number of HTTP methods currently configured.

    Writable fields
    ---------------
    model       — FK to ModelDefinition (required).
    url_pattern — must start with '/'.  unique_together with model.
    methods     — JSON array of HTTP method strings.  Validated and normalised
                  to uppercase; duplicates are silently deduplicated.

    Note: 'project' is read-only here; it is derived from the model's project
    and injected by the view via serializer.save(project=project).
    """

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
        """Return the number of HTTP methods currently set on this route."""
        return len(obj.methods) if obj.methods else 0

    def validate_methods(self, value):
        """
        Normalise HTTP method strings and reject unknown values.

        Steps:
        1. Strip whitespace and uppercase each string.
        2. Reject any method not in {GET, POST, PUT, PATCH, DELETE}.
        3. Deduplicate using dict.fromkeys to preserve insertion order.
        """
        valid = {'GET', 'POST', 'PUT', 'PATCH', 'DELETE'}
        normalized = [m.strip().upper() for m in value if isinstance(m, str) and m.strip()]
        invalid = [m for m in normalized if m not in valid]
        if invalid:
            raise serializers.ValidationError(
                f"Invalid HTTP methods: {invalid}. Must be one of {sorted(valid)}."
            )
        return list(dict.fromkeys(normalized))

    def validate_url_pattern(self, value):
        """Require the URL pattern to start with a forward slash."""
        if not value.startswith('/'):
            raise serializers.ValidationError("URL pattern must start with '/'.")
        return value

    def validate(self, attrs):
        """
        Reject a (url_pattern, method) combination already owned by another
        route's synced ApiEndpoint.

        ApiEndpoint has unique_together on (path, method) globally, across all
        models. Without this check, two RouteDefinitions on different models
        could declare the same url_pattern+method (model-scoped unique_together
        only blocks duplicates on the *same* model) and the second one's
        sync_api_endpoints() call would silently fail to create its
        ApiEndpoint row — a route that looks saved but never actually exposed
        a working endpoint.
        """
        from api_designer.models import ApiEndpoint

        url_pattern = attrs.get('url_pattern', self.instance.url_pattern if self.instance else None)
        methods = attrs.get('methods', self.instance.methods if self.instance else None) or []

        if url_pattern and methods:
            conflict_qs = ApiEndpoint.objects.filter(path=url_pattern, method__in=methods)
            if self.instance:
                conflict_qs = conflict_qs.exclude(route_definition=self.instance)
            conflicting = conflict_qs.select_related('route_definition__model').first()
            if conflicting:
                owner = (
                    conflicting.route_definition.model.name
                    if conflicting.route_definition and conflicting.route_definition.model
                    else 'another route'
                )
                raise serializers.ValidationError({
                    'url_pattern': (
                        f'"{conflicting.method} {url_pattern}" is already used by '
                        f'"{owner}".'
                    )
                })
        return attrs
