"""
projects/serializers.py

Serializers for the Projects app — managing projects, membership, tasks,
milestones, sprints, timeline events, graph changes, and activities.

Classes
-------
ProjectSerializer       — project name, slug, settings; created_by is read-only.
ProjectMemberSerializer — project membership with computed initials and avatar color.
TaskSerializer          — task with status/priority display labels; project read-only.
MilestoneSerializer     — milestone with percent range validation; project read-only.
SprintSerializer        — sprint with date range; project read-only.
TimelineEventSerializer — timeline row with label/start/width/color; project read-only.
GraphChangeSerializer   — a recorded architecture graph change; project read-only.
ActivitySerializer      — an activity log entry; project and user are read-only.

Note on read-only 'project' and 'user' fields
----------------------------------------------
These are marked read_only so DRF's serializer accepts POST/PATCH bodies
that omit them.  The view injects the correct value via serializer.save(project=...,
user=...) after validating membership, which is the standard DRF pattern for
nested/scoped resources.
"""

from django.contrib.auth import get_user_model
from django.utils.text import slugify
from rest_framework import serializers

from .models import (
    Activity,
    GraphChange,
    Milestone,
    Project,
    ProjectInvitation,
    ProjectMember,
    Sprint,
    Task,
    TimelineEvent,
)

User = get_user_model()


class ProjectSerializer(serializers.ModelSerializer):
    """
    Serializes a Project — the top-level container for all ForgeFlow resources.

    Read-only computed fields
    -------------------------
    created_by          — PK of the user who created the project; set on create,
                          never changeable.
    created_by_username — username of the creator.

    Writable fields
    ---------------
    name        — project display name.
    slug        — URL-safe identifier; used to look up projects in query params
                  and dashboard routes.  Optional on input: if omitted or blank,
                  it is auto-generated from 'name' (see validate()) so a
                  create form only needs to collect a name.
    description — optional text description.
    settings    — JSON dict for project-level configuration (progress overrides,
                  estimated completion date, last build label, etc.).
    """

    created_by = serializers.PrimaryKeyRelatedField(read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)
    slug = serializers.SlugField(required=False, allow_blank=True)

    class Meta:
        model = Project
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'created_by',
            'created_by_username',
            'settings',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def _unique_slug(self, base):
        """Append -2, -3, ... to base until it no longer collides with an existing project."""
        base = slugify(base) or 'project'
        candidate = base
        suffix = 2
        qs = Project.objects.all()
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        while qs.filter(slug=candidate).exists():
            candidate = f'{base}-{suffix}'
            suffix += 1
        return candidate

    def validate(self, attrs):
        """
        Auto-generate a unique slug from 'name' whenever slug is omitted or blank.

        Covers create (slug never sent) and update (slug explicitly cleared).
        An explicitly-provided, non-blank slug is still checked for uniqueness
        here too, since the field is no longer required=True and so loses
        DRF's automatic UniqueValidator.
        """
        slug_provided = 'slug' in attrs
        slug = attrs.get('slug', '').strip()
        if (slug_provided and not slug) or (not slug_provided and self.instance is None):
            name = attrs.get('name') or (self.instance.name if self.instance else '')
            attrs['slug'] = self._unique_slug(name)
        elif slug:
            qs = Project.objects.filter(slug=slug)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({'slug': f'A project with slug "{slug}" already exists.'})
            attrs['slug'] = slug
        return attrs


PROJECT_SETTINGS_DEFAULTS = {
    'backend_target': 'Django',
    'django_version': '6.0.6',
    'frontend_framework': 'React TypeScript',
    'api_style': 'Django REST Framework',
    'database_target': 'SQLite/PostgreSQL-compatible',
}

ENVIRONMENT_KEYS = ('development', 'staging', 'production')


class ProjectEnvironmentSerializer(serializers.Serializer):
    """Editable metadata for one fixed project environment."""

    url = serializers.URLField(required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True, max_length=500)

    def validate_url(self, value):
        if value and not value.lower().startswith(('http://', 'https://')):
            raise serializers.ValidationError('Enter a valid HTTP or HTTPS URL.')
        return value


class ProjectEnvironmentsSerializer(serializers.Serializer):
    """The fixed MVP environment slots exposed by Project Settings."""

    development = ProjectEnvironmentSerializer(required=False)
    staging = ProjectEnvironmentSerializer(required=False)
    production = ProjectEnvironmentSerializer(required=False)


class ProjectSettingsSerializer(serializers.Serializer):
    """Typed view over Project fields and the project.settings JSON object."""

    project = serializers.IntegerField(read_only=True)
    name = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True)
    backend_target = serializers.CharField(max_length=100)
    django_version = serializers.CharField(max_length=50)
    frontend_framework = serializers.CharField(max_length=100)
    api_style = serializers.CharField(max_length=100)
    database_target = serializers.CharField(max_length=100)
    start_date = serializers.DateField(required=False, allow_null=True)
    target_end_date = serializers.DateField(required=False, allow_null=True)
    environments = ProjectEnvironmentsSerializer(required=False)
    updated_at = serializers.DateTimeField(read_only=True)

    settings_fields = [
        'backend_target',
        'django_version',
        'frontend_framework',
        'api_style',
        'database_target',
        'start_date',
        'target_end_date',
        'environments',
    ]

    def to_representation(self, instance):
        settings = instance.settings or {}
        saved_environments = settings.get('environments') or {}
        environments = {
            key: {
                'url': (saved_environments.get(key) or {}).get('url', ''),
                'description': (saved_environments.get(key) or {}).get('description', ''),
            }
            for key in ENVIRONMENT_KEYS
        }
        return {
            'project': instance.id,
            'name': instance.name,
            'description': instance.description,
            **{
                key: settings.get(key, default)
                for key, default in PROJECT_SETTINGS_DEFAULTS.items()
            },
            'start_date': settings.get('start_date') or None,
            'target_end_date': settings.get('target_end_date') or None,
            'environments': environments,
            'updated_at': self.fields['updated_at'].to_representation(instance.updated_at),
        }

    def validate(self, attrs):
        current_settings = self.instance.settings if self.instance else {}
        start_date = attrs.get('start_date', current_settings.get('start_date'))
        target_end_date = attrs.get('target_end_date', current_settings.get('target_end_date'))
        if start_date and target_end_date and str(target_end_date) < str(start_date):
            raise serializers.ValidationError({
                'target_end_date': 'Target end date must be on or after the start date.'
            })
        return attrs

    def update(self, instance, validated_data):
        settings = dict(instance.settings or {})
        if 'name' in validated_data:
            instance.name = validated_data.pop('name')
        if 'description' in validated_data:
            instance.description = validated_data.pop('description')

        for field in self.settings_fields:
            if field not in validated_data:
                continue
            value = validated_data[field]
            settings[field] = value.isoformat() if hasattr(value, 'isoformat') else value

        instance.settings = settings
        instance.save(update_fields=['name', 'description', 'settings', 'updated_at'])
        return instance


class ProjectMemberSerializer(serializers.ModelSerializer):
    """
    Serializes a ProjectMember — a user's membership record within a project.

    Read-only computed fields
    -------------------------
    username  — member's username.
    email     — member's email address.
    full_name — member's full name (first + last via get_full_name()).
    initials  — 1-2 character initials derived from full_name or username;
                used for avatar display in the UI.
    color     — deterministic hex color derived from the member's display name
                by hashing against COLOR_PALETTE in views.py; ensures
                consistent avatar colors across sessions.

    Writable fields
    ---------------
    user    — FK to User.
    project — FK to Project.
    role    — membership role string ('owner', 'developer', 'reviewer').
    """

    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    full_name = serializers.CharField(source='user.get_full_name', read_only=True)
    initials = serializers.SerializerMethodField()
    color = serializers.SerializerMethodField()
    user_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = ProjectMember
        fields = [
            'id',
            'user',
            'user_id',
            'username',
            'email',
            'full_name',
            'initials',
            'color',
            'project',
            'role',
            'joined_at',
            'updated_at',
        ]
        # 'project' is read-only: the view always injects it from the URL parameter.
        # Leaving it writable would allow a PATCH body to reassign the member to
        # an arbitrary project without an ownership check (IDOR).
        read_only_fields = ['id', 'project', 'joined_at', 'updated_at']

    def get_initials(self, obj):
        """Derive 1-2 character initials from full_name or fall back to username."""
        full_name = obj.user.get_full_name()
        if full_name:
            parts = full_name.split()
            if len(parts) >= 2:
                return (parts[0][0] + parts[1][0]).upper()
            return full_name[:2].upper()
        return obj.user.username[:2].upper()

    def get_color(self, obj):
        """Return the deterministic avatar color for this member."""
        from .views import get_color_for_value
        value = obj.user.get_full_name() or obj.user.username
        return get_color_for_value(value)


class ProjectInvitationSerializer(serializers.ModelSerializer):
    """Serializes a pending/resolved invite to join a project."""

    project_name = serializers.CharField(source='project.name', read_only=True)
    invited_username = serializers.CharField(source='invited_user.username', read_only=True)
    invited_email = serializers.CharField(source='invited_user.email', read_only=True)
    invited_by_username = serializers.CharField(source='invited_by.username', read_only=True, default=None)
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = ProjectInvitation
        fields = [
            'id',
            'project',
            'project_name',
            'invited_user',
            'invited_username',
            'invited_email',
            'invited_by',
            'invited_by_username',
            'role',
            'role_display',
            'status',
            'status_display',
            'created_at',
            'responded_at',
        ]
        read_only_fields = ['id', 'project', 'invited_user', 'invited_by', 'status', 'created_at', 'responded_at']


class TaskSerializer(serializers.ModelSerializer):
    """
    Serializes a Task — a unit of work within a project.

    Read-only computed fields
    -------------------------
    owner_name      — username of the assigned owner.
    owner_full_name — full name of the assigned owner.
    status_display  — human-readable label for the status choice.
    priority_display — human-readable label for the priority choice.

    Writable fields
    ---------------
    owner       — FK to User (optional; can be unassigned).
    sprint      — FK to Sprint (optional). Must belong to the same project as
                  the task — validated in ProjectViewSet._validate_task_sprint.
    title       — short task title.
    description — optional long description.
    status      — 'todo', 'in_progress', 'in_review', or 'done'.
    priority    — 'high', 'medium', or 'low'.
    estimate    — optional numeric effort estimate (e.g. story points or hours).
    labels      — list of free-form tag strings.
    due_date    — optional date.
    position    — integer ordering of this task within its status column on the
                  kanban board; managed by ProjectViewSet.kanban_move/kanban_reorder.

    Note: 'project' is read-only; the view injects it via serializer.save(project=project).
    The view also validates that the assigned 'owner' is a member of the project,
    and that 'sprint' (if set) belongs to the project, before saving (see
    ProjectViewSet._validate_task_owner / _validate_task_sprint).
    """

    owner_name = serializers.CharField(source='owner.username', read_only=True)
    owner_full_name = serializers.CharField(source='owner.get_full_name', read_only=True)
    sprint_name = serializers.CharField(source='sprint.name', read_only=True, default=None)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    priority_display = serializers.CharField(source='get_priority_display', read_only=True)

    class Meta:
        model = Task
        fields = [
            'id',
            'project',
            'owner',
            'owner_name',
            'owner_full_name',
            'sprint',
            'sprint_name',
            'title',
            'description',
            'status',
            'status_display',
            'priority',
            'priority_display',
            'estimate',
            'labels',
            'due_date',
            'position',
            'created_at',
            'updated_at',
        ]
        # 'position' is read-only here: it's only ever changed via the dedicated
        # kanban_move/kanban_reorder actions, which renumber a whole column
        # atomically. Allowing arbitrary PATCH writes would let a client set a
        # duplicate/out-of-range position and desync the column ordering.
        read_only_fields = ['id', 'project', 'position', 'created_at', 'updated_at']

    def validate_labels(self, value):
        """Normalise to a flat list of non-blank, stripped strings."""
        if not isinstance(value, list):
            raise serializers.ValidationError('labels must be a list of strings.')
        cleaned = []
        for item in value:
            if not isinstance(item, str):
                raise serializers.ValidationError('Each label must be a string.')
            text = item.strip()
            if text:
                cleaned.append(text)
        return cleaned


class MilestoneSerializer(serializers.ModelSerializer):
    """
    Serializes a Milestone — a named checkpoint with a completion percentage.

    Writable fields
    ---------------
    title     — milestone name.
    date      — target completion date.
    percent   — completion percentage (0–100); validated in validate_percent.
    tone      — UI color tone string (e.g. 'green', 'red', 'yellow').
    completed — boolean flag indicating whether the milestone has been reached.

    Note: 'project' is read-only; the view injects it via serializer.save(project=project).
    """

    class Meta:
        model = Milestone
        fields = [
            'id',
            'project',
            'title',
            'date',
            'percent',
            'tone',
            'completed',
        ]
        read_only_fields = ['id', 'project']

    def validate_percent(self, value):
        """Reject percent values outside the 0–100 range."""
        if not (0 <= value <= 100):
            raise serializers.ValidationError("percent must be between 0 and 100.")
        return value


class SprintSerializer(serializers.ModelSerializer):
    """
    Serializes a Sprint — a time-boxed iteration within a project.

    Writable fields
    ---------------
    name       — sprint name (e.g. 'Sprint 1', 'Q2 Planning').
    start_date — sprint start date.
    end_date   — sprint end date.
    progress   — integer 0–100 representing estimated sprint progress.

    Note: 'project' is read-only; the view injects it via serializer.save(project=project).
    """

    class Meta:
        model = Sprint
        fields = [
            'id',
            'project',
            'name',
            'start_date',
            'end_date',
            'progress',
        ]
        read_only_fields = ['id', 'project']


class TimelineEventSerializer(serializers.ModelSerializer):
    """
    Serializes a TimelineEvent — a horizontal bar entry in the project timeline.

    Writable fields
    ---------------
    label — display label for this event/phase.
    start — left offset of the bar as a percentage or pixel value.
    width — width of the bar as a percentage or pixel value.
    color — CSS color string for the bar background.

    Note: 'project' is read-only; the view injects it via serializer.save(project=project).
    """

    class Meta:
        model = TimelineEvent
        fields = [
            'id',
            'project',
            'label',
            'start',
            'width',
            'color',
        ]
        read_only_fields = ['id', 'project']


class GraphChangeSerializer(serializers.ModelSerializer):
    """
    Serializes a GraphChange — a recorded change to the project's architecture graph.

    Used in the dashboard 'graph changes' feed to show recent activity on the
    ERD / model graph without exposing the full canvas state.

    Writable fields
    ---------------
    title       — short description of the change.
    author_name — display name of the person who made the change (stored as
                  a string snapshot, not a FK, so it is preserved if the user
                  is deleted).
    tone        — UI color tone string for the change indicator.

    Note: 'project' is read-only; injected via serializer.save(project=project).
          'created_at' is auto-set by the model and is also read-only.
    """

    class Meta:
        model = GraphChange
        fields = [
            'id',
            'project',
            'title',
            'author_name',
            'created_at',
            'tone',
        ]
        read_only_fields = ['id', 'project', 'created_at']


class ActivitySerializer(serializers.ModelSerializer):
    """
    Serializes an Activity — an audit log entry recording a user action.

    Read-only computed fields
    -------------------------
    user_name      — username of the acting user.
    user_full_name — full name of the acting user.

    Writable fields
    ---------------
    activity_type — short code describing the action category (e.g. 'created',
                    'updated', 'deleted', 'commented').
    description   — human-readable description of the action.
    metadata      — arbitrary JSON dict with context (task_id, old_status, etc.).

    Note: both 'project' and 'user' are read-only; the view injects them via
    serializer.save(project=project, user=request.user).  This ensures that
    activities always reference the correct project and the actually authenticated
    user, regardless of what is submitted in the request body.
    """

    user_name = serializers.CharField(source='user.username', read_only=True)
    user_full_name = serializers.CharField(source='user.get_full_name', read_only=True)
    actor = serializers.SerializerMethodField()
    action = serializers.CharField(source='activity_type', read_only=True)
    summary = serializers.CharField(source='description', read_only=True)

    def get_actor(self, obj):
        if obj.user is None:
            return {'id': None, 'display_name': 'Unknown', 'email': ''}
        return {
            'id': obj.user_id,
            'display_name': obj.user.get_full_name() or obj.user.username,
            'email': obj.user.email,
        }

    class Meta:
        model = Activity
        fields = [
            'id',
            'project',
            'user',
            'user_name',
            'user_full_name',
            'actor',
            'activity_type',
            'action',
            'description',
            'summary',
            'object_type',
            'object_id',
            'target_name',
            'metadata',
            'created_at',
        ]
        read_only_fields = ['id', 'project', 'user', 'created_at']
