"""
designer/serializers.py

Serializers for the Architecture Designer app.

Two domains:
  1. React Flow canvas elements — CanvasNodeSerializer, CanvasEdgeSerializer,
     CanvasViewportSerializer — validate individual nodes/edges written through
     the nested canvas action endpoints.
  2. CanvasState persistence — CanvasStateSerializer (full detail) and
     CanvasStateListSerializer (lightweight list that omits the node/edge arrays).

'project' is read-only on both CanvasState serializers; the view injects it via
serializer.save(project=project) after verifying the user's project membership.
"""

from rest_framework import serializers

from .models import CanvasState


class CanvasNodeSerializer(serializers.Serializer):
    """
    Validates a single React Flow node before it is stored in
    CanvasState.nodes (a JSON array).

    Required fields
    ---------------
    id       — unique string identifier for this node on the canvas.
    position — dict with numeric 'x' and 'y' keys (pixel coordinates).

    Optional fields
    ---------------
    type   — React Flow node type (default 'default'; ERD nodes use 'modelNode').
    data   — arbitrary dict passed through to the React Flow node data prop.
             For ERD nodes this contains model_id, name, app_label, and fields.
    width  — rendered width in px; null lets React Flow auto-size.
    height — rendered height in px; null lets React Flow auto-size.
    style  — inline CSS dict applied to the node wrapper element.
    """

    id = serializers.CharField()
    type = serializers.CharField(required=False, default='default')
    position = serializers.DictField()
    data = serializers.DictField(required=False, default=dict)
    width = serializers.FloatField(required=False, allow_null=True, default=None)
    height = serializers.FloatField(required=False, allow_null=True, default=None)
    style = serializers.DictField(required=False, default=dict)

    def validate_position(self, value):
        """Require both 'x' and 'y' keys in the position dict."""
        if 'x' not in value or 'y' not in value:
            raise serializers.ValidationError("position must contain 'x' and 'y' keys.")
        return value


class CanvasEdgeSerializer(serializers.Serializer):
    """
    Validates a single React Flow edge before it is stored in
    CanvasState.edges (a JSON array).

    Required fields
    ---------------
    id     — unique string identifier for this edge on the canvas.
    source — id of the source node.
    target — id of the target node.

    Optional fields
    ---------------
    type     — React Flow edge type (default 'default'; ERD uses 'smoothstep').
    label    — text displayed along the edge (e.g. 'ForeignKey', 'ManyToMany').
    data     — arbitrary dict; ERD edges include relationship_id and type details.
    style    — inline CSS dict applied to the SVG path element.
    animated — true draws a dashed animated stroke; used for ManyToMany in ERD.
    """

    id = serializers.CharField()
    source = serializers.CharField()
    target = serializers.CharField()
    type = serializers.CharField(required=False, default='default')
    label = serializers.CharField(required=False, allow_blank=True, default='')
    data = serializers.DictField(required=False, default=dict)
    style = serializers.DictField(required=False, default=dict)
    animated = serializers.BooleanField(required=False, default=False)


class CanvasViewportSerializer(serializers.Serializer):
    """
    Validates the React Flow viewport state (pan position + zoom level).

    Used by PATCH /api/architecture/canvases/{id}/viewport/ so the frontend
    can persist the user's current view position between sessions.

    Fields
    ------
    x    — horizontal pan offset in pixels (default 0).
    y    — vertical pan offset in pixels (default 0).
    zoom — zoom multiplier: 1.0 = 100%, 0.5 = 50% (default 1).
    """

    x = serializers.FloatField(default=0)
    y = serializers.FloatField(default=0)
    zoom = serializers.FloatField(default=1)


class CanvasStateSerializer(serializers.ModelSerializer):
    """
    Full serializer for a CanvasState record.

    Used on retrieve (GET /canvases/{id}/), create (POST /canvases/),
    update (PUT/PATCH /canvases/{id}/), and delete actions.

    Computed read-only fields
    -------------------------
    project_name        — human-readable name of the owning project.
    project_slug        — URL-safe slug of the owning project.
    canvas_type_display — human-readable label for canvas_type (e.g. 'ERD').
    node_count          — number of nodes currently in the nodes JSON array.
    edge_count          — number of edges currently in the edges JSON array.

    Security note
    -------------
    'project' is read-only in this serializer. The view validates project
    membership and injects the project via serializer.save(project=project).
    Any 'project' value sent in the request body is silently ignored.

    The unique_together constraint (project, name) is enforced by a pre-flight
    check in the view's perform_create rather than by DRF's UniqueTogetherValidator,
    because the validator cannot run against a read-only field.

    Performance note
    ----------------
    This serializer includes the full 'nodes' and 'edges' JSON arrays.
    For list responses use CanvasStateListSerializer to avoid sending large
    payloads when only summary counts are needed.
    """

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
        """Strip whitespace and reject blank canvas names."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Canvas name cannot be blank.')
        return value

    def validate_nodes(self, value):
        """
        Validate the whole array against CanvasNodeSerializer.

        This is the only schema check a bulk PUT/PATCH on the canvas goes
        through — without it, a client could write nodes missing 'id' or
        'position', or with 'data': null, straight into the JSON column,
        bypassing the per-node validation that the nodes/{id} actions enforce.
        Malformed nodes like that crash ERDDataView and the React Flow
        renderer on the next read.
        """
        if not isinstance(value, list):
            raise serializers.ValidationError("nodes must be a JSON array.")
        node_serializer = CanvasNodeSerializer(data=value, many=True)
        node_serializer.is_valid(raise_exception=True)
        validated = node_serializer.validated_data

        ids = [str(n['id']) for n in validated]
        duplicates = {i for i in ids if ids.count(i) > 1}
        if duplicates:
            raise serializers.ValidationError(f"Duplicate node ids: {sorted(duplicates)}")
        return validated

    def validate_edges(self, value):
        """Validate the whole array against CanvasEdgeSerializer (see validate_nodes)."""
        if not isinstance(value, list):
            raise serializers.ValidationError("edges must be a JSON array.")
        edge_serializer = CanvasEdgeSerializer(data=value, many=True)
        edge_serializer.is_valid(raise_exception=True)
        validated = edge_serializer.validated_data

        ids = [str(e['id']) for e in validated]
        duplicates = {i for i in ids if ids.count(i) > 1}
        if duplicates:
            raise serializers.ValidationError(f"Duplicate edge ids: {sorted(duplicates)}")
        return validated

    def validate_viewport(self, value):
        """Reject non-object values; normalise to the {x, y, zoom} shape."""
        if not isinstance(value, dict):
            raise serializers.ValidationError("viewport must be a JSON object.")
        viewport_serializer = CanvasViewportSerializer(data=value)
        viewport_serializer.is_valid(raise_exception=True)
        return viewport_serializer.validated_data

    def validate(self, attrs):
        """
        Reject edges that reference a node id not present in the canvas.

        Falls back to the existing instance's nodes/edges for whichever side
        wasn't submitted (e.g. a PATCH that only updates edges), so the check
        always runs against the full, current node set.
        """
        nodes = attrs.get('nodes', self.instance.nodes if self.instance else [])
        edges = attrs.get('edges', self.instance.edges if self.instance else [])
        if edges:
            node_ids = {str(n.get('id')) for n in (nodes or [])}
            dangling = [
                e.get('id') for e in edges
                if str(e.get('source')) not in node_ids or str(e.get('target')) not in node_ids
            ]
            if dangling:
                raise serializers.ValidationError(
                    {'edges': f'Edge ids {dangling} reference a source/target node id not present in this canvas.'}
                )
        return attrs


class CanvasStateListSerializer(CanvasStateSerializer):
    """
    Lightweight serializer used on GET /api/architecture/canvases/ (list action).

    Inherits all computed fields from CanvasStateSerializer but omits the heavy
    'nodes', 'edges', and 'viewport' JSON arrays.  This keeps list responses
    small even when individual canvases store hundreds of nodes and edges.

    Use the detail endpoint (GET /canvases/{id}/) to retrieve the full payload.
    """

    class Meta(CanvasStateSerializer.Meta):
        fields = [f for f in CanvasStateSerializer.Meta.fields
                  if f not in ('nodes', 'edges', 'viewport')]
