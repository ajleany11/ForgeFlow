from rest_framework import serializers

from .models import GeneratedFile


class IRRequestSerializer(serializers.Serializer):
    """Validates the query parameter for the IR endpoint."""
    project_id = serializers.IntegerField(min_value=1)


class CodeGenerationSerializer(serializers.Serializer):
    """Input for the preview code-generation endpoint."""
    name = serializers.CharField()
    language = serializers.CharField(default='python')
    options = serializers.DictField(child=serializers.CharField(), required=False)


class GenerateRequestSerializer(serializers.Serializer):
    """Input for the /generate/ endpoint."""
    project_id = serializers.IntegerField(min_value=1)


class GeneratedFileSummarySerializer(serializers.ModelSerializer):
    """Lightweight file-tree entry — no content."""

    class Meta:
        model = GeneratedFile
        fields = ['id', 'root', 'app_label', 'category', 'path', 'updated_at']


class GeneratedFileSerializer(serializers.ModelSerializer):
    """Full file detail, including generated source content."""

    class Meta:
        model = GeneratedFile
        fields = ['id', 'project', 'root', 'app_label', 'category', 'path', 'content', 'created_at', 'updated_at']
