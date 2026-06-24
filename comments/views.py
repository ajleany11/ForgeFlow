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
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Comment
from .serializers import COMMENTABLE_MODELS, CommentSerializer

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
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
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

    def get(self, request):
        return Response({
            'entity_types': [
                {'value': key, 'label': ENTITY_TYPE_LABELS.get(key, key)}
                for key in COMMENTABLE_MODELS
            ]
        }, status=status.HTTP_200_OK)
