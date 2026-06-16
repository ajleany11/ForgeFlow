from rest_framework import serializers

from .models import ComponentBinding, Page, PageComponent

VALID_COMPONENT_TYPES = {c[0] for c in PageComponent.COMPONENT_TYPE_CHOICES}
VALID_BINDING_TYPES = {b[0] for b in ComponentBinding.BINDING_TYPE_CHOICES}
VALID_STATUSES = {s[0] for s in Page.STATUS_CHOICES}


# ==================== COMPONENT BINDING ====================

class ComponentBindingSerializer(serializers.ModelSerializer):
    binding_type_display = serializers.CharField(source='get_binding_type_display', read_only=True)
    component_type = serializers.CharField(source='component.component_type', read_only=True)
    component_label = serializers.CharField(source='component.label', read_only=True)
    page_id = serializers.IntegerField(source='component.page_id', read_only=True)
    page_name = serializers.CharField(source='component.page.name', read_only=True)
    # component is writable so flat POST /bindings/ works; nested POST injects component id into data
    component = serializers.PrimaryKeyRelatedField(queryset=PageComponent.objects.all())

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

    def validate_binding_type(self, value):
        if value not in VALID_BINDING_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_BINDING_TYPES)}'
            )
        return value

    def validate_source(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('source cannot be blank.')
        return value

    def validate_property_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('property_name cannot be blank.')
        return value

    def update(self, instance, validated_data):
        # component is immutable after creation — ignore any attempt to reassign it
        validated_data.pop('component', None)
        return super().update(instance, validated_data)


# ==================== PAGE COMPONENT ====================

class PageComponentSerializer(serializers.ModelSerializer):
    component_type_display = serializers.CharField(source='get_component_type_display', read_only=True)
    children_count = serializers.SerializerMethodField()
    bindings = ComponentBindingSerializer(many=True, read_only=True)
    # page is writable so flat POST /components/ works; nested POST injects via save(page=...)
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
        return obj.children.count()

    def validate_component_type(self, value):
        if value not in VALID_COMPONENT_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_COMPONENT_TYPES)}'
            )
        return value

    def validate_component_id(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('component_id cannot be blank.')
        return value


# Lightweight summary used when listing components without bindings
class PageComponentSummarySerializer(serializers.ModelSerializer):
    component_type_display = serializers.CharField(source='get_component_type_display', read_only=True)
    children_count = serializers.SerializerMethodField()
    binding_count = serializers.SerializerMethodField()

    class Meta:
        model = PageComponent
        fields = [
            'id',
            'component_id',
            'component_type',
            'component_type_display',
            'label',
            'order',
            'parent',
            'children_count',
            'binding_count',
        ]

    def get_children_count(self, obj):
        return obj.children.count()

    def get_binding_count(self, obj):
        return obj.bindings.count()


# ==================== PAGE ====================

class PageSerializer(serializers.ModelSerializer):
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
        if value not in VALID_STATUSES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_STATUSES)}'
            )
        return value

    def validate_slug(self, value):
        value = value.strip().lower()
        if not value:
            raise serializers.ValidationError('slug cannot be blank.')
        return value


# Lightweight version for list action — omits the full components array
class PageListSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    component_count = serializers.SerializerMethodField()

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
            'component_count',
            'created_at',
            'updated_at',
        ]

    def get_component_count(self, obj):
        return obj.components.count()
