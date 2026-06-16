from django.db import models
from django.shortcuts import get_object_or_404
from django.contrib.auth import get_user_model
from rest_framework import permissions, viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Activity,
    Milestone,
    Project,
    ProjectMember,
    Sprint,
    Task,
    TimelineEvent,
)
from .serializers import (
    ProjectSerializer,
    ProjectMemberSerializer,
    TaskSerializer,
    MilestoneSerializer,
    SprintSerializer,
    TimelineEventSerializer,
    GraphChangeSerializer,
    ActivitySerializer,
)

User = get_user_model()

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

ACTIVITY_TAGS = {
    'created': ('Models', 'purple'),
    'updated': ('Tasks', 'blue'),
    'deleted': ('Build', 'red'),
    'commented': ('Comments', 'yellow'),
    'assigned': ('Tasks', 'blue'),
    'completed': ('Build', 'green'),
    'other': ('Activity', 'neutral'),
}

PRIORITY_COLORS = {
    'high': 'red',
    'medium': 'yellow',
    'low': 'green',
}

STATUS_TONES = {
    'todo': 'neutral',
    'in_progress': 'blue',
    'in_review': 'yellow',
    'done': 'green',
}


def get_initials(value: str) -> str:
    parts = [part for part in value.split() if part]
    if not parts:
        return ''
    return ''.join(part[0] for part in parts)[:2].upper()


def get_color_for_value(value: str) -> str:
    if not value:
        return COLOR_PALETTE[0]
    return COLOR_PALETTE[sum(ord(c) for c in value) % len(COLOR_PALETTE)]


def format_task_card(task: Task):
    owner_name = task.owner.get_full_name() if task.owner and task.owner.get_full_name() else (task.owner.username if task.owner else 'Unassigned')
    return {
        'title': task.title,
        'priority': task.priority.title(),
        'owner': owner_name,
        'tone': PRIORITY_COLORS.get(task.priority, 'neutral'),
    }


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Project.objects.filter(
            models.Q(created_by=user) | models.Q(members__user=user)
        ).distinct()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    # ==================== MEMBER ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='members')
    def members(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            serializer = ProjectMemberSerializer(
                project.members.select_related('user').all(), many=True
            )
            return Response(serializer.data)
        user_id = request.data.get('user_id')
        role = request.data.get('role', 'developer')
        if not user_id:
            return Response({'error': 'user_id is required'}, status=status.HTTP_400_BAD_REQUEST)
        valid_roles = ['owner', 'developer', 'reviewer']
        if role not in valid_roles:
            return Response({'error': f'role must be one of: {valid_roles}'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': f'User with id {user_id} does not exist'}, status=status.HTTP_404_NOT_FOUND)
        member, created = ProjectMember.objects.get_or_create(
            user=user, project=project, defaults={'role': role}
        )
        if not created:
            member.role = role
            member.save()
            message, status_code = 'Member role updated', status.HTTP_200_OK
        else:
            message, status_code = 'Member added successfully', status.HTTP_201_CREATED
        return Response({'message': message, 'member': ProjectMemberSerializer(member).data}, status=status_code)

    @action(detail=True, methods=['get', 'patch', 'delete'], url_path='members/(?P<member_id>[^/.]+)')
    def member_detail(self, request, pk=None, member_id=None):
        project = self.get_object()
        try:
            member = ProjectMember.objects.get(project=project, id=member_id)
        except (ProjectMember.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Member not found in this project'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'GET':
            return Response(ProjectMemberSerializer(member).data)
        if request.method == 'DELETE':
            member.delete()
            return Response({'message': 'Member removed successfully'}, status=status.HTTP_204_NO_CONTENT)
        new_role = request.data.get('role')
        if not new_role:
            return Response({'error': 'role is required'}, status=status.HTTP_400_BAD_REQUEST)
        valid_roles = ['owner', 'developer', 'reviewer']
        if new_role not in valid_roles:
            return Response({'error': f'role must be one of: {valid_roles}'}, status=status.HTTP_400_BAD_REQUEST)
        member.role = new_role
        member.save()
        return Response({'message': 'Member role updated', 'member': ProjectMemberSerializer(member).data})

    # ==================== TASK ENDPOINTS ====================

    def _validate_task_owner(self, owner, project):
        """Ensure the assigned owner is a member of the project (or the project creator)."""
        if owner is None:
            return None
        is_creator = (project.created_by_id == owner.id)
        is_member = project.members.filter(user=owner).exists()
        if not is_creator and not is_member:
            return Response(
                {'error': f'User "{owner.username}" is not a member of this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    @action(detail=True, methods=['get', 'post'], url_path='tasks')
    def tasks(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            serializer = TaskSerializer(project.tasks.select_related('owner').all(), many=True)
            return Response(serializer.data)
        serializer = TaskSerializer(data=request.data)
        if serializer.is_valid():
            owner_error = self._validate_task_owner(
                serializer.validated_data.get('owner'), project
            )
            if owner_error:
                return owner_error
            task = serializer.save(project=project)
            Activity.objects.create(
                project=project, user=request.user, activity_type='created',
                description=f'Created task: {task.title}',
                metadata={'task_id': task.id, 'task_title': task.title},
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='tasks/(?P<task_id>[^/.]+)')
    def task_detail(self, request, pk=None, task_id=None):
        project = self.get_object()
        try:
            task = Task.objects.get(project=project, id=task_id)
        except (Task.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Task not found in this project'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'GET':
            return Response(TaskSerializer(task).data)
        if request.method == 'DELETE':
            task_title = task.title
            task.delete()
            Activity.objects.create(
                project=project, user=request.user, activity_type='deleted',
                description=f'Deleted task: {task_title}', metadata={'task_title': task_title},
            )
            return Response({'message': 'Task deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = TaskSerializer(task, data=request.data, partial=partial)
        if serializer.is_valid():
            owner_error = self._validate_task_owner(
                serializer.validated_data.get('owner'), project
            )
            if owner_error:
                return owner_error
            updated_task = serializer.save()
            if partial and 'status' in request.data:
                Activity.objects.create(
                    project=project, user=request.user, activity_type='updated',
                    description=f'Task "{updated_task.title}" status changed to {updated_task.get_status_display()}',
                    metadata={'task_id': updated_task.id, 'new_status': updated_task.status},
                )
            else:
                Activity.objects.create(
                    project=project, user=request.user, activity_type='updated',
                    description=f'Updated task: {updated_task.title}',
                    metadata={'task_id': updated_task.id, 'task_title': updated_task.title},
                )
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== KANBAN ENDPOINTS ====================

    @action(detail=True, methods=['get'], url_path='kanban')
    def kanban_board(self, request, pk=None):
        """Full kanban board — all tasks grouped by status column."""
        project = self.get_object()
        tasks = project.tasks.select_related('owner').all()
        columns = []
        for status_key, label in Task.STATUS_CHOICES:
            col_tasks = tasks.filter(status=status_key)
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
        """Move a task to a different status column.

        Body: { "task_id": <int>, "status": "<status_key>" }
        """
        project = self.get_object()
        task_id = request.data.get('task_id')
        new_status = request.data.get('status')

        valid_statuses = [s for s, _ in Task.STATUS_CHOICES]
        if not task_id:
            return Response({'error': 'task_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if new_status not in valid_statuses:
            return Response(
                {'error': f'status must be one of: {valid_statuses}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            task = Task.objects.get(project=project, id=task_id)
        except (Task.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Task not found in this project.'}, status=status.HTTP_404_NOT_FOUND)

        old_status = task.status
        task.status = new_status
        task.save(update_fields=['status', 'updated_at'])

        Activity.objects.create(
            project=project,
            user=request.user,
            activity_type='updated',
            description=f'Moved task "{task.title}" from {old_status} to {new_status}',
            metadata={'task_id': task.id, 'old_status': old_status, 'new_status': new_status},
        )

        return Response(TaskSerializer(task).data)

    # ==================== MILESTONE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='milestones')
    def milestones(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            return Response(MilestoneSerializer(project.milestones.all(), many=True).data)
        serializer = MilestoneSerializer(data=request.data)
        if serializer.is_valid():
            milestone = serializer.save(project=project)
            Activity.objects.create(
                project=project, user=request.user, activity_type='created',
                description=f'Created milestone: {milestone.title}',
                metadata={'milestone_id': milestone.id, 'milestone_title': milestone.title},
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='milestones/(?P<milestone_id>[^/.]+)')
    def milestone_detail(self, request, pk=None, milestone_id=None):
        project = self.get_object()
        try:
            milestone = Milestone.objects.get(project=project, id=milestone_id)
        except (Milestone.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Milestone not found in this project'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'GET':
            return Response(MilestoneSerializer(milestone).data)
        if request.method == 'DELETE':
            title = milestone.title
            milestone.delete()
            Activity.objects.create(
                project=project, user=request.user, activity_type='deleted',
                description=f'Deleted milestone: {title}', metadata={'milestone_title': title},
            )
            return Response({'message': 'Milestone deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = MilestoneSerializer(milestone, data=request.data, partial=partial)
        if serializer.is_valid():
            updated = serializer.save()
            if partial and 'completed' in request.data:
                status_text = 'completed' if updated.completed else 'marked as incomplete'
                Activity.objects.create(
                    project=project, user=request.user, activity_type='updated',
                    description=f'Milestone "{updated.title}" {status_text}',
                    metadata={'milestone_id': updated.id, 'completed': updated.completed},
                )
            else:
                Activity.objects.create(
                    project=project, user=request.user, activity_type='updated',
                    description=f'Updated milestone: {updated.title}',
                    metadata={'milestone_id': updated.id, 'milestone_title': updated.title},
                )
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== SPRINT ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='sprints')
    def sprints(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            return Response(SprintSerializer(project.sprints.all(), many=True).data)
        serializer = SprintSerializer(data=request.data)
        if serializer.is_valid():
            sprint = serializer.save(project=project)
            Activity.objects.create(
                project=project, user=request.user, activity_type='created',
                description=f'Created sprint: {sprint.name}',
                metadata={'sprint_id': sprint.id, 'sprint_name': sprint.name},
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='sprints/(?P<sprint_id>[^/.]+)')
    def sprint_detail(self, request, pk=None, sprint_id=None):
        project = self.get_object()
        try:
            sprint = Sprint.objects.get(project=project, id=sprint_id)
        except (Sprint.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Sprint not found in this project'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'GET':
            return Response(SprintSerializer(sprint).data)
        if request.method == 'DELETE':
            name = sprint.name
            sprint.delete()
            Activity.objects.create(
                project=project, user=request.user, activity_type='deleted',
                description=f'Deleted sprint: {name}', metadata={'sprint_name': name},
            )
            return Response({'message': 'Sprint deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = SprintSerializer(sprint, data=request.data, partial=partial)
        if serializer.is_valid():
            updated = serializer.save()
            Activity.objects.create(
                project=project, user=request.user, activity_type='updated',
                description=f'Updated sprint: {updated.name}',
                metadata={'sprint_id': updated.id, 'sprint_name': updated.name},
            )
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== TIMELINE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='timeline')
    def timeline(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            return Response(TimelineEventSerializer(project.timeline_rows.all(), many=True).data)
        serializer = TimelineEventSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(project=project)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='timeline/(?P<event_id>[^/.]+)')
    def timeline_detail(self, request, pk=None, event_id=None):
        project = self.get_object()
        try:
            event = TimelineEvent.objects.get(project=project, id=event_id)
        except (TimelineEvent.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Timeline event not found in this project'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'GET':
            return Response(TimelineEventSerializer(event).data)
        if request.method == 'DELETE':
            event.delete()
            return Response({'message': 'Timeline event deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        partial = request.method == 'PATCH'
        serializer = TimelineEventSerializer(event, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # ==================== ACTIVITY ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='activities')
    def activities(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            qs = project.activities.select_related('user').order_by('-created_at')
            return Response(ActivitySerializer(qs, many=True).data)
        serializer = ActivitySerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(project=project, user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'delete'], url_path='activities/(?P<activity_id>[^/.]+)')
    def activity_detail(self, request, pk=None, activity_id=None):
        project = self.get_object()
        try:
            activity = Activity.objects.get(project=project, id=activity_id)
        except (Activity.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Activity not found in this project'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'GET':
            return Response(ActivitySerializer(activity).data)
        activity.delete()
        return Response({'message': 'Activity deleted successfully'}, status=status.HTTP_204_NO_CONTENT)

    # ==================== GRAPH CHANGE ENDPOINTS ====================

    @action(detail=True, methods=['get', 'post'], url_path='graph-changes')
    def graph_changes(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            return Response(GraphChangeSerializer(project.graph_changes.all(), many=True).data)
        serializer = GraphChangeSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(project=project)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class DashboardMetricsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_dashboard_project(self, request):
        project_slug = request.query_params.get('project')
        user = request.user
        user_projects = Project.objects.filter(
            models.Q(created_by=user) | models.Q(members__user=user)
        ).distinct()

        if project_slug:
            return get_object_or_404(user_projects, slug=project_slug)

        return user_projects.first()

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
        milestones = project.milestones.order_by('date')
        sprint = project.sprints.order_by('-start_date').first()
        graph_changes = project.graph_changes.order_by('-created_at')[:4]
        timeline_rows = project.timeline_rows.order_by('start')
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
                'buildStatus': 'Passed' if status_counts['done'] >= status_counts['in_review'] else 'Running',
                'lastBuildLabel': project.settings.get('lastBuildLabel', '2 hours ago'),
            },
            'activities': recent_activity_list,
            'milestones': [
                {
                    'title': milestone.title,
                    'date': milestone.date.strftime('%b %d, %Y'),
                    'percent': milestone.percent,
                    'tone': milestone.tone,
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
                    'start': row.start,
                    'width': row.width,
                    'color': row.color,
                }
                for row in timeline_rows
            ],
            'teamMembers': team_members,
            'sprint': {
                'name': sprint.name if sprint else 'Sprint 1',
                'dateRange': f"{sprint.start_date.strftime('%b %d')} - {sprint.end_date.strftime('%b %d, %Y')}" if sprint else 'Jul 1 - Jul 14, 2024',
                'progress': sprint.progress if sprint else 0,
            },
            'navigation': {
                'activePage': 'Dashboard',
                'notificationCount': len(recent_activity_list),
            },
        }

        return Response(dashboard_data)