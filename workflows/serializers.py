"""
workflows/serializers.py

Serializers for the Workflows app — defining workflow graphs with typed nodes
and directed edges.

Classes
-------
WorkflowNodeSerializer   — single node with position, type, and config;
                           validates node_id uniqueness within the workflow.
WorkflowEdgeSerializer   — edge between two nodes (FK-based); source/target
                           node querysets are scoped to the workflow context.
WorkflowSerializer       — full workflow with nested nodes and edges (read);
                           project is writable and scoped to user's projects.
WorkflowListSerializer   — lightweight list view (counts, no node/edge arrays).
WorkflowBulkSerializer   — bulk create/replace of an entire graph in one request;
                           used by POST /workflows/ and POST /workflows/{id}/bulk-update/.
"""

from django.db.models import Q
from rest_framework import serializers

from projects.models import Project

from .models import Workflow, WorkflowEdge, WorkflowNode

VALID_NODE_TYPES = {c[0] for c in WorkflowNode.NODE_TYPE_CHOICES}
VALID_STATUSES = {c[0] for c in Workflow.STATUS_CHOICES}


# ==================== NODE ====================

class WorkflowNodeSerializer(serializers.ModelSerializer):
    """
    Serializes a WorkflowNode — a single step/task in a workflow graph.

    Read-only computed fields
    -------------------------
    node_type_display — human-readable label for node_type.
    workflow_name     — name of the owning workflow.

    Writable fields
    ---------------
    node_id     — unique string identifier within the workflow (e.g. 'start-1');
                  stripped, must be non-blank; uniqueness within the workflow is
                  validated against the 'workflow' context passed by the view.
    node_type   — must be one of VALID_NODE_TYPES (start, task, approval,
                  condition, notification, end).
    label       — display name shown in the workflow canvas.
    description — optional longer description.
    x, y        — pixel coordinates for canvas rendering.
    config      — arbitrary JSON dict for node-type-specific settings.

    Note: 'workflow' is read-only; the view injects it via serializer.save(workflow=workflow).

    Uniqueness enforcement
    ----------------------
    unique_together = ('workflow', 'node_id') is enforced at the model level.
    Because 'workflow' is read-only DRF skips the built-in UniqueTogetherValidator,
    so validate() performs a manual pre-flight check using the workflow from context.
    """

    node_type_display = serializers.CharField(source='get_node_type_display', read_only=True)
    workflow_name = serializers.CharField(source='workflow.name', read_only=True)

    class Meta:
        model = WorkflowNode
        fields = [
            'id',
            'workflow',
            'workflow_name',
            'node_id',
            'node_type',
            'node_type_display',
            'label',
            'description',
            'x',
            'y',
            'config',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'workflow',
            'workflow_name',
            'node_type_display',
            'created_at',
            'updated_at',
        ]

    def validate_node_id(self, value):
        """Strip whitespace and reject blank node IDs."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('node_id cannot be blank.')
        return value

    def validate_label(self, value):
        """Strip whitespace and reject blank labels."""
        value = value.strip()
        if not value:
            raise serializers.ValidationError('label cannot be blank.')
        return value

    def validate_node_type(self, value):
        """Reject node_type values not in NODE_TYPE_CHOICES."""
        if value not in VALID_NODE_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_NODE_TYPES)}'
            )
        return value

    def validate(self, attrs):
        """
        Enforce node_id uniqueness within the workflow.

        Checks against existing nodes in the workflow, excluding the current
        instance on update so a PATCH that doesn't change node_id still passes.
        """
        workflow = self.context.get('workflow')
        node_id = attrs.get('node_id')
        if workflow and node_id:
            qs = WorkflowNode.objects.filter(workflow=workflow, node_id=node_id)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {'node_id': f'A node with node_id "{node_id}" already exists in this workflow.'}
                )
        return attrs


# ==================== EDGE ====================

class WorkflowEdgeSerializer(serializers.ModelSerializer):
    """
    Serializes a WorkflowEdge — a directed connection between two nodes.

    Read-only computed fields
    -------------------------
    source_node_id — string node_id of the source WorkflowNode.
    target_node_id — string node_id of the target WorkflowNode.

    Writable fields
    ---------------
    source_node — integer PK of the source WorkflowNode.
    target_node — integer PK of the target WorkflowNode.
    label       — optional label for conditional flows (e.g. 'approved', 'rejected').
    config      — optional JSON dict for edge-type-specific settings.

    Note: 'workflow' is read-only; the view injects it via serializer.save(workflow=workflow).

    Queryset scoping
    ----------------
    __init__ scopes source_node and target_node to:
      - nodes in the specific workflow, when 'workflow' is in the serializer context
        (used by nested endpoints: POST /workflows/{id}/edges/).
      - all nodes across the user's accessible workflows, when only 'request' is
        in context (used by the flat endpoint: POST /workflows/edges/).

    Cross-workflow validation
    -------------------------
    validate() rejects edges where source and target belong to different workflows,
    and rejects self-loops.
    """

    source_node_id = serializers.CharField(source='source_node.node_id', read_only=True)
    target_node_id = serializers.CharField(source='target_node.node_id', read_only=True)
    source_node = serializers.PrimaryKeyRelatedField(
        queryset=WorkflowNode.objects.none()  # scoped in __init__
    )
    target_node = serializers.PrimaryKeyRelatedField(
        queryset=WorkflowNode.objects.none()  # scoped in __init__
    )

    class Meta:
        model = WorkflowEdge
        fields = [
            'id',
            'workflow',
            'source_node',
            'source_node_id',
            'target_node',
            'target_node_id',
            'label',
            'config',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'workflow',
            'source_node_id',
            'target_node_id',
            'created_at',
            'updated_at',
        ]

    def __init__(self, *args, **kwargs):
        """Scope source_node / target_node querysets based on context."""
        super().__init__(*args, **kwargs)
        workflow = self.context.get('workflow')
        request = self.context.get('request')

        if workflow:
            # Nested endpoint: restrict to nodes within this workflow.
            node_qs = WorkflowNode.objects.filter(workflow=workflow)
        elif request and hasattr(request, 'user') and request.user.is_authenticated:
            # Flat endpoint: restrict to nodes in the user's accessible workflows.
            user = request.user
            user_q = (
                Q(workflow__project__created_by=user) |
                Q(workflow__project__members__user=user)
            )
            node_qs = WorkflowNode.objects.filter(user_q).distinct()
        else:
            node_qs = WorkflowNode.objects.none()

        self.fields['source_node'].queryset = node_qs
        self.fields['target_node'].queryset = node_qs

    def validate(self, attrs):
        """Reject self-loops and cross-workflow edges."""
        source = attrs.get('source_node')
        target = attrs.get('target_node')
        if source and target:
            if source == target:
                raise serializers.ValidationError('A node cannot connect to itself.')
            if source.workflow_id != target.workflow_id:
                raise serializers.ValidationError(
                    'source_node and target_node must belong to the same workflow.'
                )
        return attrs


# ==================== WORKFLOW ====================

class WorkflowSerializer(serializers.ModelSerializer):
    """
    Full serializer for a Workflow record.

    Used on retrieve, update, and delete actions.  Returns the complete
    node and edge lists nested inline.

    Computed read-only fields
    -------------------------
    project_name  — name of the linked project (if any).
    status_display — human-readable label for the status choice.
    node_count    — total number of nodes in the workflow.
    edge_count    — total number of edges in the workflow.
    nodes         — nested list of WorkflowNodeSerializer objects (read-only).
    edges         — nested list of WorkflowEdgeSerializer objects (read-only).

    Writable fields
    ---------------
    project — optional FK to Project; scoped to the user's accessible projects
              in __init__. The view additionally validates project access in
              perform_create/perform_update.
    name, description, status.

    Performance note
    ----------------
    This serializer returns full node and edge arrays.  Use WorkflowListSerializer
    on list responses to avoid large payloads.
    """

    project_name = serializers.CharField(source='project.name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    node_count = serializers.SerializerMethodField()
    edge_count = serializers.SerializerMethodField()
    nodes = WorkflowNodeSerializer(many=True, read_only=True)
    edges = WorkflowEdgeSerializer(many=True, read_only=True)
    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),  # scoped to user in __init__
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Workflow
        fields = [
            'id',
            'project',
            'project_name',
            'name',
            'description',
            'status',
            'status_display',
            'node_count',
            'edge_count',
            'nodes',
            'edges',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'project_name', 'status_display', 'created_at', 'updated_at']

    def __init__(self, *args, **kwargs):
        """Scope 'project' queryset to the requesting user's accessible projects."""
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            self.fields['project'].queryset = Project.objects.filter(
                Q(created_by=user) | Q(members__user=user)
            ).distinct()

    def get_node_count(self, obj) -> int:
        return obj.nodes.count()

    def get_edge_count(self, obj) -> int:
        return obj.edges.count()

    def validate_status(self, value):
        """Reject status values not in STATUS_CHOICES."""
        if value not in VALID_STATUSES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_STATUSES)}'
            )
        return value


class WorkflowListSerializer(WorkflowSerializer):
    """
    Lightweight serializer for Workflow used on the list action.

    Inherits all computed fields from WorkflowSerializer but omits the heavy
    'nodes' and 'edges' arrays.  Returns node_count and edge_count instead.
    Use WorkflowSerializer (detail endpoint) for the full graph.
    """

    class Meta(WorkflowSerializer.Meta):
        fields = [f for f in WorkflowSerializer.Meta.fields
                  if f not in ('nodes', 'edges')]


# ==================== BULK GRAPH SERIALIZER ====================

class _BulkNodeSerializer(serializers.Serializer):
    """Internal serializer for a single node entry in a bulk workflow request."""

    node_id = serializers.CharField()
    node_type = serializers.CharField()
    label = serializers.CharField()
    description = serializers.CharField(required=False, allow_blank=True, default='')
    x = serializers.FloatField(required=False, default=0)
    y = serializers.FloatField(required=False, default=0)
    config = serializers.DictField(required=False, default=dict)

    def validate_node_id(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('node_id cannot be blank.')
        return value

    def validate_node_type(self, value):
        if value not in VALID_NODE_TYPES:
            raise serializers.ValidationError(
                f'"{value}" is not valid. Choices: {sorted(VALID_NODE_TYPES)}'
            )
        return value


class _BulkEdgeSerializer(serializers.Serializer):
    """Internal serializer for a single edge entry in a bulk workflow request."""

    source_node_id = serializers.CharField()
    target_node_id = serializers.CharField()
    label = serializers.CharField(required=False, allow_blank=True, default='')
    config = serializers.DictField(required=False, default=dict)


class WorkflowBulkSerializer(serializers.ModelSerializer):
    """
    Bulk create/replace of an entire workflow graph in a single request.

    Used on:
      POST /api/workflows/                        — create a workflow with its full graph.
      POST /api/workflows/{id}/bulk-update/       — atomically replace all nodes + edges.
      POST /api/workflows/validate/               — pre-flight validation only (no save).

    Input
    -----
    project     — optional FK to Project; scoped to user's projects in __init__.
    name        — workflow display name.
    description — optional description.
    status      — 'draft', 'active', or 'archived'.
    nodes       — list of node dicts (see _BulkNodeSerializer).
    edges       — list of edge dicts using string source_node_id / target_node_id.

    Validation rules
    ----------------
    - node_id values must be unique within the submitted nodes list.
    - For non-draft workflows (active / archived): must include at least one
      'start' node and one 'end' node.
    - Edge source_node_id and target_node_id must reference nodes in the list.
    - No duplicate edges (same source + target pair).
    - No self-loops.

    Update behaviour (PUT/PATCH via bulk-update endpoint)
    -----------------------------------------------------
    When nodes are provided, ALL existing nodes and edges are deleted and
    rebuilt atomically (full graph replace).  When only edges are provided,
    existing edges are rebuilt using the current node set.
    """

    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),  # scoped in __init__
        required=False,
        allow_null=True,
    )
    nodes = _BulkNodeSerializer(many=True, required=False, default=list)
    edges = _BulkEdgeSerializer(many=True, required=False, default=list)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    node_count = serializers.SerializerMethodField()
    edge_count = serializers.SerializerMethodField()

    class Meta:
        model = Workflow
        fields = [
            'id',
            'project',
            'name',
            'description',
            'status',
            'status_display',
            'node_count',
            'edge_count',
            'nodes',
            'edges',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'status_display', 'created_at', 'updated_at']

    def __init__(self, *args, **kwargs):
        """Scope 'project' queryset to the requesting user's accessible projects."""
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            self.fields['project'].queryset = Project.objects.filter(
                Q(created_by=user) | Q(members__user=user)
            ).distinct()

    def get_node_count(self, obj) -> int:
        return obj.nodes.count()

    def get_edge_count(self, obj) -> int:
        return obj.edges.count()

    def validate(self, data):
        """Cross-field validation for the full graph."""
        nodes_data = data.get('nodes', [])
        edges_data = data.get('edges', [])
        # When updating, status may already be set on the instance.
        status = data.get('status') or (self.instance.status if self.instance else 'draft')

        # Unique node_id within the submitted list.
        node_ids = [n['node_id'] for n in nodes_data]
        seen = set()
        duplicates = []
        for nid in node_ids:
            if nid in seen:
                duplicates.append(nid)
            seen.add(nid)
        if duplicates:
            raise serializers.ValidationError({'nodes': f'Duplicate node_id values: {duplicates}'})

        # Start/end node requirement for non-draft workflows only.
        if nodes_data and status != 'draft':
            node_types = {n['node_type'] for n in nodes_data}
            if 'start' not in node_types:
                raise serializers.ValidationError(
                    {'nodes': 'Non-draft workflows must contain at least one "start" node.'}
                )
            if 'end' not in node_types:
                raise serializers.ValidationError(
                    {'nodes': 'Non-draft workflows must contain at least one "end" node.'}
                )

        # Edge validation.
        node_id_set = set(node_ids)
        seen_pairs = []
        for edge in edges_data:
            src = edge.get('source_node_id')
            tgt = edge.get('target_node_id')
            if src not in node_id_set:
                raise serializers.ValidationError(
                    {'edges': f'source_node_id "{src}" does not exist in the submitted nodes.'}
                )
            if tgt not in node_id_set:
                raise serializers.ValidationError(
                    {'edges': f'target_node_id "{tgt}" does not exist in the submitted nodes.'}
                )
            if src == tgt:
                raise serializers.ValidationError(
                    {'edges': f'Self-loop on node "{src}" is not allowed.'}
                )
            pair = (src, tgt)
            if pair in seen_pairs:
                raise serializers.ValidationError(
                    {'edges': f'Duplicate edge from "{src}" to "{tgt}".'}
                )
            seen_pairs.append(pair)

        return data

    def _build_nodes(self, workflow, nodes_data):
        """Create WorkflowNode records and return a {node_id: instance} map."""
        node_map = {}
        for node_data in nodes_data:
            node_map[node_data['node_id']] = WorkflowNode.objects.create(
                workflow=workflow, **node_data
            )
        return node_map

    def _build_edges(self, workflow, edges_data, node_map):
        """Create WorkflowEdge records from edge dicts using the node_map."""
        for edge_data in edges_data:
            data = dict(edge_data)
            source_node = node_map[data.pop('source_node_id')]
            target_node = node_map[data.pop('target_node_id')]
            WorkflowEdge.objects.create(
                workflow=workflow,
                source_node=source_node,
                target_node=target_node,
                **data,
            )

    def create(self, validated_data):
        """Create the workflow and all its nodes and edges atomically."""
        from django.db import transaction

        nodes_data = validated_data.pop('nodes', [])
        edges_data = validated_data.pop('edges', [])
        with transaction.atomic():
            workflow = Workflow.objects.create(**validated_data)
            node_map = self._build_nodes(workflow, nodes_data)
            self._build_edges(workflow, edges_data, node_map)
        return workflow

    def update(self, instance, validated_data):
        """
        Update workflow metadata and optionally replace nodes/edges.

        If 'nodes' is provided: ALL existing nodes and edges are deleted and
        rebuilt from the submitted lists (atomic full-graph replace).
        If only 'edges' is provided: edges are rebuilt using the current nodes.
        If neither: only metadata (name, description, status, project) is updated.
        """
        from django.db import transaction

        nodes_data = validated_data.pop('nodes', None)
        edges_data = validated_data.pop('edges', None)

        with transaction.atomic():
            for attr, value in validated_data.items():
                setattr(instance, attr, value)
            instance.save()

            if nodes_data is not None:
                # Delete edges first to avoid FK constraint errors on node deletion.
                instance.edges.all().delete()
                instance.nodes.all().delete()
                node_map = self._build_nodes(instance, nodes_data)
                if edges_data is not None:
                    self._build_edges(instance, edges_data, node_map)
            elif edges_data is not None:
                # Rebuild edges only, keeping existing nodes.
                instance.edges.all().delete()
                node_map = {node.node_id: node for node in instance.nodes.all()}
                self._build_edges(instance, edges_data, node_map)

        return instance


# ==================== VALIDATE-ONLY SERIALIZER ====================

class WorkflowGraphValidationSerializer(WorkflowBulkSerializer):
    """
    Variant of WorkflowBulkSerializer used exclusively by the standalone
    POST /api/workflows/validate/ endpoint.

    The only difference from WorkflowBulkSerializer is that 'name' is
    optional (the caller may want to validate a raw graph structure before
    naming the workflow).  All graph-level validation rules are inherited
    unchanged from WorkflowBulkSerializer.validate().

    This serializer is never used to create or update a Workflow record;
    the validate view calls is_valid() and discards the result.
    """

    name = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta(WorkflowBulkSerializer.Meta):
        pass
