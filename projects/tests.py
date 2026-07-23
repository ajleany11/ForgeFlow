from typing import Any, Protocol, cast

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APIClient

from comments.models import DiscussionThread
from models_routing.models import ModelDefinition, RouteDefinition

from .models import Activity, Project, ProjectInvitation, ProjectMember, Task


class DRFResponse(Protocol):
    status_code: int
    data: Any


class DRFTestClient(Protocol):
    def force_authenticate(self, *args: Any, **kwargs: Any) -> None: ...

    def get(self, *args: Any, **kwargs: Any) -> DRFResponse: ...

    def post(self, *args: Any, **kwargs: Any) -> DRFResponse: ...

    def put(self, *args: Any, **kwargs: Any) -> DRFResponse: ...

    def patch(self, *args: Any, **kwargs: Any) -> DRFResponse: ...


class APIDataTestCase(TestCase):
    @staticmethod
    def create_api_client() -> DRFTestClient:
        return cast(DRFTestClient, APIClient())

    @staticmethod
    def response_data(response: DRFResponse) -> Any:
        return response.data


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class ProjectSettingsApiTests(APIDataTestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(username='owner', password='testpass')
        self.developer = user_model.objects.create_user(username='developer', password='testpass')
        self.reviewer = user_model.objects.create_user(username='reviewer', password='testpass')
        self.outsider = user_model.objects.create_user(username='outsider', password='testpass')
        self.project = Project.objects.create(
            name='ForgeFlow Demo',
            slug='forgeflow-demo',
            description='Initial description',
            created_by=self.owner,
            settings={'progress': 62, 'lastBuildLabel': '2 hours ago'},
        )
        ProjectMember.objects.create(project=self.project, user=self.owner, role='owner')
        ProjectMember.objects.create(project=self.project, user=self.developer, role='developer')
        ProjectMember.objects.create(project=self.project, user=self.reviewer, role='reviewer')
        self.api_client = self.create_api_client()
        project_id = self.project.pk
        assert project_id is not None
        self.project_id = project_id
        self.url = f'/api/projects/{self.project_id}/settings/'

    def test_member_can_read_settings_with_stack_defaults(self):
        self.api_client.force_authenticate(user=self.developer)

        response = self.api_client.get(self.url)

        self.assertEqual(response.status_code, 200)
        response_data = self.response_data(response)
        self.assertEqual(response_data['project'], self.project_id)
        self.assertEqual(response_data['name'], 'ForgeFlow Demo')
        self.assertEqual(response_data['backend_target'], 'Django')
        self.assertEqual(response_data['django_version'], '6.0.6')
        self.assertEqual(response_data['frontend_framework'], 'React TypeScript')
        self.assertEqual(response_data['api_style'], 'Django REST Framework')
        self.assertEqual(response_data['database_target'], 'SQLite/PostgreSQL-compatible')
        self.assertIsNone(response_data['start_date'])
        self.assertIsNone(response_data['target_end_date'])
        self.assertEqual(response_data['environments'], {
            'development': {'url': '', 'description': ''},
            'staging': {'url': '', 'description': ''},
            'production': {'url': '', 'description': ''},
        })

    def test_developer_can_patch_settings_without_replacing_existing_json(self):
        self.api_client.force_authenticate(user=self.developer)

        response = self.api_client.patch(
            self.url,
            {
                'name': 'Renamed Project',
                'description': 'Updated description',
                'backend_target': 'Django',
                'django_version': '6.0.6',
                'frontend_framework': 'React TypeScript',
                'api_style': 'Django REST Framework',
                'database_target': 'PostgreSQL-compatible',
                'start_date': '2026-07-01',
                'target_end_date': '2026-09-30',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.project.refresh_from_db()
        self.assertEqual(self.project.name, 'Renamed Project')
        self.assertEqual(self.project.slug, 'forgeflow-demo')
        self.assertEqual(self.project.settings['progress'], 62)
        self.assertEqual(self.project.settings['lastBuildLabel'], '2 hours ago')
        self.assertEqual(self.project.settings['database_target'], 'PostgreSQL-compatible')
        self.assertEqual(self.response_data(response)['start_date'], '2026-07-01')
        self.assertTrue(Activity.objects.filter(
            project=self.project,
            user=self.developer,
            object_type='settings',
            activity_type='updated',
        ).exists())

    def test_environment_configuration_persists_without_replacing_other_settings(self):
        self.api_client.force_authenticate(user=self.developer)
        environments = {
            'development': {
                'url': 'http://localhost:5173',
                'description': 'Local development environment',
            },
            'staging': {
                'url': 'https://staging.example.com',
                'description': 'Shared review environment',
            },
            'production': {'url': '', 'description': ''},
        }

        response = self.api_client.patch(self.url, {'environments': environments}, format='json')

        self.assertEqual(response.status_code, 200)
        self.project.refresh_from_db()
        self.assertEqual(self.response_data(response)['environments'], environments)
        self.assertEqual(self.project.settings['environments'], environments)
        self.assertEqual(self.project.settings['progress'], 62)

    def test_environment_url_must_use_a_valid_http_or_https_url(self):
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.patch(
            self.url,
            {'environments': {'staging': {'url': 'not-a-url', 'description': ''}}},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('url', self.response_data(response)['environments']['staging'])

    def test_only_owner_can_invite_project_members(self):
        members_url = f'/api/projects/{self.project_id}/members/'
        self.api_client.force_authenticate(user=self.developer)

        blocked_response = self.api_client.post(
            members_url,
            {'identifier': self.outsider.username, 'role': 'developer'},
            format='json',
        )

        self.assertEqual(blocked_response.status_code, 403)
        self.assertFalse(ProjectInvitation.objects.filter(project=self.project).exists())

        self.api_client.force_authenticate(user=self.owner)
        allowed_response = self.api_client.post(
            members_url,
            {'identifier': self.outsider.username, 'role': 'developer'},
            format='json',
        )

        self.assertEqual(allowed_response.status_code, 201)
        self.assertEqual(self.response_data(allowed_response)['invitation']['invited_username'], self.outsider.username)

    def test_put_requires_stack_fields_and_rejects_invalid_date_order(self):
        self.api_client.force_authenticate(user=self.owner)

        missing_response = self.api_client.put(
            self.url,
            {'name': 'Incomplete Project'},
            format='json',
        )
        date_response = self.api_client.patch(
            self.url,
            {'start_date': '2026-10-01', 'target_end_date': '2026-09-30'},
            format='json',
        )

        self.assertEqual(missing_response.status_code, 400)
        self.assertIn('backend_target', self.response_data(missing_response))
        self.assertIn('database_target', self.response_data(missing_response))
        self.assertEqual(date_response.status_code, 400)
        self.assertEqual(
            self.response_data(date_response)['target_end_date'][0],
            'Target end date must be on or after the start date.',
        )

    def test_reviewer_can_read_but_cannot_update_settings(self):
        self.api_client.force_authenticate(user=self.reviewer)

        self.assertEqual(self.api_client.get(self.url).status_code, 200)
        update_response = self.api_client.patch(
            self.url,
            {'name': 'Blocked rename'},
            format='json',
        )

        self.assertEqual(update_response.status_code, 403)

    def test_outsider_cannot_read_or_update_settings(self):
        self.api_client.force_authenticate(user=self.outsider)

        self.assertEqual(self.api_client.get(self.url).status_code, 404)
        self.assertEqual(
            self.api_client.patch(self.url, {'name': 'Blocked'}, format='json').status_code,
            404,
        )


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class ProjectSearchApiTests(APIDataTestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username='owner', password='testpass', first_name='Olivia', last_name='Owens',
        )
        self.reviewer = user_model.objects.create_user(username='reviewer', password='testpass')
        self.outsider = user_model.objects.create_user(username='outsider', password='testpass')
        self.project = Project.objects.create(name='ForgeFlow Demo', slug='forgeflow-demo', created_by=self.owner)
        ProjectMember.objects.create(project=self.project, user=self.owner, role='owner')
        ProjectMember.objects.create(project=self.project, user=self.reviewer, role='reviewer')

        self.model = ModelDefinition.objects.create(project=self.project, name='Invoice', app_label='billing')
        RouteDefinition.objects.create(model=self.model, project=self.project, url_pattern='/billing/invoices/')
        self.task = Task.objects.create(project=self.project, title='Fix invoice totals', owner=self.owner)
        self.thread = DiscussionThread.objects.create(project=self.project, title='Invoice rounding bug')

        self.api_client = self.create_api_client()
        project_id = self.project.pk
        assert project_id is not None
        self.project_id = project_id
        self.url = f'/api/projects/{self.project_id}/search/'

    def test_search_matches_models_routes_tasks_discussions_and_members(self):
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.get(self.url, {'q': 'invoice'})

        self.assertEqual(response.status_code, 200)
        response_data = self.response_data(response)
        self.assertEqual(response_data['query'], 'invoice')
        self.assertEqual(
            {entry['label'] for entry in response_data['models_routing']},
            {'billing.Invoice', '/billing/invoices/'},
        )
        self.assertEqual([entry['label'] for entry in response_data['tasks']], ['Fix invoice totals'])
        self.assertEqual([entry['label'] for entry in response_data['discussions']], ['Invoice rounding bug'])

    def test_search_matches_team_members_by_name(self):
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.get(self.url, {'q': 'Owens'})

        self.assertEqual([entry['label'] for entry in self.response_data(response)['team_members']], ['Olivia Owens'])

    def test_short_query_returns_empty_results_without_querying(self):
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.get(self.url, {'q': 'i'})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.response_data(response), {
            'query': 'i', 'models_routing': [], 'tasks': [], 'discussions': [], 'team_members': [],
        })

    def test_reviewer_can_search(self):
        self.api_client.force_authenticate(user=self.reviewer)

        response = self.api_client.get(self.url, {'q': 'invoice'})

        self.assertEqual(response.status_code, 200)
        self.assertTrue(self.response_data(response)['tasks'])

    def test_outsider_cannot_search(self):
        self.api_client.force_authenticate(user=self.outsider)

        response = self.api_client.get(self.url, {'q': 'invoice'})

        self.assertEqual(response.status_code, 404)


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class DashboardNotificationsSeenTests(APIDataTestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(username='owner', password='testpass')
        self.outsider = user_model.objects.create_user(username='outsider', password='testpass')
        self.project = Project.objects.create(name='ForgeFlow Demo', slug='forgeflow-demo', created_by=self.owner)
        self.membership = ProjectMember.objects.create(project=self.project, user=self.owner, role='owner')
        Activity.objects.create(project=self.project, user=self.owner, description='First activity')

        self.api_client = self.create_api_client()
        self.metrics_url = f'/api/projects/metrics/?project={self.project.slug}'
        project_id = self.project.pk
        assert project_id is not None
        self.project_id = project_id
        self.seen_url = f'/api/projects/{self.project_id}/notifications/seen/'

    def test_unseen_member_counts_all_recent_activity_as_unread(self):
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.get(self.metrics_url)

        self.assertEqual(self.response_data(response)['navigation']['notificationCount'], 1)

    def test_marking_seen_clears_count_until_new_activity_arrives(self):
        self.api_client.force_authenticate(user=self.owner)

        seen_response = self.api_client.post(self.seen_url)
        self.assertEqual(seen_response.status_code, 200)
        self.assertIsNotNone(self.response_data(seen_response)['notifications_seen_at'])

        after_seen = self.api_client.get(self.metrics_url)
        self.assertEqual(self.response_data(after_seen)['navigation']['notificationCount'], 0)

        Activity.objects.create(project=self.project, user=self.owner, description='New activity after seen')

        after_new_activity = self.api_client.get(self.metrics_url)
        self.assertEqual(self.response_data(after_new_activity)['navigation']['notificationCount'], 1)

    def test_seen_state_persists_across_requests(self):
        self.api_client.force_authenticate(user=self.owner)
        self.api_client.post(self.seen_url)

        self.membership.refresh_from_db()
        self.assertIsNotNone(self.membership.notifications_seen_at)

        second_request = self.api_client.get(self.metrics_url)
        self.assertEqual(self.response_data(second_request)['navigation']['notificationCount'], 0)

    def test_outsider_cannot_mark_notifications_seen(self):
        self.api_client.force_authenticate(user=self.outsider)

        response = self.api_client.post(self.seen_url)

        self.assertEqual(response.status_code, 404)
        self.membership.refresh_from_db()
        self.assertIsNone(self.membership.notifications_seen_at)


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class ProjectActivityApiTests(APIDataTestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username='activity_owner', email='owner@example.com',
            first_name='Maya', last_name='Chen', password='testpass',
        )
        self.reviewer = user_model.objects.create_user(username='activity_reviewer', password='testpass')
        self.outsider = user_model.objects.create_user(username='activity_outsider', password='testpass')
        self.project = Project.objects.create(name='Activity Demo', slug='activity-demo', created_by=self.owner)
        ProjectMember.objects.create(project=self.project, user=self.owner, role='owner')
        ProjectMember.objects.create(project=self.project, user=self.reviewer, role='reviewer')
        self.api_client = self.create_api_client()
        project_id = self.project.pk
        owner_id = self.owner.pk
        outsider_id = self.outsider.pk
        assert project_id is not None
        assert owner_id is not None
        assert outsider_id is not None
        self.project_id = project_id
        self.owner_id = owner_id
        self.outsider_id = outsider_id
        self.url = f'/api/projects/{self.project_id}/activities/'

        self.task_activity = Activity.objects.create(
            project=self.project,
            user=self.owner,
            activity_type='moved',
            description='Moved task Review API schema to In Review',
            object_type='task',
            object_id='42',
            target_name='Review API schema',
            metadata={'old_status': 'in_progress', 'new_status': 'in_review'},
        )
        self.settings_activity = Activity.objects.create(
            project=self.project,
            user=self.owner,
            activity_type='updated',
            description='Updated project settings',
            object_type='settings',
            object_id=str(self.project_id),
            target_name=self.project.name,
        )

    def test_member_and_reviewer_can_list_but_outsider_cannot(self):
        self.api_client.force_authenticate(user=self.owner)
        member_response = self.api_client.get(self.url)
        self.assertEqual(member_response.status_code, 200)
        response_data = self.response_data(member_response)
        self.assertIsInstance(response_data, list)
        self.assertEqual(response_data[0]['actor']['display_name'], 'Maya Chen')
        self.assertEqual(response_data[0]['action'], 'updated')
        self.assertEqual(response_data[0]['summary'], 'Updated project settings')

        self.api_client.force_authenticate(user=self.reviewer)
        self.assertEqual(self.api_client.get(self.url).status_code, 200)

        self.api_client.force_authenticate(user=self.outsider)
        self.assertEqual(self.api_client.get(self.url).status_code, 404)

    def test_filters_search_actor_dates_and_ordering(self):
        yesterday = timezone.now() - timedelta(days=1)
        Activity.objects.filter(pk=self.task_activity.pk).update(created_at=yesterday)
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.get(self.url, {
            'search': 'schema',
            'action': 'moved',
            'object_type': 'task',
            'actor': self.owner_id,
            'date_from': yesterday.date().isoformat(),
            'date_to': yesterday.date().isoformat(),
            'ordering': 'created_at',
        })

        self.assertEqual(response.status_code, 200)
        task_activity_id = self.task_activity.pk
        assert task_activity_id is not None
        self.assertEqual([item['id'] for item in self.response_data(response)], [task_activity_id])

    def test_paginated_response_is_opt_in_and_page_size_is_honored(self):
        Activity.objects.bulk_create([
            Activity(project=self.project, user=self.owner, description=f'Activity {index}')
            for index in range(23)
        ])
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.get(self.url, {'page': 1, 'page_size': 10})

        self.assertEqual(response.status_code, 200)
        response_data = self.response_data(response)
        self.assertEqual(response_data['count'], 25)
        self.assertEqual(len(response_data['results']), 10)
        self.assertIsNotNone(response_data['next'])

    def test_invalid_filter_values_return_400(self):
        self.api_client.force_authenticate(user=self.owner)

        self.assertEqual(self.api_client.get(self.url, {'actor': 'not-an-id'}).status_code, 400)
        self.assertEqual(self.api_client.get(self.url, {'date_from': '06/30/2026'}).status_code, 400)
        self.assertEqual(self.api_client.get(self.url, {'ordering': 'description'}).status_code, 400)

    def test_task_status_change_creates_normalized_activity(self):
        task = Task.objects.create(project=self.project, title='Ship activity page', owner=self.owner)
        task_id = task.pk
        assert task_id is not None
        self.api_client.force_authenticate(user=self.owner)

        response = self.api_client.patch(
            f'/api/projects/{self.project_id}/tasks/{task_id}/',
            {'status': 'in_progress'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        activity = Activity.objects.filter(project=self.project, object_id=str(task_id)).latest('created_at')
        self.assertEqual(activity.activity_type, 'moved')
        self.assertEqual(activity.object_type, 'task')
        self.assertEqual(activity.target_name, task.title)

    def test_accepting_invitation_creates_member_activity(self):
        invitation = ProjectInvitation.objects.create(
            project=self.project,
            invited_user=self.outsider,
            invited_by=self.owner,
            role='developer',
        )
        invitation_id = invitation.pk
        assert invitation_id is not None
        self.api_client.force_authenticate(user=self.outsider)

        response = self.api_client.post(
            f'/api/invitations/{invitation_id}/respond/',
            {'action': 'accept'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(Activity.objects.filter(
            project=self.project,
            user=self.outsider,
            activity_type='member_added',
            object_type='member',
            object_id=str(self.outsider_id),
        ).exists())
