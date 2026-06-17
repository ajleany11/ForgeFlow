"""
ui_builder/serializers.py

Serializers for the UI Builder app — managing pages, components, and
component-data bindings.

Classes
-------
ComponentBindingSerializer     — a data binding on a single component (source,
                                 property name, type, settings).  The 'component'
                                 FK is immutable after creation.
PageComponentSerializer        — a component placed on a page, with nested
                                 bindings read-only for GET responses.
PageComponentSummarySerializer — lightweight list serializer that omits bindings
                                 and replaces them with a count.
PageSerializer                 — a full page with nested component list.
PageListSerializer             — lightweight list serializer that omits components.
"""

from django.db.models import Q
from rest_framework import serializers

from .models import ComponentBinding, Page, PageComponent

# Sets of valid choice values extracted at import time so validators have O(1) lookup.
VALID_COMPONENT_TYPES = {c[0] for c in PageComponent.COMPONENT_TYPE_CHOICES}
VALID_BINDING_TYPES = {b[0] for b in ComponentBinding.BINDING_TYPE_CHOICES}
VALID_STATUSES = {s[0] for s in Page.STATUS_CHOICES}


# ==================== COMPONENT BINDING ====================

class ComponentBindingSerializer(serializers.ModelSerializer):
    """
    Serializes a ComponentBinding — a data binding that connects a component
    to a data source (e.g. an API field, a state variable, or a static value).

    Computed read-only fields
    -------------------------
    binding_type_display — human-readable label for the binding_type choice.
    component_type       — component_type of the owning PageComponent.
    component_label      — label of the owning PageComponent.
    page_id              — PK of the page the component belongs to.
    page_name            — name of the page the component belongs to.

    Writable fields
    ---------------
    component      — PK of the owning PageComponent.  Writable on create so
                     a flat POST to /bindings/ works.  After creation the field
                     is immutable — the update() override silently ignores any
                     'component' value in the request body.
    binding_type   — must be one of VALID_BINDING_TYPES.
    source         — the data source expression; stripped, must be non-blank.
    property_name  — the component property to bind to; stripped, must be non-blank.
    settings       — optional JSON dict for binding-type-specific settings.

    Endpoint pattern
    ----------------
    Bindings can be created at:
      POST /api/ui-builder/components/{id}/bindings/   (nested; component injected)
      POST /api/ui-builder/bindings/                   (flat; component sent in body)
    """

    binding_type_display = serializers.CharField(source='get_binding_type_display', read_only=True)
    component_type = serializers.CharField(source='component.component_type', read_only=True)
    component_label = serializers.CharField(source='component.label', read_only=True)
    page_id = serializers.IntegerField(source='component.page_id', read_only=True)
    page_name = serializers.CharField(source='component.page.name', read_only=True)
    # Writable so flat POST /bindings/ works; nested POST injects component id into data.
    component = serializers.PrimaryKeyRelatedField(
        queryset=PageComponent.objects.none()  # scoped to user in __init__
    )

    class Meta:
        model = ComponentBinding
        fields = [
            'id',
            'component',
            'component_type',
            'component_label',
            'page_id',
            'page_name',
            'binding_type',
            'binding_type_display',
            'source',
            'property_name',
            'settings',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'component_type',
            'component_label',
            'page_id',
            'page_name',
            'binding_type_display',
            'created_at',
            'updated_at',
        ]

    def __init__(self, *args, **kwargs):
        """Scope 'component' queryset to the requesting user's accessible page components."""
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            user_q = (
                Q(page__project__created_by=user) |
                Q(page__project__members__user=user)
            )
            self.fields['component'].queryset = (
                PageComponent.objects.filter(user_q).distinct()
            )

    def validate_binding_type(self, value):
        """Reject binding_type values that are not in the model's BINDING_TYPE_CHOICES."""
        if value not in VALID_BINDING_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_BINDING_TYPES)}'
            )
        return value

    def validate_source(self, value):
        """Strip whitespace and reject blank source expressions."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('source cannot be blank.')
        return value

    def validate_property_name(self, value):
        """Strip whitespace and reject blank property names."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('property_name cannot be blank.')
        return value

    def update(self, instance, validated_data):
        """
        Make the 'component' FK immutable after creation.

        Any 'component' key in the PATCH/PUT body is silently dropped before
        delegating to the parent update — changing which component a binding
        belongs to would be semantically equivalent to deleting and re-creating it.
        """
        validated_data.pop('component', None)
        return super().update(instance, validated_data)


# ==================== PAGE COMPONENT ====================

class PageComponentSerializer(serializers.ModelSerializer):
    """
    Full serializer for a PageComponent — a UI element placed on a page.

    Computed read-only fields
    -------------------------
    component_type_display — human-readable label for component_type.
    children_count         — number of direct child components.
    bindings               — inline list of all ComponentBindings for this
                             component (read-only; use nested /bindings/ endpoints
                             to create or modify them).

    Writable fields
    ---------------
    page           — FK to Page; writable so flat POST /components/ works.
                     Nested POST (POST /pages/{id}/components/) injects page
                     via serializer.save(page=page).
    component_id   — unique string identifier for the component; stripped, non-blank.
    component_type — must be one of VALID_COMPONENT_TYPES.
    label          — display name shown in the builder UI.
    config         — arbitrary JSON config dict (dimensions, text, styles, etc.).
    order          — integer used to sort sibling components on the same page.
    parent         — optional FK to another PageComponent for tree nesting.

    Used on
    -------
    GET/PUT/PATCH /api/ui-builder/components/{id}/
    GET/POST      /api/ui-builder/pages/{id}/components/
    """

    component_type_display = serializers.CharField(source='get_component_type_display', read_only=True)
    children_count = serializers.SerializerMethodField()
    bindings = ComponentBindingSerializer(many=True, read_only=True)
    # Writable so flat POST /components/ works; nested POST injects via save(page=...).
    page = serializers.PrimaryKeyRelatedField(queryset=Page.objects.all())

    class Meta:
        model = PageComponent
        fields = [
            'id',
            'page',
            'component_id',
            'component_type',
            'component_type_display',
            'label',
            'config',
            'order',
            'parent',
            'children_count',
            'bindings',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'component_type_display',
            'children_count',
            'bindings',
            'created_at',
            'updated_at',
        ]

    def get_children_count(self, obj):
        """Return the number of direct child components."""
        return obj.children.count()

    def validate_component_type(self, value):
        """Reject component_type values not in the model's COMPONENT_TYPE_CHOICES."""
        if value not in VALID_COMPONENT_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_COMPONENT_TYPES)}'
            )
        return value

    def validate_component_id(self, value):
        """Strip whitespace and reject blank component_id strings."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('component_id cannot be blank.')
        return value


class PageComponentSummarySerializer(PageComponentSerializer):
    """
    Lightweight serializer for PageComponent used on list actions.

    Inherits computed fields from PageComponentSerializer but omits the full
    'bindings' array and replaces it with a binding_count integer, keeping list
    responses compact.  Use PageComponentSerializer for detail responses.
    """

    binding_count = serializers.SerializerMethodField()

    class Meta(PageComponentSerializer.Meta):
        fields = ['id', 'component_id', 'component_type', 'component_type_display',
                  'label', 'order', 'parent', 'children_count', 'binding_count']

    def get_binding_count(self, obj):
        return obj.bindings.count()


# ==================== PAGE ====================

class PageSerializer(serializers.ModelSerializer):
    """
    Full serializer for a Page — a named screen in the UI builder.

    Computed read-only fields
    -------------------------
    status_display  — human-readable label for the status choice.
    component_count — total number of components on this page.
    components      — inline list of all PageComponents (read-only; use nested
                      /components/ endpoints to create or modify them).

    Writable fields
    ---------------
    project     — FK to Project; access is validated in the view.
    name        — display name of the page.
    slug        — URL-safe identifier; stripped and lowercased; must be non-blank.
    description — optional text description.
    status      — must be one of VALID_STATUSES ('draft', 'published', etc.).
    metadata    — optional JSON dict for custom page-level metadata.

    Performance note
    ----------------
    The nested 'components' list includes all bindings inline.  For list
    responses use PageListSerializer to avoid large payloads.
    """

    status_display = serializers.CharField(source='get_status_display', read_only=True)
    component_count = serializers.SerializerMethodField()
    components = PageComponentSerializer(many=True, read_only=True)

    class Meta:
        model = Page
        fields = [
            'id',
            'project',
            'name',
            'slug',
            'description',
            'status',
            'status_display',
            'metadata',
            'component_count',
            'components',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'status_display',
            'component_count',
            'components',
            'created_at',
            'updated_at',
        ]

    def get_component_count(self, obj):
        return obj.components.count()

    def validate_status(self, value):
        """Reject status values not in the model's STATUS_CHOICES."""
        if value not in VALID_STATUSES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_STATUSES)}'
            )
        return value

    def validate_slug(self, value):
        """Normalise to lowercase and reject blank slugs."""
        value = value.strip().lower()
        if not value:
            raise serializers.ValidationError('slug cannot be blank.')
        return value


class PageListSerializer(PageSerializer):
    """
    Lightweight serializer for Page used on the list action.

    Inherits computed fields from PageSerializer but omits the heavy 'components'
    array and 'metadata' field.  Use PageSerializer for detail responses.
    """

    class Meta(PageSerializer.Meta):
        fields = ['id', 'project', 'name', 'slug', 'description', 'status',
                  'status_display', 'component_count', 'created_at', 'updated_at']
