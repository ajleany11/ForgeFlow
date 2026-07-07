"""
projects/views.py

Views for the Projects app — managing projects, team membership, tasks,
milestones, sprints, timeline events, graph changes, and activities.

Main classes
------------
ProjectViewSet      — CRUD for projects with nested sub-resource endpoints for
                      all of the above.  Most write endpoints emit Activity
                      records automatically so the dashboard feed stays current.
DashboardMetricsView — aggregated dashboard data for a single project or the
                       user's most recently created project.

Module-level helpers
--------------------
get_initials(value)      — derive 1-2 character initials from a display name.
get_color_for_value(value) — deterministic avatar color from the COLOR_PALETTE.
format_task_card(task)   — compact task dict for the kanban preview cards.

Module-level constants
----------------------
COLOR_PALETTE    — ordered list of hex colors; indexed by a simple sum-of-ord hash
                   so each user gets a consistent color.
ACTIVITY_TAGS    — maps activity_type codes to (tag_label, tone) tuples for the
                   dashboard activity feed.
PRIORITY_COLORS  — maps task priority codes to tone strings for kanban cards.
STATUS_TONES     — maps task status codes to tone strings for kanban columns.
"""

from django.contrib.auth import get_user_model
from django.db import models, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from comments.models import DiscussionThread
from models_routing.models import ModelDefinition, RouteDefinition

from .activity import log_project_activity
from .models import (
    Activity,
    Milestone,
    Project,
    ProjectInvitation,
    ProjectMember,
    Sprint,
    Task,
    TimelineEvent,
)
from .permissions import assert_project_owner_access, assert_project_write_access
from .serializers import (
    ActivitySerializer,
    GraphChangeSerializer,
    MilestoneSerializer,
    ProjectInvitationSerializer,
    ProjectMemberSerializer,
    ProjectSerializer,
    ProjectSettingsSerializer,
    SprintSerializer,
    TaskSerializer,
    TimelineEventSerializer,
)

User = get_user_model()

# Hex color palette for deterministic avatar colors.
COLOR_PALETTE = [
    '#f5b8a9',
    '#d9b195',
    '#f2a78a',
    '#c99b79',
    '#6d55d8',
    '#4cbf7c',
    '#527fdc',
    '#8c5cf6',
]

# Maps Activity.activity_type to the (tag_label, tone) tuple shown in the dashboard feed.
ACTIVITY_TAGS = {
    'created': ('Models', 'purple'),
    'updated': ('Tasks', 'blue'),
    'deleted': ('Build', 'red'),
    'moved': ('Tasks', 'blue'),
    'commented': ('Comments', 'yellow'),
    'assigned': ('Tasks', 'blue'),
    'completed': ('Build', 'green'),
    'generated': ('Generator', 'green'),
    'exported': ('Generator', 'purple'),
    'permission_changed': ('Team', 'yellow'),
    'member_added': ('Team', 'green'),
    'member_removed': ('Team', 'red'),
    'other': ('Activity', 'neutral'),
}


class ActivityPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

# Maps Task.priority to the badge tone shown on kanban cards.
PRIORITY_COLORS = {
    'high': 'red',
    'medium': 'yellow',
    'low': 'green',
}

# Maps Task.status to the tone string used to colour kanban column headers.
STATUS_TONES = {
    'todo': 'neutral',
    'in_progress': 'blue',
    'in_review': 'yellow',
    'done': 'green',
}

# Kanban status state machine: maps each status to the set of statuses a task
# may move to directly. Movement is forward or backward by one step only —
# a task cannot jump from 'todo' straight to 'done', and 'done' can only be
# reopened into 'in_review' rather than reset all the way back to 'todo'.
ALLOWED_STATUS_TRANSITIONS = {
    'todo': {'in_progress'},
    'in_progress': {'todo', 'in_review'},
    'in_review': {'in_progress', 'done'},
    'done': {'in_review'},
}


def get_color_for_value(value: str) -> str:
    """
    Return a deterministic hex color from COLOR_PALETTE for a given string.

    Uses a simple sum-of-char-ordinals hash so the same name always maps to
    the same color.  Returns the first palette color for empty strings.
    """
    if not value:
        return COLOR_PALETTE[0]
    return COLOR_PALETTE[sum(ord(c) for c in value) % len(COLOR_PALETTE)]


def format_task_card(task: Task):
    """
    Return a compact dict suitable for a kanban preview card.

    Used in the dashboard kanban columns where only 2 cards per column are
    shown without the full task detail.
    """
    owner_name = (
        task.owner.get_full_name() if task.owner and task.owner.get_full_name()
        else (task.owner.username if task.owner else 'Unassigned')
    )
    return {
        'title': task.title,
        'priority': task.priority.title(),
        'owner': owner_name,
        'tone': PRIORITY_COLORS.get(task.priority, 'neutral'),
    }


def _relative_time(dt):
    seconds = int((timezone.now() - dt).total_seconds())
    if seconds < 60:
        return 'Just now'
    if seconds < 3600:
        m = seconds // 60
        return f'{m} minute{"s" if m != 1 else ""} ago'
    if seconds < 86400:
        h = seconds // 3600
        return f'{h} hour{"s" if h != 1 else ""} ago'
    return dt.strftime('%b %d, %Y')


def _compute_build_info(tasks, status_counts, total_tasks, project):
    """Return (status, detail) tuple based on codegen, validation, and task signals."""
    # --- Code generation signals ---
    model_defs = list(project.models.prefetch_related('fields').all())
    model_count = len(model_defs)
    last_gen = project.generated_files.order_by('-updated_at').first()
    gen_count = project.generated_files.count()

    empty_model_count = sum(1 for m in model_defs if not m.fields.exists())
    last_model_change = max((m.updated_at for m in model_defs), default=None) if model_defs else None
    code_is_stale = bool(last_gen and last_model_change and last_model_change > last_gen.updated_at)

    # --- Workflow validation signals ---
    invalid_workflow_count = 0
    for wf in project.workflows.filter(status='active').prefetch_related('nodes'):
        has_start = any(n.node_type == 'start' for n in wf.nodes.all())
        has_end = any(n.node_type == 'end' for n in wf.nodes.all())
        if not has_start or not has_end:
            invalid_workflow_count += 1

    # --- Task health signals ---
    high_open = tasks.filter(priority='high').exclude(status='done').count()
    done_ratio = status_counts['done'] / total_tasks if total_tasks > 0 else 0

    # Determine status and reason
    if model_count > 0 and empty_model_count > 0:
        return 'Failed', f'{empty_model_count} model{"s" if empty_model_count != 1 else ""} missing fields'
    if code_is_stale:
        return 'Failed', 'Generated code is out of date with models'
    if invalid_workflow_count > 0:
        return 'Failed', f'{invalid_workflow_count} active workflow{"s" if invalid_workflow_count != 1 else ""} missing start/end node'
    if high_open > 0 and done_ratio < 0.25:
        return 'Failed', f'{high_open} high-priority task{"s" if high_open != 1 else ""} blocked'
    if last_gen and not code_is_stale and invalid_workflow_count == 0 and (done_ratio >= 0.4 or total_tasks == 0):
        return 'Passed', f'{gen_count} file{"s" if gen_count != 1 else ""} generated · workflows valid'
    if gen_count == 0 and model_count > 0:
        return 'Running', 'Models defined — code not yet generated'
    return 'Running', 'Work in progress'


def _compute_last_build_label(tasks, project):
    # Prefer the timestamp of the most recent code generation over task completion
    last_gen = project.generated_files.order_by('-updated_at').first()
    if last_gen:
        return _relative_time(last_gen.updated_at)
    last_done = tasks.filter(status='done').order_by('-updated_at').first()
    if last_done:
        return _relative_time(last_done.updated_at)
    return 'No builds yet'


class ProjectViewSet(viewsets.ModelViewSet):
    """
    CRUD ViewSet for Project records.

    Standard endpoints
    ------------------
    GET    /api/projects/
    POST   /api/projects/
    GET    /api/projects/{id}/
    PUT    /api/projects/{id}/
    PATCH  /api/projects/{id}/
    DELETE /api/projects/{id}/

    Nested sub-resource endpoints
    -----------------------------
    Members:
      GET    /projects/{id}/members/              — list all members
      POST   /projects/{id}/members/              — add or update a member (upsert by user)
      GET    /projects/{id}/members/{mid}/        — retrieve a member
      PATCH  /projects/{id}/members/{mid}/        — update member role
      DELETE /projects/{id}/members/{mid}/        — remove a member

    Tasks:
      GET    /projects/{id}/tasks/                — list tasks
      POST   /projects/{id}/tasks/                — create task (validates owner membership)
      GET/PUT/PATCH/DELETE /projects/{id}/tasks/{tid}/

    Kanban:
      GET    /projects/{id}/kanban/               — board view (all statuses), tasks ordered by position
      POST   /projects/{id}/kanban/move           — move task to a different status (validated against
                                                     ALLOWED_STATUS_TRANSITIONS) and/or reposition it
      POST   /projects/{id}/kanban/reorder         — reorder tasks within a single column (no status change)

    Milestones:
      GET/POST /projects/{id}/milestones/
      GET/PUT/PATCH/DELETE /projects/{id}/milestones/{mid}/

    Sprints:
      GET/POST /projects/{id}/sprints/
      GET/PUT/PATCH/DELETE /projects/{id}/sprints/{sid}/

    Timeline:
      GET/POST /projects/{id}/timeline/
      GET/PUT/PATCH/DELETE /projects/{id}/timeline/{eid}/

    Activities:
      GET/POST /projects/{id}/activities/
      GET/DELETE /projects/{id}/activities/{aid}/

    Graph changes:
      GET/POST /projects/{id}/graph-changes/

    Security
    --------
    get_queryset() limits to projects where the user is creator or member.
    perform_create() injects created_by=request.user.
    All sub-resource lookups catch (DoesNotExist, ValueError, TypeError)
    to return clean 404s instead of 500s on invalid IDs.
    Task create/update runs _validate_task_owner() to prevent assigning tasks
    to non-members.
    """

    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        """Return only projects the requesting user created or is a member of."""
        user = self.request.user
        return Project.objects.filter(
            models.Q(created_by=user) | models.Q(members__user=user)
        ).distinct()

    def perform_create(self, serializer):
        """
        Inject the requesting user as project creator and auto-enroll them as an
        'owner' ProjectMember.

        This is required because get_queryset() in designer, models_routing, and
        ui_builder filters by project__members__user — without a membership row
        the creator would be invisible to those filters and lose access to their
        own project's resources.
        """
        project = serializer.save(created_by=self.request.user)
        ProjectMember.objects.get_or_create(
            project=project,
            user=self.request.user,
            defaults={'role': 'owner'},
        )
        self._log_activity(
            project,
            'created',
            f'Created project: {project.name}',
            {'project_id': project.id},
            object_type='project',
            object_id=project.id,
            target_name=project.name,
        )

    def perform_update(self, serializer):
        """Reviewers may not edit project settings."""
        assert_project_write_access(serializer.instance, self.request.user)
        project = serializer.save()
        self._log_activity(
            project,
            'updated',
            f'Updated project: {project.name}',
            {'project_id': project.id},
            object_type='project',
            object_id=project.id,
            target_name=project.name,
        )

    def perform_destroy(self, instance):
        """Only owners may delete a project."""
        assert_project_owner_access(instance, self.request.user)
        instance.delete()

    def _log_activity(self, project, activity_type, description, metadata=None, **target):
        """Record an Activity entry for the dashboard feed, attributed to the requesting user."""
        log_project_activity(
            project,
            self.request.user,
            activity_type,
            description,
            metadata,
            **target,
        )

    @action(detail=True, methods=['get', 'patch', 'put'], url_path='settings')
    def project_settings(self, request, pk=None):
        """Read or update the active project's typed settings without replacing unrelated JSON keys."""
        project = self.get_object()
        if request.method == 'GET':
            return Response(ProjectSettingsSerializer(project).data)

        assert_project_write_access(project, request.user)
        serializer = ProjectSettingsSerializer(
            project,
            data=request.data,
            partial=request.method == 'PATCH',
        )
        serializer.is_valid(raise_exception=True)
        project = serializer.save()
        self._log_activity(
            project,
            'updated',
            'Updated project settings',
            {'project_id': project.id},
            object_type='settings',
            object_id=project.id,
            target_name=project.name,
        )
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='search')
    def search(self, request, pk=None):
        """
        GET /api/projects/{id}/search/?q=<query>

        Cross-cutting keyword search across this project's models & routes,
        tasks, discussion threads, and team members, for the global header
        search bar. Read-only — available to reviewers too.
        """
        project = self.get_object()
        query = (request.query_params.get('q') or '').strip()
        empty = {'query': query, 'models_routing': [], 'tasks': [], 'discussions': [], 'team_members': []}
        if len(query) < 2:
            return Response(empty)

        result_limit = 8

        model_matches = ModelDefinition.objects.filter(project=project).filter(
            models.Q(name__icontains=query) | models.Q(app_label__icontains=query)
        ).order_by('app_label', 'name')[:result_limit]
        route_matches = RouteDefinition.objects.filter(model__project=project, url_pattern__icontains=query) \
            .select_related('model').order_by('url_pattern')[:result_limit]

        models_routing = [
            {'kind': 'model', 'id': model.id, 'label': f'{model.app_label}.{model.name}', 'detail': 'Model'}
            for model in model_matches
        ] + [
            {'kind': 'route', 'id': route.id, 'label': route.url_pattern, 'detail': f'Route on {route.model.name}'}
            for route in route_matches
        ]

        task_matches = Task.objects.filter(project=project).filter(
            models.Q(title__icontains=query) | models.Q(description__icontains=query)
        ).order_by('-created_at')[:result_limit]
        tasks = [
            {'id': task.id, 'label': task.title, 'detail': task.get_status_display()}
            for task in task_matches
        ]

        discussion_matches = DiscussionThread.objects.filter(project=project).filter(
            models.Q(title__icontains=query) | models.Q(target_label__icontains=query)
        ).order_by('-updated_at')[:result_limit]
        discussions = [
            {'id': thread.id, 'label': thread.title, 'detail': thread.get_status_display()}
            for thread in discussion_matches
        ]

        member_matches = ProjectMember.objects.filter(project=project).select_related('user').filter(
            models.Q(user__username__icontains=query)
            | models.Q(user__first_name__icontains=query)
            | models.Q(user__last_name__icontains=query)
            | models.Q(user__email__icontains=query)
        ).order_by('user__username')[:result_limit]
        team_members = [
            {
                'id': member.id,
                'label': f'{member.user.first_name} {member.user.last_name}'.strip() or member.user.username,
                'detail': member.get_role_display(),
            }
            for member in member_matches
        ]

        return Response({
            'query': query,
            'models_routing': models_routing,
            'tasks': tasks,
            'discussions': discussions,
            'team_members': team_members,
        })

    @action(detail=True, methods=['post'], url_path='notifications/seen')
    def mark_notifications_seen(self, request, pk=None):
        """
        POST /api/projects/{id}/notifications/seen/

        Records that the requesting user has viewed this project's
        notification feed as of now, so already-seen activity doesn't
        reappear as unread after a page refresh (see DashboardMetricsView's
        notificationCount). Viewing notifications isn't a write action on
        project data, so reviewers can call this too.
        """
        project = self.get_object()
        member = project.members.filter(user=request.user).first()
        if member is None:
            raise PermissionDenied('You are not a member of this project.')

        member.notifications_seen_at = timezone.now()
        member.save(update_fields=['notifications_seen_at'])
        return Response({'notifications_seen_at': member.notifications_seen_at})

    def _get_scoped_or_404(self, model, error_label, **lookup):
        """
        Try model.objects.get(**lookup); return (obj, None) on success or
        (None, Response) with a clean 404 on DoesNotExist, or on ValueError/
        TypeError (a malformed id in the URL would otherwise surface as a 500).
        """
        try:
            return model.objects.get(**lookup), None
        except (model.DoesNotExist, ValueError, TypeError):
            return None, Response(
                {'detail': f'{error_label} not found in this project'},
                status=status.HTTP_404_NOT_FOUND,
            )

    # ==================== MEMBER ENDPOINTS ====================

    def _is_owner(self, project, user):
        """Whether `user` holds the 'owner' role on `project`."""
        return project.members.filter(user=user, role='owner').exists()

    def _resolve_user(self, request):
        """
        Look up a User from the request body by `user_id` or `identifier`
        (username or email, case-insensitive). Returns (user, None) on success,
        or (None, Response) with an appropriate error to return immediately.
        """
        user_id = request.data.get('user_id')
        identifier = (request.data.get('identifier') or '').strip()
        if user_id:
            try:
                return User.objects.get(id=user_id), None
            except User.DoesNotExist:
                return None, Response({'detail': f'User with id {user_id} does not exist'}, status=status.HTTP_404_NOT_FOUND)
        if identifier:
            user = User.objects.filter(
                models.Q(username__iexact=identifier) | models.Q(email__iexact=identifier)
            ).first()
            if not user:
                return None, Response(
                    {'detail': f'No ForgeFlow user found with username or email "{identifier}".'},
                    status=status.HTTP_404_NOT_FOUND,
                )
            return user, None
        return None, Response({'detail': 'identifier (username or email) or user_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'post'], url_path='members')
    def members(self, request, pk=None):
        """
        GET  — list all project members with computed initials and avatar colors.
        POST — invite a user by user_id, or by identifier (username or email), to
               join with the given role. This does NOT add them directly — it
               creates a pending ProjectInvitation; membership is only granted
               once the invited user accepts it (see InvitationRespondView).
               Only existing project owners may invite someone as 'owner'.

        Body (POST): { user_id: <int>, role: "owner"|"developer"|"reviewer" }
                  or  { identifier: "<username or email>", role: "..." }
        """
        project = self.get_object()
        if request.method == 'GET':
            serializer = ProjectMemberSerializer(
                project.members.select_related('user').all(), many=True
            )
            return Response(serializer.data)

        if not self._is_owner(project, request.user):
            return Response(
                {'detail': 'Only project owners can invite team members.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        role = request.data.get('role', 'developer')
        valid_roles = ['owner', 'developer', 'reviewer']
        if role not in valid_roles:
            return Response({'detail': f'role must be one of: {valid_roles}'}, status=status.HTTP_400_BAD_REQUEST)
        if role == 'owner' and not self._is_owner(project, request.user):
            return Response(
                {'detail': 'Only project owners can invite someone as an owner.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        user, error_response = self._resolve_user(request)
        if error_response:
            return error_response

        if project.members.filter(user=user).exists():
            return Response(
                {'detail': f'{user.username} is already a member of this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitation, created = ProjectInvitation.objects.get_or_create(
            project=project, invited_user=user,
            defaults={'role': role, 'invited_by': request.user, 'status': 'pending'},
        )
        if not created:
            if invitation.status == 'pending':
                return Response(
                    {'detail': f'{user.username} already has a pending invitation to this project.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            # A prior invitation was declined — re-send it with the current role/inviter.
            invitation.role = role
            invitation.invited_by = request.user
            invitation.status = 'pending'
            invitation.responded_at = None
            invitation.save()

        return Response(
            {
                'message': f'Invitation sent to {user.username}.',
                'invitation': ProjectInvitationSerializer(invitation).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['get'], url_path='invitations')
    def invitations(self, request, pk=None):
        """GET — list this project's invitations (pending and resolved)."""
        project = self.get_object()
        serializer = ProjectInvitationSerializer(
            project.invitations.select_related('invited_user', 'invited_by').all(), many=True
        )
        return Response(serializer.data)

    @action(detail=True, methods=['get', 'patch', 'delete'], url_path='members/(?P<member_id>[^/.]+)')
    def member_detail(self, request, pk=None, member_id=None):
        """
        GET    — retrieve a single project member.
        PATCH  — update member role. Owners only. Body: { role: "..." }
        DELETE — remove the member from the project. Owners only.

        Both PATCH and DELETE refuse to leave a project with zero owners.
        """
        project = self.get_object()
        member, error = self._get_scoped_or_404(ProjectMember, 'Member', project=project, id=member_id)
        if error:
            return error
        if request.method == 'GET':
            return Response(ProjectMemberSerializer(member).data)

        if not self._is_owner(project, request.user):
            return Response(
                {'detail': 'Only project owners can manage team roles.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        is_last_owner = member.role == 'owner' and project.members.filter(role='owner').count() <= 1

        if request.method == 'DELETE':
            if is_last_owner:
                return Response(
                    {'detail': 'Cannot remove the only owner of this project.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            member_name = member.user.get_full_name() or member.user.username
            member_user_id = member.user_id
            member.delete()
            self._log_activity(
                project,
                'member_removed',
                f'Removed team member: {member_name}',
                {'user_id': member_user_id},
                object_type='member',
                object_id=member_user_id,
                target_name=member_name,
            )
            return Response(status=status.HTTP_204_NO_CONTENT)

        new_role = request.data.get('role')
        if not new_role:
            return Response({'detail': 'role is required'}, status=status.HTTP_400_BAD_REQUEST)
        valid_roles = ['owner', 'developer', 'reviewer']
        if new_role not in valid_roles:
            return Response({'detail': f'role must be one of: {valid_roles}'}, status=status.HTTP_400_BAD_REQUEST)
        if is_last_owner and new_role != 'owner':
            return Response(
                {'detail': 'Cannot change the role of the only owner of this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        old_role = member.role
        member.role = new_role
        member.save()
        member_name = member.user.get_full_name() or member.user.username
        self._log_activity(
            project,
            'permission_changed',
            f'Changed {member_name} role from {old_role} to {new_role}',
            {'user_id': member.user_id, 'old_role': old_role, 'new_role': new_role},
            object_type='permission',
            object_id=member.user_id,
            target_name=member_name,
        )
        return Response({'message': 'Member role updated', 'member': ProjectMemberSerializer(member).data})

    # ==================== TASK ENDPOINTS ====================

    def _validate_task_owner(self, owner, project):
        """
        Ensure the assigned owner is a member of the project (or the project creator).

        Returns None on success, or a Response with a 400 error if the user
        is not a project participant.  Callers must check the return value and
        return early if it is not None.
        """
        if owner is None:
            return None
        is_creator = (project.created_by_id == owner.id)
        is_member = project.members.filter(user=owner).exists()
        if not is_creator and not is_member:
            return Response(
                {'detail': f'User "{owner.username}" is not a member of this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    def _validate_task_sprint(self, sprint, project):
        """Ensure the assigned sprint belongs to this project."""
        if sprint is None:
            return None
        if sprint.project_id != project.id:
            return Response(
                {'detail': f'Sprint "{sprint.name}" does not belong to this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    def _validate_task_timeline_event(self, timeline_event, project):
        """Ensure the assigned timeline phase belongs to this project."""
        if timeline_event is None:
            return None
        if timeline_event.project_id != project.id:
            return Response(
                {'detail': f'Timeline phase "{timeline_event.label}" does not belong to this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    def _validate_task_milestone(self, milestone, project):
        """Ensure the assigned milestone belongs to this project."""
        if milestone is None:
            return None
        if milestone.project_id != project.id:
            return Response(
                {'detail': f'Milestone "{milestone.title}" does not belong to this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    @action(detail=True, methods=['get', 'post'], url_path='tasks')
    def tasks(self, request, pk=None):
        """
        GET  — list all tasks in this project with owner details.
        POST — create a task; validates owner membership; emits 'created' Activity.
        """
        project = self.get_object()
        if request.method == 'GET':
            serializer = TaskSerializer(project.tasks.select_related('owner', 'sprint', 'timeline_event', 'milestone').all(), many=True)
            return Response(serializer.data)
        assert_project_write_access(project, request.user)
        serializer = TaskSerializer(data=request.data)
        if serializer.is_valid():
            owner_error = self._validate_task_owner(
                serializer.validated_data.get('owner'), project
            )
            if owner_error:
                return owner_error
            sprint_error = self._validate_task_sprint(
                serializer.validated_data.get('sprint'), project
            )
            if sprint_error:
                return sprint_error
            timeline_error = self._validate_task_timeline_event(
                serializer.validated_data.get('timeline_event'), project
            )
            if timeline_error:
                return timeline_error
            milestone_error = self._validate_task_milestone(
                serializer.validated_data.get('milestone'), project
            )
            if milestone_error:
                return milestone_error
            target_status = serializer.validated_data.get('status', 'todo')
            next_position = Task.objects.filter(project=project, status=target_status).count()
            task = serializer.save(project=project, position=next_position)
            self._log_activity(
                project, 'created', f'Created task: {task.title}',
                {'task_id': task.id, 'task_title': task.title},
                object_type='task', object_id=task.id, target_name=task.title,
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='tasks/(?P<task_id>[^/.]+)')
    def task_detail(self, request, pk=None, task_id=None):
        """
        GET    — retrieve a single task.
        PUT    — full update; validates owner membership.
        PATCH  — partial update; validates owner if provided; emits Activity.
                 A status change PATCH emits a specific status-change Activity.
        DELETE — delete the task; emits 'deleted' Activity.
        """
        project = self.get_object()
        task, error = self._get_scoped_or_404(Task, 'Task', project=project, id=task_id)
        if error:
            return error
        if request.method == 'GET':
            return Response(TaskSerializer(task).data)
        assert_project_write_access(project, request.user)
        if request.method == 'DELETE':
            task_title = task.title
            task.delete()
            self._log_activity(
                project, 'deleted', f'Deleted task: {task_title}',
                {'task_title': task_title}, object_type='task', target_name=task_title,
            )
            return Response(status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = TaskSerializer(task, data=request.data, partial=partial)
        if serializer.is_valid():
            owner_error = self._validate_task_owner(
                serializer.validated_data.get('owner'), project
            )
            if owner_error:
                return owner_error
            sprint_error = self._validate_task_sprint(
                serializer.validated_data.get('sprint'), project
            )
            if sprint_error:
                return sprint_error
            timeline_error = self._validate_task_timeline_event(
                serializer.validated_data.get('timeline_event'), project
            )
            if timeline_error:
                return timeline_error
            milestone_error = self._validate_task_milestone(
                serializer.validated_data.get('milestone'), project
            )
            if milestone_error:
                return milestone_error
            updated_task = serializer.save()
            if partial and 'status' in request.data:
                self._log_activity(
                    project, 'moved',
                    f'Task "{updated_task.title}" status changed to {updated_task.get_status_display()}',
                    {'task_id': updated_task.id, 'new_status': updated_task.status},
                    object_type='task', object_id=updated_task.id, target_name=updated_task.title,
                )
            else:
                self._log_activity(
                    project, 'updated', f'Updated task: {updated_task.title}',
                    {'task_id': updated_task.id, 'task_title': updated_task.title},
                    object_type='task', object_id=updated_task.id, target_name=updated_task.title,
                )
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== KANBAN ENDPOINTS ====================

    @action(detail=True, methods=['get'], url_path='kanban')
    def kanban_board(self, request, pk=None):
        """
        GET /projects/{id}/kanban/

        Returns all tasks grouped into kanban columns by status.  Each column
        includes: id, title, tone (for styling), count, and all task objects
        ordered by their position within that column.
        """
        project = self.get_object()
        tasks = project.tasks.select_related('owner', 'sprint').all()
        columns = []
        for status_key, label in Task.STATUS_CHOICES:
            col_tasks = tasks.filter(status=status_key).order_by('position', 'created_at')
            columns.append({
                'id': status_key,
                'title': label,
                'tone': STATUS_TONES[status_key],
                'count': col_tasks.count(),
                'tasks': TaskSerializer(col_tasks, many=True).data,
            })
        return Response({'columns': columns})

    @action(detail=True, methods=['post'], url_path='kanban/move')
    def kanban_move(self, request, pk=None):
        """
        POST /projects/{id}/kanban/move

        Move a task to a different status column, or reposition it within its
        current column.  Cross-column moves are restricted to the adjacent
        status defined in ALLOWED_STATUS_TRANSITIONS (e.g. 'todo' can only
        move to 'in_progress', not straight to 'done') — an invalid jump
        returns 400 with the allowed next statuses.  Emits an 'updated'
        Activity only when the status actually changes.

        Body: { "task_id": <int>, "status": "<status_key>", "position": <int, optional> }

        "position" is the desired index within the destination column
        (0 = top).  If omitted, the task is appended to the end of the column.
        """
        project = self.get_object()
        assert_project_write_access(project, request.user)
        task_id = request.data.get('task_id')
        new_status = request.data.get('status')
        target_position = request.data.get('position')

        valid_statuses = [s for s, _ in Task.STATUS_CHOICES]
        if not task_id:
            return Response({'detail': 'task_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if new_status not in valid_statuses:
            return Response(
                {'detail': f'status must be one of: {valid_statuses}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        task, error = self._get_scoped_or_404(Task, 'Task', project=project, id=task_id)
        if error:
            return error

        old_status = task.status
        if new_status != old_status:
            allowed = ALLOWED_STATUS_TRANSITIONS.get(old_status, set())
            if new_status not in allowed:
                return Response(
                    {
                        'detail': f'Cannot move task from "{old_status}" to "{new_status}".',
                        'allowed_transitions': sorted(allowed),
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        with transaction.atomic():
            column_tasks = list(
                Task.objects.filter(project=project, status=new_status)
                .exclude(id=task.id)
                .order_by('position', 'created_at')
            )
            if not isinstance(target_position, int) or target_position < 0:
                insert_at = len(column_tasks)
            else:
                insert_at = min(target_position, len(column_tasks))
            column_tasks.insert(insert_at, task)

            task.status = new_status
            for index, column_task in enumerate(column_tasks):
                column_task.position = index
            Task.objects.bulk_update(column_tasks, ['status', 'position'])

        if new_status != old_status:
            self._log_activity(
                project, 'moved', f'Moved task "{task.title}" from {old_status} to {new_status}',
                {'task_id': task.id, 'old_status': old_status, 'new_status': new_status},
                object_type='task', object_id=task.id, target_name=task.title,
            )

        task.refresh_from_db()
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'], url_path='kanban/reorder')
    def kanban_reorder(self, request, pk=None):
        """
        POST /projects/{id}/kanban/reorder

        Reorder tasks within a single column (no status change) — used when a
        drag-and-drop only reorders cards inside the same column.

        Body: { "status": "<status_key>", "task_ids": [<id>, <id>, ...] }

        "task_ids" must be exactly the set of task ids currently in that
        column, in their new order; positions are assigned by list index.
        """
        project = self.get_object()
        assert_project_write_access(project, request.user)
        column_status = request.data.get('status')
        task_ids = request.data.get('task_ids')

        valid_statuses = [s for s, _ in Task.STATUS_CHOICES]
        if column_status not in valid_statuses:
            return Response(
                {'detail': f'status must be one of: {valid_statuses}'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not isinstance(task_ids, list) or not task_ids:
            return Response({'detail': 'task_ids must be a non-empty list.'}, status=status.HTTP_400_BAD_REQUEST)

        column_tasks = {t.id: t for t in Task.objects.filter(project=project, status=column_status)}
        if set(task_ids) != set(column_tasks.keys()):
            return Response(
                {'detail': 'task_ids must contain exactly the tasks currently in this column.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        updated = []
        for index, task_id in enumerate(task_ids):
            task = column_tasks[task_id]
            task.position = index
            updated.append(task)
        Task.objects.bulk_update(updated, ['position'])

        ordered = sorted(updated, key=lambda t: t.position)
        return Response(TaskSerializer(ordered, many=True).data)

    # ==================== MILESTONE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='milestones')
    def milestones(self, request, pk=None):
        """
        GET  — list all milestones for this project ordered by date.
        POST — create a milestone; emits 'created' Activity.
        """
        project = self.get_object()
        if request.method == 'GET':
            qs = project.milestones.prefetch_related('tasks')
            return Response(MilestoneSerializer(qs, many=True).data)
        assert_project_write_access(project, request.user)
        serializer = MilestoneSerializer(data=request.data)
        if serializer.is_valid():
            milestone = serializer.save(project=project)
            self._log_activity(
                project, 'created', f'Created milestone: {milestone.title}',
                {'milestone_id': milestone.id, 'milestone_title': milestone.title},
                object_type='milestone', object_id=milestone.id, target_name=milestone.title,
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='milestones/(?P<milestone_id>[^/.]+)')
    def milestone_detail(self, request, pk=None, milestone_id=None):
        """
        GET    — retrieve a single milestone.
        PUT    — full update.
        PATCH  — partial update; a 'completed' flag change emits a specific Activity.
        DELETE — delete the milestone; emits 'deleted' Activity.
        """
        project = self.get_object()
        milestone, error = self._get_scoped_or_404(Milestone, 'Milestone', project=project, id=milestone_id)
        if error:
            return error
        if request.method == 'GET':
            return Response(MilestoneSerializer(milestone).data)
        assert_project_write_access(project, request.user)
        if request.method == 'DELETE':
            title = milestone.title
            milestone.delete()
            self._log_activity(
                project, 'deleted', f'Deleted milestone: {title}',
                {'milestone_title': title}, object_type='milestone', target_name=title,
            )
            return Response(status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = MilestoneSerializer(milestone, data=request.data, partial=partial)
        if serializer.is_valid():
            updated = serializer.save()
            if partial and 'completed' in request.data:
                status_text = 'completed' if updated.completed else 'marked as incomplete'
                self._log_activity(
                    project, 'updated', f'Milestone "{updated.title}" {status_text}',
                    {'milestone_id': updated.id, 'completed': updated.completed},
                    object_type='milestone', object_id=updated.id, target_name=updated.title,
                )
            else:
                self._log_activity(
                    project, 'updated', f'Updated milestone: {updated.title}',
                    {'milestone_id': updated.id, 'milestone_title': updated.title},
                    object_type='milestone', object_id=updated.id, target_name=updated.title,
                )
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== SPRINT ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='sprints')
    def sprints(self, request, pk=None):
        """
        GET  — list all sprints for this project.
        POST — create a sprint; emits 'created' Activity.
        """
        project = self.get_object()
        if request.method == 'GET':
            return Response(SprintSerializer(project.sprints.all(), many=True).data)
        assert_project_write_access(project, request.user)
        serializer = SprintSerializer(data=request.data)
        if serializer.is_valid():
            sprint = serializer.save(project=project)
            self._log_activity(
                project, 'created', f'Created sprint: {sprint.name}',
                {'sprint_id': sprint.id, 'sprint_name': sprint.name},
                object_type='sprint', object_id=sprint.id, target_name=sprint.name,
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='sprints/(?P<sprint_id>[^/.]+)')
    def sprint_detail(self, request, pk=None, sprint_id=None):
        """
        GET    — retrieve a single sprint.
        PUT    — full update; emits 'updated' Activity.
        PATCH  — partial update; emits 'updated' Activity.
        DELETE — delete the sprint; emits 'deleted' Activity.
        """
        project = self.get_object()
        sprint, error = self._get_scoped_or_404(Sprint, 'Sprint', project=project, id=sprint_id)
        if error:
            return error
        if request.method == 'GET':
            return Response(SprintSerializer(sprint).data)
        assert_project_write_access(project, request.user)
        if request.method == 'DELETE':
            name = sprint.name
            sprint.delete()
            self._log_activity(
                project, 'deleted', f'Deleted sprint: {name}',
                {'sprint_name': name}, object_type='sprint', target_name=name,
            )
            return Response(status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = SprintSerializer(sprint, data=request.data, partial=partial)
        if serializer.is_valid():
            updated = serializer.save()
            self._log_activity(
                project, 'updated', f'Updated sprint: {updated.name}',
                {'sprint_id': updated.id, 'sprint_name': updated.name},
                object_type='sprint', object_id=updated.id, target_name=updated.name,
            )
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== TIMELINE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='timeline')
    def timeline(self, request, pk=None):
        """
        GET  — list all timeline rows for this project ordered by start_date.
        POST — create a timeline row.
        """
        project = self.get_object()
        if request.method == 'GET':
            return Response(TimelineEventSerializer(project.timeline_rows.all(), many=True).data)
        assert_project_write_access(project, request.user)
        serializer = TimelineEventSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(project=project)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='timeline/(?P<event_id>[^/.]+)')
    def timeline_detail(self, request, pk=None, event_id=None):
        """GET / PUT / PATCH / DELETE for a single timeline event."""
        project = self.get_object()
        event, error = self._get_scoped_or_404(TimelineEvent, 'Timeline event', project=project, id=event_id)
        if error:
            return error
        if request.method == 'GET':
            return Response(TimelineEventSerializer(event).data)
        assert_project_write_access(project, request.user)
        if request.method == 'DELETE':
            event.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = TimelineEventSerializer(event, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== ACTIVITY ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='activities')
    def activities(self, request, pk=None):
        """
        GET  — list activities newest-first; includes user details.
        POST — create an activity; 'project' and 'user' are injected server-side.
        """
        project = self.get_object()
        if request.method == 'GET':
            qs = project.activities.select_related('user').order_by('-created_at')
            search = (request.query_params.get('search') or '').strip()
            action_filter = (request.query_params.get('action') or '').strip()
            object_type = (request.query_params.get('object_type') or '').strip()
            actor = (request.query_params.get('actor') or '').strip()
            date_from = (request.query_params.get('date_from') or '').strip()
            date_to = (request.query_params.get('date_to') or '').strip()
            ordering = (request.query_params.get('ordering') or '-created_at').strip()

            if search:
                qs = qs.filter(
                    models.Q(description__icontains=search)
                    | models.Q(target_name__icontains=search)
                    | models.Q(object_type__icontains=search)
                    | models.Q(user__username__icontains=search)
                    | models.Q(user__first_name__icontains=search)
                    | models.Q(user__last_name__icontains=search)
                    | models.Q(user__email__icontains=search)
                )
            if action_filter:
                qs = qs.filter(activity_type=action_filter)
            if object_type:
                qs = qs.filter(object_type=object_type)
            if actor:
                if not actor.isdigit():
                    return Response({'actor': 'actor must be a user id.'}, status=status.HTTP_400_BAD_REQUEST)
                qs = qs.filter(user_id=int(actor))
            if date_from:
                parsed_from = parse_date(date_from)
                if parsed_from is None:
                    return Response({'date_from': 'Use YYYY-MM-DD.'}, status=status.HTTP_400_BAD_REQUEST)
                qs = qs.filter(created_at__date__gte=parsed_from)
            if date_to:
                parsed_to = parse_date(date_to)
                if parsed_to is None:
                    return Response({'date_to': 'Use YYYY-MM-DD.'}, status=status.HTTP_400_BAD_REQUEST)
                qs = qs.filter(created_at__date__lte=parsed_to)
            if ordering not in ('created_at', '-created_at'):
                return Response(
                    {'ordering': 'ordering must be created_at or -created_at.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            qs = qs.order_by(ordering)

            if 'page' in request.query_params or 'page_size' in request.query_params:
                paginator = ActivityPagination()
                page = paginator.paginate_queryset(qs, request, view=self)
                return paginator.get_paginated_response(ActivitySerializer(page, many=True).data)
            return Response(ActivitySerializer(qs, many=True).data)
        assert_project_write_access(project, request.user)
        serializer = ActivitySerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(project=project, user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'delete'], url_path='activities/(?P<activity_id>[^/.]+)')
    def activity_detail(self, request, pk=None, activity_id=None):
        """
        GET    — retrieve a single activity log entry.
        DELETE — delete an activity entry (admin/cleanup only; no replacement).
        """
        project = self.get_object()
        activity, error = self._get_scoped_or_404(Activity, 'Activity', project=project, id=activity_id)
        if error:
            return error
        if request.method == 'GET':
            return Response(ActivitySerializer(activity).data)
        assert_project_write_access(project, request.user)
        activity.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    # ==================== GRAPH CHANGE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='graph-changes')
    def graph_changes(self, request, pk=None):
        """
        GET  — list all recorded graph changes for this project.
        POST — record a new graph change; 'project' is injected server-side.
        """
        project = self.get_object()
        if request.method == 'GET':
            return Response(GraphChangeSerializer(project.graph_changes.all(), many=True).data)
        assert_project_write_access(project, request.user)
        serializer = GraphChangeSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(project=project)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class MyInvitationsView(APIView):
    """
    GET /api/invitations/

    Lists the requesting user's own pending project invitations, across all
    projects, so the frontend can show them as actionable notifications.
    """
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['projects'], responses=ProjectInvitationSerializer(many=True))
    def get(self, request):
        invitations = ProjectInvitation.objects.filter(
            invited_user=request.user, status='pending'
        ).select_related('project', 'invited_by')
        return Response(ProjectInvitationSerializer(invitations, many=True).data)


class InvitationRespondView(APIView):
    """
    POST /api/invitations/{invitation_id}/respond/
    Body: { action: "accept" | "decline" }

    Accepting creates (or updates) the ProjectMember row with the invited
    role; declining just marks the invitation resolved. Either way, this is
    the *only* path that grants membership from an invitation — there is no
    way to be added to a project without going through this.
    """
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(tags=['projects'], request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
    def post(self, request, invitation_id):
        response_action = request.data.get('action')
        if response_action not in ('accept', 'decline'):
            return Response({'detail': "action must be 'accept' or 'decline'"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            invitation = ProjectInvitation.objects.get(
                id=invitation_id, invited_user=request.user, status='pending'
            )
        except (ProjectInvitation.DoesNotExist, ValueError, TypeError):
            return Response({'detail': 'Invitation not found'}, status=status.HTTP_404_NOT_FOUND)

        if response_action == 'accept':
            ProjectMember.objects.update_or_create(
                project=invitation.project, user=request.user,
                defaults={'role': invitation.role},
            )
            invitation.status = 'accepted'
        else:
            invitation.status = 'declined'
        invitation.responded_at = timezone.now()
        invitation.save()

        if response_action == 'accept':
            member_name = request.user.get_full_name() or request.user.username
            log_project_activity(
                invitation.project,
                request.user,
                'member_added',
                f'Joined project as {invitation.role}: {member_name}',
                {'user_id': request.user.id, 'role': invitation.role},
                object_type='member',
                object_id=request.user.id,
                target_name=member_name,
            )

        return Response({
            'message': f'Invitation {invitation.status}.',
            'invitation': ProjectInvitationSerializer(invitation).data,
        })


class DashboardMetricsView(APIView):
    """
    GET /api/projects/dashboard/

    Aggregates all data needed to render the project dashboard in a single
    request, avoiding N+1 round-trips from the frontend.

    Query parameters
    ----------------
    project — project slug (optional).  If omitted, uses the user's first
              accessible project.  Returns an empty dashboard structure when
              the user has no projects at all.

    Response shape (abbreviated)
    ----------------------------
    {
      project:      { name, slug, progress, estimatedCompletion, weeklyProgressChange },
      user:         { id, username, firstName, lastName, email, role, displayName, initials },
      stats:        { openTasks, totalTasks, highTasks, mediumTasks, lowTasks,
                      completedMilestones, totalMilestones, activeTeamMembers,
                      buildStatus, lastBuildLabel },
      activities:   [{ avatar, color, name, action, time, tag, tagTone }],
      milestones:   [{ title, date, percent, tone }],
      kanbanColumns:[{ title, count, tone, cards }],
      graphChanges: [{ title, author, time, tone }],
      timelineRows: [{ label, start, width, color }],
      teamMembers:  [{ id, user_id, username, email, full_name, initials, color, role }],
      sprint:       { name, dateRange, progress },
      navigation:   { activePage, notificationCount },
    }

    Progress calculation
    --------------------
    progress = project.settings['progress'] if set, otherwise
               round(done_count / total_tasks * 100).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get_dashboard_project(self, request):
        """
        Resolve the project from ?project=<slug> or fall back to the user's own project.

        Explicit slug takes priority.  Without a slug, prefer the most recently
        created project owned by the requesting user before falling back to any
        shared project — Project.Meta ordering is alphabetical by name, so
        user_projects.first() could otherwise return a shared project with an
        earlier name instead of the user's own.
        """
        project_slug = request.query_params.get('project')
        user = request.user
        user_projects = Project.objects.filter(
            models.Q(created_by=user) | models.Q(members__user=user)
        ).distinct()

        if project_slug:
            return get_object_or_404(user_projects, slug=project_slug)

        own = user_projects.filter(created_by=user).order_by('-created_at').first()
        return own or user_projects.first()

    @extend_schema(tags=['projects'], responses=OpenApiTypes.OBJECT)
    def get(self, request):
        project = self.get_dashboard_project(request)
        if project is None:
            return Response({
                'project': {
                    'name': '',
                    'slug': '',
                    'progress': 0,
                    'estimatedCompletion': 'N/A',
                    'weeklyProgressChange': 0,
                },
                'user': {
                    'id': request.user.id,
                    'username': request.user.username,
                    'firstName': request.user.first_name,
                    'lastName': request.user.last_name,
                    'email': request.user.email,
                    'role': getattr(request.user, 'role', 'Project Owner'),
                    'displayName': request.user.get_full_name() or request.user.username,
                    'initials': (request.user.get_full_name() or request.user.username)[:2].upper(),
                },
                'stats': {
                    'openTasks': 0, 'totalTasks': 0, 'highTasks': 0,
                    'mediumTasks': 0, 'lowTasks': 0, 'completedMilestones': 0,
                    'totalMilestones': 0, 'activeTeamMembers': 0,
                    'buildStatus': 'Running', 'lastBuildLabel': 'N/A',
                },
                'activities': [], 'milestones': [], 'kanbanColumns': [],
                'graphChanges': [], 'timelineRows': [], 'teamMembers': [],
                'sprint': {'name': 'No Sprint', 'dateRange': '', 'progress': 0},
                'navigation': {'activePage': 'Dashboard', 'notificationCount': 0},
            })

        members = project.members.select_related('user')
        tasks = project.tasks.select_related('owner').all()
        milestones = project.milestones.prefetch_related('tasks').order_by('date')
        sprint = project.sprints.order_by('-start_date').first()
        graph_changes = project.graph_changes.order_by('-created_at')[:4]
        timeline_rows = project.timeline_rows.order_by('start_date')
        project_activities = project.activities.select_related('user').order_by('-created_at')[:8]

        status_counts = {
            'todo': tasks.filter(status='todo').count(),
            'in_progress': tasks.filter(status='in_progress').count(),
            'in_review': tasks.filter(status='in_review').count(),
            'done': tasks.filter(status='done').count(),
        }

        total_tasks = tasks.count()
        open_tasks = total_tasks - status_counts['done']

        kanban_columns = [
            {
                'title': 'To Do',
                'count': status_counts['todo'],
                'tone': STATUS_TONES['todo'],
                'cards': [format_task_card(task) for task in tasks.filter(status='todo')[:2]],
            },
            {
                'title': 'In Progress',
                'count': status_counts['in_progress'],
                'tone': STATUS_TONES['in_progress'],
                'cards': [format_task_card(task) for task in tasks.filter(status='in_progress')[:2]],
            },
            {
                'title': 'In Review',
                'count': status_counts['in_review'],
                'tone': STATUS_TONES['in_review'],
                'cards': [format_task_card(task) for task in tasks.filter(status='in_review')[:2]],
            },
            {
                'title': 'Done',
                'count': status_counts['done'],
                'tone': STATUS_TONES['done'],
                'cards': [format_task_card(task) for task in tasks.filter(status='done')[:2]],
            },
        ]

        recent_activity_list = [
            {
                'avatar': (activity.user.get_full_name() or activity.user.username)[:2].upper() if activity.user else '??',
                'color': get_color_for_value(activity.user.get_full_name() or activity.user.username if activity.user else ''),
                'name': activity.user.get_full_name() if activity.user and activity.user.get_full_name() else (activity.user.username if activity.user else 'Unknown'),
                'action': activity.description,
                'time': activity.created_at.strftime('%b %d, %Y'),
                'tag': ACTIVITY_TAGS.get(activity.activity_type, ('Activity', 'neutral'))[0],
                'tagTone': ACTIVITY_TAGS.get(activity.activity_type, ('Activity', 'neutral'))[1],
            }
            for activity in project_activities
        ]

        # Notification badge counts only activity newer than this user's last
        # "seen" timestamp for this project, so refreshing the page doesn't
        # keep showing already-viewed activity as new. Members who have never
        # opened the notifications panel (notifications_seen_at is None) see
        # the full recent-activity window as unread, matching prior behavior.
        requesting_member = project.members.filter(user=request.user).first()
        notifications_seen_at = requesting_member.notifications_seen_at if requesting_member else None
        if notifications_seen_at:
            notification_count = sum(
                1 for activity in project_activities if activity.created_at > notifications_seen_at
            )
        else:
            notification_count = len(recent_activity_list)

        team_members = [
            {
                'id': member.id,
                'user_id': member.user.id,
                'username': member.user.username,
                'email': member.user.email,
                'full_name': member.user.get_full_name(),
                'initials': (member.user.get_full_name() or member.user.username)[:2].upper(),
                'color': get_color_for_value(member.user.get_full_name() or member.user.username),
                'role': member.role,
                'joined_at': member.joined_at,
            }
            for member in members
        ]

        if total_tasks > 0:
            calculated_progress = round(status_counts['done'] / total_tasks * 100)
        else:
            calculated_progress = 0
        progress = project.settings.get('progress', calculated_progress)

        dashboard_data = {
            'project': {
                'name': project.name,
                'slug': project.slug,
                'progress': progress,
                'estimatedCompletion': project.settings.get('estimatedCompletion', 'N/A'),
                'weeklyProgressChange': project.settings.get('weeklyProgressChange', 0),
            },
            'user': {
                'id': request.user.id,
                'username': request.user.username,
                'firstName': request.user.first_name,
                'lastName': request.user.last_name,
                'email': request.user.email,
                'role': getattr(request.user, 'role', 'Project Owner'),
                'displayName': request.user.get_full_name() or request.user.username,
                'initials': (request.user.get_full_name() or request.user.username)[:2].upper(),
            },
            'stats': {
                'openTasks': open_tasks,
                'totalTasks': total_tasks,
                'highTasks': tasks.filter(priority='high').count(),
                'mediumTasks': tasks.filter(priority='medium').count(),
                'lowTasks': tasks.filter(priority='low').count(),
                'completedMilestones': milestones.filter(completed=True).count(),
                'totalMilestones': milestones.count(),
                'activeTeamMembers': members.count(),
                'totalModels': project.models.count(),
                'totalPages': project.pages.count(),
                'hasArchitecture': bool(
                    (arch := project.canvases.filter(canvas_type='architecture').first())
                    and arch.nodes
                ),
                'buildStatus': (_build_info := _compute_build_info(tasks, status_counts, total_tasks, project))[0],
                'buildDetail': _build_info[1],
                'lastBuildLabel': _compute_last_build_label(tasks, project),
            },
            'activities': recent_activity_list,
            'milestones': [
                {
                    'title': milestone.title,
                    'date': milestone.date.strftime('%b %d, %Y'),
                    'percent': milestone.percent,
                    'tone': milestone.tone,
                    'task_count': milestone.tasks.count(),
                    'done_count': milestone.tasks.filter(status='done').count(),
                }
                for milestone in milestones
            ],
            'kanbanColumns': kanban_columns,
            'graphChanges': [
                {
                    'title': change.title,
                    'author': change.author_name,
                    'time': change.created_at.strftime('%b %d, %Y'),
                    'tone': change.tone,
                }
                for change in graph_changes
            ],
            'timelineRows': [
                {
                    'label': row.label,
                    'start_date': row.start_date.isoformat(),
                    'end_date': row.end_date.isoformat(),
                    'color': row.color,
                }
                for row in timeline_rows
            ],
            'timelineSprints': [
                {
                    'label': s.name,
                    'start_date': s.start_date.isoformat(),
                    'end_date': s.end_date.isoformat(),
                    'progress': s.progress,
                }
                for s in project.sprints.order_by('start_date')
            ],
            'timelineMilestones': [
                {
                    'label': m.title,
                    'date': m.date.isoformat(),
                    'color': m.tone,
                    'completed': m.completed,
                    'task_count': m.tasks.count(),
                    'done_count': m.tasks.filter(status='done').count(),
                }
                for m in milestones
            ],
            'teamMembers': team_members,
            'sprint': {
                'name': sprint.name if sprint else 'Sprint 1',
                'dateRange': f"{sprint.start_date.strftime('%b %d')} - {sprint.end_date.strftime('%b %d, %Y')}" if sprint else 'Jul 1 - Jul 14, 2024',
                'progress': sprint.progress if sprint else 0,
            },
            'navigation': {
                'activePage': 'Dashboard',
                'notificationCount': notification_count,
            },
        }

        return Response(dashboard_data)
