import io
from pathlib import PurePosixPath
import zipfile

from django.db import transaction
from django.http import HttpResponse
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from projects.models import Project
from projects.activity import log_project_activity
from projects.permissions import assert_project_write_access, has_project_access

from .codegen import generate_files_for_project, generate_named_preview
from .ir import build_ir_for_project
from .models import GeneratedFile
from .scaffold import _component_name
from .serializers import (
    CodeGenerationSerializer,
    GenerateRequestSerializer,
    GeneratedFileSerializer,
    GeneratedFileSummarySerializer,
    IRRequestSerializer,
)
from .validators import validate_ir


def _get_project_for_user(project_id, user):
    """Return (project, error_response). error_response is None on success."""
    try:
        project = Project.objects.get(id=project_id)
    except Project.DoesNotExist:
        return None, Response({'detail': 'Project not found.'}, status=status.HTTP_404_NOT_FOUND)

    if not has_project_access(project, user):
        return None, Response({'detail': 'You do not have access to this project.'}, status=status.HTTP_403_FORBIDDEN)

    return project, None


class GeneratorViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = GenerateRequestSerializer

    @extend_schema(tags=['generator'], parameters=[IRRequestSerializer], responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=['get'], url_path='ir')
    def ir(self, request):
        """
        GET /api/generator/ir/?project_id=<id>

        Returns the complete Intermediate Representation for a project.
        The caller must be the project owner or a member.
        """
        serializer = IRRequestSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        project, error = _get_project_for_user(serializer.validated_data['project_id'], request.user)
        if error:
            return error

        ir = build_ir_for_project(project.id)
        return Response(ir, status=status.HTTP_200_OK)

    @extend_schema(tags=['generator'], request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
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
        blocking_errors = [issue for issue in errors if issue.get('level') == 'error']
        return Response({
            'valid': len(blocking_errors) == 0,
            'errors': errors,
        }, status=status.HTTP_200_OK)

    @extend_schema(tags=['generator'], request=CodeGenerationSerializer, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=['post'], url_path='preview')
    def preview(self, request):
        """
        POST /api/generator/preview/

        Returns a syntactically valid extension-point preview for the requested component.
        """
        serializer = CodeGenerationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        name = data['name']
        language = data.get('language', 'python')
        content = generate_named_preview(name, language)

        return Response({'name': name, 'language': language, 'content': content})

    @extend_schema(tags=['generator'], responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=['get'], url_path='page-preview')
    def page_preview(self, request):
        project, error = _get_project_for_user(request.query_params.get('project_id'), request.user)
        if error:
            return error
        try:
            page_id = int(request.query_params.get('page_id', ''))
        except (TypeError, ValueError):
            return Response({'detail': 'page_id must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
        ir = build_ir_for_project(project.id)
        page = next((item for item in ir.get('pages', []) if item.get('id') == page_id), None)
        if page is None:
            return Response({'detail': 'Page not found in this project.'}, status=status.HTTP_404_NOT_FOUND)
        path = f"src/pages/{_component_name(page['name'])}.tsx"
        generated = generate_files_for_project(ir)
        preview = next((item for item in generated if item['root'] == 'frontend' and item['path'] == path), None)
        if preview is None:
            return Response({'detail': 'Unable to render this page preview.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'path': preview['path'], 'content': preview['content']})

    @extend_schema(tags=['generator'], request=GenerateRequestSerializer, responses={201: GeneratedFileSummarySerializer(many=True)})
    @action(detail=False, methods=['post'], url_path='generate')
    def generate(self, request):
        """
        POST /api/generator/generate/

        Body: {"project_id": <id>}

        Builds the project's IR, validates it, generates a Django backend
        (models, serializers, viewsets, urls, admin registration, and basic
        tests, grouped per app_label) plus a React/TypeScript frontend (an
        axios API client and a basic table component per model), and
        persists them as GeneratedFile rows — replacing any files previously
        generated for this project. Returns the resulting file tree (without
        content; fetch via /files/<id>/).
        """
        serializer = GenerateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        project, error = _get_project_for_user(serializer.validated_data['project_id'], request.user)
        if error:
            return error

        assert_project_write_access(project, request.user)

        ir = build_ir_for_project(project.id)
        if not ir.get('models'):
            return Response(
                {'detail': 'This project has no models defined yet — nothing to generate.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        errors = validate_ir(ir)
        blocking_errors = [issue for issue in errors if issue.get('level') == 'error']
        if blocking_errors:
            return Response({'detail': 'The project IR failed validation.', 'errors': errors},
                             status=status.HTTP_400_BAD_REQUEST)

        generated = generate_files_for_project(ir)

        with transaction.atomic():
            GeneratedFile.objects.filter(project=project).delete()
            files = GeneratedFile.objects.bulk_create([
                GeneratedFile(
                    project=project,
                    root=item['root'],
                    app_label=item['app_label'],
                    category=item['category'],
                    path=item['path'],
                    content=item['content'],
                )
                for item in generated
            ])

        log_project_activity(
            project,
            request.user,
            'generated',
            f'Generated {len(files)} project files',
            {'file_count': len(files)},
            object_type='generator',
            object_id=project.id,
            target_name=project.name,
        )

        return Response(
            GeneratedFileSummarySerializer(files, many=True).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(tags=['generator'], parameters=[IRRequestSerializer], responses=GeneratedFileSummarySerializer(many=True))
    @action(detail=False, methods=['get'], url_path='files')
    def files(self, request):
        """
        GET /api/generator/files/?project_id=<id>

        Lists the most recently generated files for a project (file-tree view,
        no content — fetch a single file's content via /files/<id>/).
        """
        serializer = IRRequestSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        project, error = _get_project_for_user(serializer.validated_data['project_id'], request.user)
        if error:
            return error

        queryset = GeneratedFile.objects.filter(project=project).order_by('root', 'path')
        return Response(GeneratedFileSummarySerializer(queryset, many=True).data)

    @extend_schema(tags=['generator'], responses=GeneratedFileSerializer)
    @action(detail=False, methods=['get'], url_path=r'files/(?P<file_id>\d+)')
    def file_detail(self, request, file_id=None):
        """GET /api/generator/files/<file_id>/ — full content of one generated file."""
        try:
            generated_file = GeneratedFile.objects.select_related('project').get(id=file_id)
        except GeneratedFile.DoesNotExist:
            return Response({'detail': 'Generated file not found.'}, status=status.HTTP_404_NOT_FOUND)

        _, error = _get_project_for_user(generated_file.project_id, request.user)
        if error:
            return error

        return Response(GeneratedFileSerializer(generated_file).data)

    @extend_schema(tags=['generator'], parameters=[IRRequestSerializer], responses={(200, 'application/zip'): OpenApiTypes.BINARY})
    @action(detail=False, methods=['get'], url_path='export')
    def export(self, request):
        """
        GET /api/generator/export/?project_id=<id>

        Downloads all previously generated files for a project as a zip
        ("export package"). Run /generate/ first if no files exist yet.

        The package is laid out as:
          backend/<app_label>/{models,serializers,views,urls,admin,tests}.py
          frontend/src/services/<model>.api.ts      (axios API client per model)
          frontend/src/components/<Model>Table.tsx  (basic React table per model)
          docs/README.md                            (generated app/file index + integration steps)
        """
        serializer = IRRequestSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        project, error = _get_project_for_user(serializer.validated_data['project_id'], request.user)
        if error:
            return error

        queryset = GeneratedFile.objects.filter(project=project).order_by('root', 'path')
        if not queryset.exists():
            return Response(
                {'detail': 'No generated files for this project yet. Run /generate/ first.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as archive:
            for folder in ('backend/', 'frontend/', 'docs/'):
                archive.writestr(folder, '')

            for generated_file in queryset:
                relative_path = PurePosixPath(generated_file.path)
                if relative_path.is_absolute() or '..' in relative_path.parts:
                    return Response(
                        {'detail': f'Unsafe generated path: {generated_file.path}'},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    )
                archive.writestr(f'{generated_file.root}/{relative_path.as_posix()}', generated_file.content)

        response = HttpResponse(buffer.getvalue(), content_type='application/zip')
        response['Content-Disposition'] = f'attachment; filename="{project.slug}-generated.zip"'
        log_project_activity(
            project,
            request.user,
            'exported',
            f'Exported {queryset.count()} generated files',
            {'file_count': queryset.count(), 'filename': f'{project.slug}-generated.zip'},
            object_type='generator',
            object_id=project.id,
            target_name=project.name,
        )
        return response
