"""
comments/serializers.py

Comments attach to a "commentable" entity via entity_type (a short string key,
not the raw Django app_label/model name) + entity_id. COMMENTABLE_MODELS is the
allowlist of what can be commented on — resolving directly off ContentType
would let a client attach a comment to literally any model in the project
(e.g. User, ProjectMember), so the mapping is intentionally explicit.

ENTITY_PROJECT_RESOLVERS knows how to walk from each entity type to the
Project it belongs to, since that FK lives in a different place (or is
nullable with a fallback) on every model.
"""

from django.contrib.contenttypes.models import ContentType
from django.db import transaction
from rest_framework import serializers

from api_designer.models import ApiEndpoint
from designer.models import CanvasState
from models_routing.models import ModelDefinition, RouteDefinition
from projects.models import Task
from projects.permissions import has_project_access
from ui_builder.models import Page, PageComponent
from workflows.models import Workflow

from .models import Comment, DiscussionThread

COMMENTABLE_MODELS = {
    'task': Task,
    'model_definition': ModelDefinition,
    'route_definition': RouteDefinition,
    'page': Page,
    'page_component': PageComponent,
    'canvas_state': CanvasState,
    'workflow': Workflow,
    'api_endpoint': ApiEndpoint,
}

ENTITY_PROJECT_RESOLVERS = {
    'task': lambda obj: obj.project,
    'model_definition': lambda obj: obj.project,
    'route_definition': lambda obj: obj.project or obj.model.project,
    'page': lambda obj: obj.project,
    'page_component': lambda obj: obj.page.project,
    'canvas_state': lambda obj: obj.project,
    'workflow': lambda obj: obj.project,
    'api_endpoint': lambda obj: obj.project or (obj.route_definition.project if obj.route_definition else None),
}


def resolve_entity_project(entity_type, entity):
    """Return the Project an entity belongs to, or None if it can't be resolved (e.g. an orphaned global record)."""
    return ENTITY_PROJECT_RESOLVERS[entity_type](entity)


class CommentSerializer(serializers.ModelSerializer):
    """
    Serializes a Comment.

    Write-only input fields
    ------------------------
    entity_type — one of COMMENTABLE_MODELS keys (e.g. 'task', 'workflow').
    entity_id   — PK of the target entity; combined with entity_type to
                  resolve content_type/object_id/project in validate().
                  Required on create; ignored on update (a comment's target
                  never changes after creation).

    Read-only computed fields
    --------------------------
    entity_type      — same key, surfaced back so the frontend doesn't have
                        to keep a ContentType-id -> key mapping of its own.
    entity_id        — object_id, surfaced under the friendlier name.
    author_username  — username of the comment's author.
    author_full_name — full name of the comment's author.
    reply_count      — number of direct replies to this comment.

    Writable fields
    ---------------
    body   — comment text; required, non-blank.
    parent — PK of another Comment on the SAME entity to reply to (optional).

    Note: 'project' and 'author' are not exposed as writable fields — both
    are derived/injected server-side (project from the resolved entity,
    author from request.user) so a client can't spoof either.
    """

    entity_type = serializers.ChoiceField(choices=list(COMMENTABLE_MODELS.keys()), write_only=True, required=False)
    entity_id = serializers.IntegerField(write_only=True, required=False)
    author_username = serializers.CharField(source='author.username', read_only=True, default=None)
    author_full_name = serializers.CharField(source='author.get_full_name', read_only=True, default=None)
    reply_count = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            'id',
            'entity_type',
            'entity_id',
            'project',
            'author',
            'author_username',
            'author_full_name',
            'parent',
            'body',
            'edited',
            'reply_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'project', 'author', 'edited', 'created_at', 'updated_at']

    def get_reply_count(self, obj) -> int:
        return obj.replies.count()

    def to_representation(self, instance):
        """Surface the entity_type key (derived from content_type) and entity_id on read, since those fields are write_only for input."""
        data = super().to_representation(instance)
        entity_type = next(
            (key for key, model in COMMENTABLE_MODELS.items()
             if ContentType.objects.get_for_model(model) == instance.content_type),
            None,
        )
        data['entity_type'] = entity_type
        data['entity_id'] = instance.object_id
        return data

    def validate_body(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Comment body cannot be empty.")
        return value

    def validate(self, attrs):
        request = self.context.get('request')

        if self.instance is None:
            # Create: entity_type/entity_id are required and must resolve to
            # a real object the requesting user can access.
            entity_type = attrs.pop('entity_type', None)
            entity_id = attrs.pop('entity_id', None)
            if not entity_type or not entity_id:
                raise serializers.ValidationError(
                    {'entity_type': 'entity_type and entity_id are required.'}
                )

            model = COMMENTABLE_MODELS[entity_type]
            try:
                entity = model.objects.get(pk=entity_id)
            except model.DoesNotExist:
                raise serializers.ValidationError(
                    {'entity_id': f'No {entity_type} with id {entity_id} exists.'}
                )

            project = resolve_entity_project(entity_type, entity)
            if project is None:
                raise serializers.ValidationError(
                    {'entity_id': 'This entity has no associated project and cannot be commented on.'}
                )
            if not has_project_access(project, request.user):
                raise serializers.ValidationError(
                    {'entity_id': 'You do not have access to this entity.'}
                )

            attrs['content_type'] = ContentType.objects.get_for_model(model)
            attrs['object_id'] = entity_id
            attrs['project'] = project
        else:
            # Update: entity_type/entity_id are not accepted — a comment's
            # target is immutable after creation.
            attrs.pop('entity_type', None)
            attrs.pop('entity_id', None)

        # A reply's parent must be another comment on the exact same entity —
        # otherwise a reply could be attached under a comment thread on a
        # different (possibly inaccessible) entity.
        parent = attrs.get('parent')
        if parent:
            content_type = attrs.get('content_type', self.instance.content_type if self.instance else None)
            object_id = attrs.get('object_id', self.instance.object_id if self.instance else None)
            if parent.content_type_id != content_type.id or parent.object_id != object_id:
                raise serializers.ValidationError(
                    {'parent': 'parent must be a comment on the same entity.'}
                )

        return attrs


class DiscussionThreadSerializer(serializers.ModelSerializer):
    body = serializers.CharField(write_only=True, trim_whitespace=True)
    created_by_username = serializers.CharField(
        source='created_by.username', read_only=True, default=None
    )
    created_by_full_name = serializers.CharField(
        source='created_by.get_full_name', read_only=True, default=None
    )
    comment_count = serializers.SerializerMethodField()
    latest_comment_body = serializers.SerializerMethodField()

    class Meta:
        model = DiscussionThread
        fields = [
            'id',
            'project',
            'title',
            'target_type',
            'target_object_id',
            'target_label',
            'status',
            'created_by',
            'created_by_username',
            'created_by_full_name',
            'body',
            'comment_count',
            'latest_comment_body',
            'created_at',
            'updated_at',
            'resolved_at',
        ]
        read_only_fields = [
            'id',
            'project',
            'status',
            'created_by',
            'comment_count',
            'latest_comment_body',
            'created_at',
            'updated_at',
            'resolved_at',
        ]

    def get_comment_count(self, obj) -> int:
        annotated_count = getattr(obj, 'comment_count', None)
        if annotated_count is not None:
            return annotated_count
        return obj.discussion_comments.count()

    def get_latest_comment_body(self, obj) -> str | None:
        if hasattr(obj, 'latest_comment_body'):
            return obj.latest_comment_body
        latest = obj.discussion_comments.order_by('-created_at').first()
        return latest.body if latest else ''

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Discussion title cannot be empty.')
        return value

    def validate_body(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('First message cannot be empty.')
        return value

    def validate_target_object_id(self, value):
        if value is None:
            return None
        value = value.strip()
        return value or None

    def validate_target_label(self, value):
        return value.strip()

    def create(self, validated_data):
        body = validated_data.pop('body')
        project = self.context['project']
        user = self.context['request'].user
        with transaction.atomic():
            thread = DiscussionThread.objects.create(
                project=project,
                created_by=user,
                **validated_data,
            )
            Comment.objects.create(
                thread=thread,
                project=project,
                author=user,
                body=body,
            )
        return thread


class DiscussionStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiscussionThread
        fields = ['status']


class DiscussionCommentSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True, default=None)
    author_full_name = serializers.CharField(source='author.get_full_name', read_only=True, default=None)

    class Meta:
        model = Comment
        fields = [
            'id',
            'thread',
            'author',
            'author_username',
            'author_full_name',
            'body',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'thread',
            'author',
            'created_at',
            'updated_at',
        ]

    def validate_body(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Comment body cannot be empty.')
        return value
