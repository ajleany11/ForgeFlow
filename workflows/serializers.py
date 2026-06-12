from rest_framework import serializers

from .models import Workflow, WorkflowEdge, WorkflowNode
from projects.models import Project


class WorkflowNodeSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkflowNode
        fields = [
            'id',
            'node_id',
            'node_type',
            'label',
            'description',
            'x',
            'y',
            'config',
        ]
        read_only_fields = ['id']


class WorkflowEdgeSerializer(serializers.ModelSerializer):
    source_node_id = serializers.CharField()
    target_node_id = serializers.CharField()

    class Meta:
        model = WorkflowEdge
        fields = [
            'id',
            'source_node_id',
            'target_node_id',
            'label',
            'config',
        ]
        read_only_fields = ['id']

    def to_representation(self, instance):
        rep = super().to_representation(instance)
        rep['source_node_id'] = instance.source_node.node_id
        rep['target_node_id'] = instance.target_node.node_id
        return rep


class WorkflowGraphSerializer(serializers.ModelSerializer):
    project = serializers.PrimaryKeyRelatedField(queryset=Project.objects.all(), required=False, allow_null=True)
    nodes = WorkflowNodeSerializer(many=True)
    edges = WorkflowEdgeSerializer(many=True)

    class Meta:
        model = Workflow
        fields = [
            'id',
            'project',
            'name',
            'description',
            'status',
            'nodes',
            'edges',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate(self, data):
        nodes_data = data.get('nodes', [])
        edges_data = data.get('edges', [])

        node_ids = [node['node_id'] for node in nodes_data]
        duplicates = [node_id for node_id in set(node_ids) if node_ids.count(node_id) > 1]
        if duplicates:
            raise serializers.ValidationError({'nodes': f'Duplicate node_id values found: {duplicates}'})

        if not nodes_data:
            raise serializers.ValidationError({'nodes': 'A workflow must contain at least one node.'})

        node_types = [node['node_type'] for node in nodes_data]
        if 'start' not in node_types:
            raise serializers.ValidationError({'nodes': 'Workflow must contain at least one start node.'})
        if 'end' not in node_types:
            raise serializers.ValidationError({'nodes': 'Workflow must contain at least one end node.'})

        edge_pairs = []
        for edge in edges_data:
            source_id = edge.get('source_node_id')
            target_id = edge.get('target_node_id')
            if source_id not in node_ids:
                raise serializers.ValidationError({'edges': f'Source node_id "{source_id}" does not exist in nodes.'})
            if target_id not in node_ids:
                raise serializers.ValidationError({'edges': f'Target node_id "{target_id}" does not exist in nodes.'})
            pair = (source_id, target_id)
            if pair in edge_pairs:
                raise serializers.ValidationError({'edges': f'Duplicate edge from "{source_id}" to "{target_id}".'})
            edge_pairs.append(pair)

        return data

    def _build_nodes(self, workflow, nodes_data):
        node_map = {}
        for node_data in nodes_data:
            node_map[node_data['node_id']] = WorkflowNode.objects.create(workflow=workflow, **node_data)
        return node_map

    def _build_edges(self, workflow, edges_data, node_map):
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
        nodes_data = validated_data.pop('nodes', [])
        edges_data = validated_data.pop('edges', [])
        workflow = Workflow.objects.create(**validated_data)
        node_map = self._build_nodes(workflow, nodes_data)
        self._build_edges(workflow, edges_data, node_map)
        return workflow

    def update(self, instance, validated_data):
        nodes_data = validated_data.pop('nodes', None)
        edges_data = validated_data.pop('edges', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if nodes_data is not None:
            instance.edges.all().delete()
            instance.nodes.all().delete()
            node_map = self._build_nodes(instance, nodes_data)
            if edges_data is not None:
                self._build_edges(instance, edges_data, node_map)
        elif edges_data is not None:
            instance.edges.all().delete()
            node_map = {node.node_id: node for node in instance.nodes.all()}
            self._build_edges(instance, edges_data, node_map)

        return instance
