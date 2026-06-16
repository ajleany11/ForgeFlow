from rest_framework import serializers

from .models import CanvasState


class CanvasNodeSerializer(serializers.Serializer):
    id = serializers.CharField()
    type = serializers.CharField(required=False, default='default')
    position = serializers.DictField()
    data = serializers.DictField(required=False, default=dict)
    width = serializers.FloatField(required=False, allow_null=True, default=None)
    height = serializers.FloatField(required=False, allow_null=True, default=None)
    style = serializers.DictField(required=False, default=dict)

    def validate_position(self, value):
        if 'x' not in value or 'y' not in value:
            raise serializers.ValidationError("position must contain 'x' and 'y' keys.")
        return value


class CanvasEdgeSerializer(serializers.Serializer):
    id = serializers.CharField()
    source = serializers.CharField()
    target = serializers.CharField()
    type = serializers.CharField(required=False, default='default')
    label = serializers.CharField(required=False, allow_blank=True, default='')
    data = serializers.DictField(required=False, default=dict)
    style = serializers.DictField(required=False, default=dict)
    animated = serializers.BooleanField(required=False, default=False)


class CanvasViewportSerializer(serializers.Serializer):
    x = serializers.FloatField(default=0)
    y = serializers.FloatField(default=0)
    zoom = serializers.FloatField(default=1)


class CanvasStateSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source='project.name', read_only=True)
    project_slug = serializers.CharField(source='project.slug', read_only=True)
    canvas_type_display = serializers.CharField(source='get_canvas_type_display', read_only=True)
    node_count = serializers.SerializerMethodField()
    edge_count = serializers.SerializerMethodField()

    class Meta:
        model = CanvasState
        fields = [
            'id',
            'project',
            'project_name',
            'project_slug',
            'name',
            'canvas_type',
            'canvas_type_display',
            'nodes',
            'edges',
            'viewport',
            'node_count',
            'edge_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'project', 'created_at', 'updated_at']

    def get_node_count(self, obj):
        return len(obj.nodes) if isinstance(obj.nodes, list) else 0

    def get_edge_count(self, obj):
        return len(obj.edges) if isinstance(obj.edges, list) else 0

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Canvas name cannot be blank.')
        return value

    def validate_nodes(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("nodes must be a JSON array.")
        return value

    def validate_edges(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("edges must be a JSON array.")
        return value

    def validate_viewport(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("viewport must be a JSON object.")
        return value


class CanvasStateListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for list endpoints — omits nodes/edges payload."""
    project_name = serializers.CharField(source='project.name', read_only=True)
    project_slug = serializers.CharField(source='project.slug', read_only=True)
    canvas_type_display = serializers.CharField(source='get_canvas_type_display', read_only=True)
    node_count = serializers.SerializerMethodField()
    edge_count = serializers.SerializerMethodField()

    class Meta:
        model = CanvasState
        fields = [
            'id',
            'project',
            'project_name',
            'project_slug',
            'name',
            'canvas_type',
            'canvas_type_display',
            'node_count',
            'edge_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'project', 'created_at', 'updated_at']

    def get_node_count(self, obj):
        return len(obj.nodes) if isinstance(obj.nodes, list) else 0

    def get_edge_count(self, obj):
        return len(obj.edges) if isinstance(obj.edges, list) else 0
