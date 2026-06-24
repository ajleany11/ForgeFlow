from django.conf import settings
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.db import models


class Comment(models.Model):
    """
    A comment attachable to any commentable resource (Task, ModelDefinition,
    RouteDefinition, Page, PageComponent, CanvasState, Workflow, ApiEndpoint)
    via a generic FK, so one table backs comment threads on every design
    entity instead of duplicating a comments table per app.

    'project' is denormalized from the target entity at creation time (see
    comments/serializers.py COMMENTABLE_MODELS) so access control and
    project-scoped listing don't need per-entity-type logic at query time.
    """

    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE, related_name='comments')
    object_id = models.PositiveIntegerField()
    content_object = GenericForeignKey('content_type', 'object_id')

    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='comments')
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='comments'
    )
    parent = models.ForeignKey(
        'self', on_delete=models.CASCADE, null=True, blank=True, related_name='replies'
    )
    body = models.TextField()
    edited = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['content_type', 'object_id']),
        ]
        verbose_name = 'comment'
        verbose_name_plural = 'comments'

    def __str__(self):
        author_name = self.author.username if self.author else 'deleted user'
        return f"{author_name} on {self.content_type}:{self.object_id}"
