from rest_framework import serializers


class CodeGenerationSerializer(serializers.Serializer):
    name = serializers.CharField()
    language = serializers.CharField(default='python')
    options = serializers.DictField(child=serializers.CharField(), required=False)
