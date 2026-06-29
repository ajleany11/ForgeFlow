from django.conf import settings
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.db import models


class DiscussionThread(models.Model):
    TARGET_TYPES = [
        ('project', 'Project'),
        ('task', 'Task'),
        ('model', 'Model'),
        ('page', 'Page'),
        ('workflow', 'Workflow'),
        ('endpoint', 'Endpoint'),
    ]
    STATUS_CHOICES = [
        ('open', 'Open'),
        ('resolved', 'Resolved'),
    ]

    project = models.ForeignKey(
        'projects.Project', on_delete=models.CASCADE, related_name='discussion_threads'
    )
    title = models.CharField(max_length=200)
    target_type = models.CharField(max_length=20, choices=TARGET_TYPES, default='project')
    target_object_id = models.CharField(max_length=255, null=True, blank=True)
    target_label = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='open')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='discussion_threads',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-updated_at']
        indexes = [
            models.Index(fields=['project', 'status', '-updated_at']),
        ]

    def __str__(self):
        return self.title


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

    content_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        related_name='comments',
        null=True,
        blank=True,
    )
    object_id = models.PositiveIntegerField(null=True, blank=True)
    content_object = GenericForeignKey('content_type', 'object_id')

    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='comments')
    thread = models.ForeignKey(
        DiscussionThread,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='discussion_comments',
    )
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
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(thread__isnull=False, content_type__isnull=True, object_id__isnull=True)
                    | models.Q(thread__isnull=True, content_type__isnull=False, object_id__isnull=False)
                ),
                name='comment_has_exactly_one_target',
            ),
        ]
        verbose_name = 'comment'
        verbose_name_plural = 'comments'

    def __str__(self):
        author_name = self.author.username if self.author else 'deleted user'
        if self.thread_id:
            return f"{author_name} on discussion:{self.thread_id}"
        return f"{author_name} on {self.content_type}:{self.object_id}"
