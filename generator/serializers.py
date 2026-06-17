from rest_framework import serializers


class IRRequestSerializer(serializers.Serializer):
    """Validates the query parameter for the IR endpoint."""
    project_id = serializers.IntegerField(min_value=1)


class CodeGenerationSerializer(serializers.Serializer):
    """Input for the preview code-generation endpoint."""
    name = serializers.CharField()
    language = serializers.CharField(default='python')
    options = serializers.DictField(child=serializers.CharField(), required=False)
