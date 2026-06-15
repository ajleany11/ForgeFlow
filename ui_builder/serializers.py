from rest_framework import serializers

from .models import ComponentBinding, Page, PageComponent


class ComponentBindingSerializer(serializers.ModelSerializer):
    component = serializers.PrimaryKeyRelatedField(queryset=PageComponent.objects.all())

    class Meta:
        model = ComponentBinding
        fields = [
            'id',
            'component',
            'binding_type',
            'source',
            'property_name',
            'settings',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class PageComponentSerializer(serializers.ModelSerializer):
    page = serializers.PrimaryKeyRelatedField(queryset=Page.objects.all())
    parent = serializers.PrimaryKeyRelatedField(queryset=PageComponent.objects.all(), required=False, allow_null=True)
    bindings = ComponentBindingSerializer(many=True, read_only=True)

    class Meta:
        model = PageComponent
        fields = [
            'id',
            'page',
            'component_id',
            'component_type',
            'label',
            'config',
            'order',
            'parent',
            'bindings',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'bindings', 'created_at', 'updated_at']


class PageSerializer(serializers.ModelSerializer):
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
            'metadata',
            'components',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'components', 'created_at', 'updated_at']
