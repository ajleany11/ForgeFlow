from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .serializers import CodeGenerationSerializer


class GeneratorViewSet(viewsets.ViewSet):
	permission_classes = [permissions.IsAuthenticated]

	@action(detail=False, methods=['post'], url_path='preview')
	def preview(self, request):
		serializer = CodeGenerationSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		data = serializer.validated_data

		name = data.get('name')
		language = data.get('language', 'python')
		# Minimal preview output
		content = f'# {name} - generated {language} code\n\n'
		content += f'"""This is a generated placeholder for {name}."""\n'

		return Response({'name': name, 'language': language, 'content': content}, status=status.HTTP_200_OK)
