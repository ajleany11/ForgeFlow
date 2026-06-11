from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from projects.models import Activity, GraphChange, Milestone, Project, ProjectMember, Sprint, Task, TimelineEvent

User = get_user_model()

class Command(BaseCommand):
    help = 'Seed the database with sample dashboard data for projects'

    def handle(self, *args, **options):
        self.stdout.write('Seeding dashboard data...')

        user, _ = User.objects.get_or_create(
            username='demo',
            defaults={
                'email': 'demo@example.com',
                'first_name': 'Demo',
                'last_name': 'User',
            },
        )
        user.set_password('demo')
        user.save()

        project, _ = Project.objects.get_or_create(
            slug='asset-management-system',
            defaults={
                'name': 'Asset Management System',
                'description': 'A sample project for dashboard demo data.',
                'created_by': user,
                'settings': {
                    'progress': 35,
                    'estimatedCompletion': 'June 30, 2026',
                    'lastBuildLabel': '2 hours ago',
                },
            },
        )

        ProjectMember.objects.get_or_create(
            user=user,
            project=project,
            defaults={'role': 'owner'},
        )

        tasks = [
            {
                'title': 'Implement export functionality',
                'status': 'todo',
                'priority': 'medium',
                'owner': user,
            },
            {
                'title': 'Add data validation for forms',
                'status': 'todo',
                'priority': 'low',
                'owner': user,
            },
            {
                'title': 'Build Order API endpoints',
                'status': 'in_progress',
                'priority': 'high',
                'owner': user,
            },
            {
                'title': 'Create Dashboard UI',
                'status': 'in_progress',
                'priority': 'medium',
                'owner': user,
            },
            {
                'title': 'User authentication flow',
                'status': 'in_review',
                'priority': 'high',
                'owner': user,
            },
            {
                'title': 'Payment integration',
                'status': 'in_review',
                'priority': 'medium',
                'owner': user,
            },
            {
                'title': 'Setup project repository',
                'status': 'done',
                'priority': 'low',
                'owner': user,
            },
            {
                'title': 'Configure database connection',
                'status': 'done',
                'priority': 'low',
                'owner': user,
            },
        ]

        for task_data in tasks:
            Task.objects.update_or_create(
                project=project,
                title=task_data['title'],
                defaults={
                    'owner': task_data['owner'],
                    'status': task_data['status'],
                    'priority': task_data['priority'],
                },
            )

        milestones = [
            {'title': 'API Integration', 'date': '2024-07-20', 'percent': 60, 'tone': '#6a45d8', 'completed': False},
            {'title': 'User Management', 'date': '2024-07-28', 'percent': 30, 'tone': '#6a45d8', 'completed': False},
            {'title': 'Frontend Complete', 'date': '2024-08-12', 'percent': 15, 'tone': '#527fdc', 'completed': False},
            {'title': 'Testing Complete', 'date': '2024-08-20', 'percent': 0, 'tone': '#8c5cf6', 'completed': False},
            {'title': 'Deployment', 'date': '2024-08-28', 'percent': 0, 'tone': '#4cbf7c', 'completed': False},
        ]

        for milestone_data in milestones:
            Milestone.objects.update_or_create(
                project=project,
                title=milestone_data['title'],
                defaults={
                    'date': milestone_data['date'],
                    'percent': milestone_data['percent'],
                    'tone': milestone_data['tone'],
                    'completed': milestone_data['completed'],
                },
            )

        sprint, _ = Sprint.objects.update_or_create(
            project=project,
            name='Sprint 2',
            defaults={
                'start_date': '2024-07-01',
                'end_date': '2024-07-14',
                'progress': 78,
            },
        )

        timeline_rows = [
            {'label': 'Requirements', 'start': 23, 'width': 18, 'color': '#55b95e'},
            {'label': 'Database Design', 'start': 33, 'width': 19, 'color': '#56bb62'},
            {'label': 'Backend Development', 'start': 42, 'width': 34, 'color': '#6d4bd6'},
            {'label': 'API Integration', 'start': 63, 'width': 25, 'color': '#3578d8'},
            {'label': 'Frontend Development', 'start': 49, 'width': 39, 'color': '#f6b73d'},
            {'label': 'Testing', 'start': 78, 'width': 22, 'color': '#24b8bf'},
            {'label': 'Deployment', 'start': 89, 'width': 11, 'color': '#aeb5c5'},
        ]

        for row_data in timeline_rows:
            TimelineEvent.objects.update_or_create(
                project=project,
                label=row_data['label'],
                defaults={
                    'start': row_data['start'],
                    'width': row_data['width'],
                    'color': row_data['color'],
                },
            )

        graph_changes = [
            {'title': 'Order model updated', 'author_name': 'Sarah', 'tone': '#6a45d8'},
            {'title': 'Payment entity added', 'author_name': 'Jeremy', 'tone': '#2cad5f'},
            {'title': 'User -> Role relationship added', 'author_name': 'Mark', 'tone': '#6a45d8'},
            {'title': 'Order -> Payment connection added', 'author_name': 'Lisa', 'tone': '#2cad5f'},
        ]

        for graph_data in graph_changes:
            GraphChange.objects.update_or_create(
                project=project,
                title=graph_data['title'],
                defaults={
                    'author_name': graph_data['author_name'],
                    'tone': graph_data['tone'],
                },
            )

        Activity.objects.update_or_create(
            project=project,
            description='Demo activity: Dashboard seeded',
            defaults={
                'user': user,
                'activity_type': 'created',
            },
        )

        self.stdout.write(self.style.SUCCESS('Dashboard sample data seeded successfully.'))
