"""
comments/views.py

A single flat, polymorphic CRUD surface for comments on any commentable
entity (see COMMENTABLE_MODELS in serializers.py), rather than duplicating a
nested /comments/ action under every app (tasks, models, pages, workflows,
canvases, endpoints).

Endpoints
---------
GET    /api/comments/?entity_type=<key>&entity_id=<id>   — list comments for one entity (flat; reconstruct
                                                             threads client-side via each comment's 'parent')
GET    /api/comments/?project=<id>                       — list all comments across a project
POST   /api/comments/                                     — create (body: entity_type, entity_id, body, parent?)
GET    /api/comments/{id}/                                — retrieve
PATCH  /api/comments/{id}/                                — edit body (author only)
DELETE /api/comments/{id}/                                 — delete (author or project owner)
GET    /api/comments/entity-types/                        — list valid entity_type keys for the frontend

Security
--------
get_queryset() scopes to projects the user created or is a member of.
perform_create() injects author=request.user; entity/project resolution and
access-checking happens in CommentSerializer.validate().
"""

from django.contrib.contenttypes.models import ContentType
from django.db import models as db_models
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from projects.activity import log_project_activity
from projects.models import Project
from projects.permissions import assert_project_write_access

from .models import Comment, DiscussionThread
from .serializers import (
    COMMENTABLE_MODELS,
    CommentSerializer,
    DiscussionCommentSerializer,
    DiscussionStatusSerializer,
    DiscussionThreadSerializer,
)

ENTITY_TYPE_LABELS = {
    'task': 'Task',
    'model_definition': 'Model',
    'route_definition': 'Route',
    'page': 'Page',
    'page_component': 'Page Component',
    'canvas_state': 'Canvas',
    'workflow': 'Workflow',
    'api_endpoint': 'API Endpoint',
}


class CommentViewSet(viewsets.ModelViewSet):
    """CRUD ViewSet for Comment records, filterable by target entity or by project."""

    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Comment.objects.select_related('author', 'content_type').filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user),
            thread__isnull=True,
        ).distinct()

        project_id = self.request.query_params.get('project')
        if project_id:
            qs = qs.filter(project_id=project_id)

        entity_type = self.request.query_params.get('entity_type')
        entity_id = self.request.query_params.get('entity_id')
        if entity_type and entity_id:
            model = COMMENTABLE_MODELS.get(entity_type)
            if model is None:
                return qs.none()
            content_type = ContentType.objects.get_for_model(model)
            qs = qs.filter(content_type=content_type, object_id=entity_id)

        return qs

    def perform_create(self, serializer):
        """'project' and 'content_type'/'object_id' are already resolved in validate(); inject the author here."""
        serializer.save(author=self.request.user)

    def perform_update(self, serializer):
        """Only the original author may edit a comment's body."""
        comment = serializer.instance
        if comment.author_id != self.request.user.id:
            raise PermissionDenied('Only the comment author can edit this comment.')
        serializer.save(edited=True)

    def perform_destroy(self, instance):
        """The author or the project's creator (owner) may delete a comment."""
        user = self.request.user
        if instance.author_id != user.id and instance.project.created_by_id != user.id:
            raise PermissionDenied('Only the comment author or the project owner can delete this comment.')
        instance.delete()


class CommentEntityTypesView(APIView):
    """GET /api/comments/entity-types/ — list of valid entity_type keys + display labels."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['comments'], responses=OpenApiTypes.OBJECT)
    def get(self, request):
        return Response({
            'entity_types': [
                {'value': key, 'label': ENTITY_TYPE_LABELS.get(key, key)}
                for key in COMMENTABLE_MODELS
            ]
        }, status=status.HTTP_200_OK)


def get_accessible_project(request, project_id):
    return get_object_or_404(
        Project.objects.filter(
            db_models.Q(created_by=request.user) | db_models.Q(members__user=request.user)
        ).distinct(),
        pk=project_id,
    )


def get_discussion_queryset(project):
    latest_comments = Comment.objects.filter(thread=db_models.OuterRef('pk')).order_by('-created_at')
    return (
        DiscussionThread.objects.filter(project=project)
        .select_related('created_by')
        .annotate(
            comment_count=db_models.Count('discussion_comments'),
            latest_comment_body=db_models.Subquery(latest_comments.values('body')[:1]),
        )
        .order_by('-updated_at')
    )


class DiscussionThreadListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['comments'], responses=DiscussionThreadSerializer(many=True))
    def get(self, request, project_id):
        project = get_accessible_project(request, project_id)
        serializer = DiscussionThreadSerializer(
            get_discussion_queryset(project),
            many=True,
            context={'request': request, 'project': project},
        )
        return Response(serializer.data)

    @extend_schema(tags=['comments'], request=DiscussionThreadSerializer, responses={201: DiscussionThreadSerializer})
    def post(self, request, project_id):
        project = get_accessible_project(request, project_id)
        serializer = DiscussionThreadSerializer(
            data=request.data,
            context={'request': request, 'project': project},
        )
        serializer.is_valid(raise_exception=True)
        thread = serializer.save()
        log_project_activity(
            project,
            request.user,
            'created',
            f'Created discussion: {thread.title}',
            {'discussion_thread_id': thread.id, 'target_type': thread.target_type},
            object_type='discussion',
            object_id=thread.id,
            target_name=thread.title,
        )
        created_thread = get_discussion_queryset(project).get(pk=thread.pk)
        return Response(
            DiscussionThreadSerializer(created_thread, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class DiscussionThreadDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_thread(self, request, project_id, thread_id):
        project = get_accessible_project(request, project_id)
        thread = get_object_or_404(get_discussion_queryset(project), pk=thread_id)
        return project, thread

    @extend_schema(tags=['comments'], responses=DiscussionThreadSerializer)
    def get(self, request, project_id, thread_id):
        _, thread = self._get_thread(request, project_id, thread_id)
        return Response(DiscussionThreadSerializer(thread, context={'request': request}).data)

    @extend_schema(tags=['comments'], request=DiscussionStatusSerializer, responses=DiscussionThreadSerializer)
    def patch(self, request, project_id, thread_id):
        project, thread = self._get_thread(request, project_id, thread_id)
        assert_project_write_access(project, request.user)
        unexpected_fields = set(request.data.keys()) - {'status'}
        if unexpected_fields:
            return Response(
                {'detail': 'Only discussion status can be updated.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = DiscussionStatusSerializer(thread, data=request.data)
        serializer.is_valid(raise_exception=True)
        next_status = serializer.validated_data['status']
        if next_status == thread.status:
            return Response(DiscussionThreadSerializer(thread, context={'request': request}).data)

        thread.status = next_status
        thread.resolved_at = timezone.now() if next_status == 'resolved' else None
        thread.save(update_fields=['status', 'resolved_at', 'updated_at'])
        action = 'Resolved' if next_status == 'resolved' else 'Reopened'
        log_project_activity(
            project,
            request.user,
            'updated',
            f'{action} discussion: {thread.title}',
            {'discussion_thread_id': thread.id, 'status': next_status},
            object_type='discussion',
            object_id=thread.id,
            target_name=thread.title,
        )
        refreshed_thread = get_discussion_queryset(project).get(pk=thread.pk)
        return Response(
            DiscussionThreadSerializer(refreshed_thread, context={'request': request}).data
        )


class DiscussionCommentListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_thread(self, request, project_id, thread_id):
        project = get_accessible_project(request, project_id)
        thread = get_object_or_404(DiscussionThread.objects.filter(project=project), pk=thread_id)
        return project, thread

    @extend_schema(tags=['comments'], responses=DiscussionCommentSerializer(many=True))
    def get(self, request, project_id, thread_id):
        _, thread = self._get_thread(request, project_id, thread_id)
        comments = thread.discussion_comments.select_related('author').order_by('created_at')
        return Response(DiscussionCommentSerializer(comments, many=True).data)

    @extend_schema(tags=['comments'], request=DiscussionCommentSerializer, responses={201: DiscussionCommentSerializer})
    def post(self, request, project_id, thread_id):
        project, thread = self._get_thread(request, project_id, thread_id)
        serializer = DiscussionCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(
            thread=thread,
            project=project,
            author=request.user,
        )
        DiscussionThread.objects.filter(pk=thread.pk).update(updated_at=timezone.now())
        log_project_activity(
            project,
            request.user,
            'commented',
            f'Commented on discussion: {thread.title}',
            {'discussion_thread_id': thread.id, 'comment_id': comment.id},
            object_type='comment',
            object_id=comment.id,
            target_name=thread.title,
        )
        return Response(
            DiscussionCommentSerializer(comment).data,
            status=status.HTTP_201_CREATED,
        )
