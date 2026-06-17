from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from projects.models import Project

from .ir import build_ir_for_project
from .serializers import CodeGenerationSerializer, IRRequestSerializer
from .validators import validate_ir


class GeneratorViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get'], url_path='ir')
    def ir(self, request):
        """
        GET /api/generator/ir/?project_id=<id>

        Returns the complete Intermediate Representation for a project.
        The caller must be the project owner or a member.
        """
        serializer = IRRequestSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        project_id = serializer.validated_data['project_id']

        try:
            project = Project.objects.get(id=project_id)
        except Project.DoesNotExist:
            return Response({'detail': 'Project not found.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        if not (
            project.created_by == user
            or project.members.filter(user=user).exists()
        ):
            return Response({'detail': 'You do not have access to this project.'}, status=status.HTTP_403_FORBIDDEN)

        ir = build_ir_for_project(project_id)
        return Response(ir, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='ir/validate')
    def ir_validate(self, request):
        """
        POST /api/generator/ir/validate/

        Body: a full IR dict (as returned by /ir/).
        Returns a list of validation errors/warnings.
        """
        if not isinstance(request.data, dict):
            return Response(
                {'detail': 'Request body must be an IR object.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        errors = validate_ir(request.data)
        return Response({
            'valid':  len(errors) == 0,
            'errors': errors,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='preview')
    def preview(self, request):
        """
        POST /api/generator/preview/

        Minimal preview: returns a stub code snippet for the requested component.
        """
        serializer = CodeGenerationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        name = data['name']
        language = data.get('language', 'python')
        content = f'# {name} — generated {language} stub\n\n"""Placeholder for {name}."""\n'

        return Response({'name': name, 'language': language, 'content': content})
