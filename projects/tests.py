from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from comments.models import DiscussionThread
from models_routing.models import ModelDefinition, RouteDefinition

from .models import Project, ProjectInvitation, ProjectMember, Task


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class ProjectSettingsApiTests(TestCase):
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
        self.client = APIClient()
        self.url = f'/api/projects/{self.project.id}/settings/'

    def test_member_can_read_settings_with_stack_defaults(self):
        self.client.force_authenticate(user=self.developer)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['project'], self.project.id)
        self.assertEqual(response.data['name'], 'ForgeFlow Demo')
        self.assertEqual(response.data['backend_target'], 'Django')
        self.assertEqual(response.data['django_version'], '6.0.6')
        self.assertEqual(response.data['frontend_framework'], 'React TypeScript')
        self.assertEqual(response.data['api_style'], 'Django REST Framework')
        self.assertEqual(response.data['database_target'], 'SQLite/PostgreSQL-compatible')
        self.assertIsNone(response.data['start_date'])
        self.assertIsNone(response.data['target_end_date'])
        self.assertEqual(response.data['environments'], {
            'development': {'url': '', 'description': ''},
            'staging': {'url': '', 'description': ''},
            'production': {'url': '', 'description': ''},
        })

    def test_developer_can_patch_settings_without_replacing_existing_json(self):
        self.client.force_authenticate(user=self.developer)

        response = self.client.patch(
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
        self.assertEqual(response.data['start_date'], '2026-07-01')

    def test_environment_configuration_persists_without_replacing_other_settings(self):
        self.client.force_authenticate(user=self.developer)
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

        response = self.client.patch(self.url, {'environments': environments}, format='json')

        self.assertEqual(response.status_code, 200)
        self.project.refresh_from_db()
        self.assertEqual(response.data['environments'], environments)
        self.assertEqual(self.project.settings['environments'], environments)
        self.assertEqual(self.project.settings['progress'], 62)

    def test_environment_url_must_use_a_valid_http_or_https_url(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.patch(
            self.url,
            {'environments': {'staging': {'url': 'not-a-url', 'description': ''}}},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('url', response.data['environments']['staging'])

    def test_only_owner_can_invite_project_members(self):
        members_url = f'/api/projects/{self.project.id}/members/'
        self.client.force_authenticate(user=self.developer)

        blocked_response = self.client.post(
            members_url,
            {'identifier': self.outsider.username, 'role': 'developer'},
            format='json',
        )

        self.assertEqual(blocked_response.status_code, 403)
        self.assertFalse(ProjectInvitation.objects.filter(project=self.project).exists())

        self.client.force_authenticate(user=self.owner)
        allowed_response = self.client.post(
            members_url,
            {'identifier': self.outsider.username, 'role': 'developer'},
            format='json',
        )

        self.assertEqual(allowed_response.status_code, 201)
        self.assertEqual(allowed_response.data['invitation']['invited_username'], self.outsider.username)

    def test_put_requires_stack_fields_and_rejects_invalid_date_order(self):
        self.client.force_authenticate(user=self.owner)

        missing_response = self.client.put(
            self.url,
            {'name': 'Incomplete Project'},
            format='json',
        )
        date_response = self.client.patch(
            self.url,
            {'start_date': '2026-10-01', 'target_end_date': '2026-09-30'},
            format='json',
        )

        self.assertEqual(missing_response.status_code, 400)
        self.assertIn('backend_target', missing_response.data)
        self.assertIn('database_target', missing_response.data)
        self.assertEqual(date_response.status_code, 400)
        self.assertEqual(
            date_response.data['target_end_date'][0],
            'Target end date must be on or after the start date.',
        )

    def test_reviewer_can_read_but_cannot_update_settings(self):
        self.client.force_authenticate(user=self.reviewer)

        self.assertEqual(self.client.get(self.url).status_code, 200)
        update_response = self.client.patch(
            self.url,
            {'name': 'Blocked rename'},
            format='json',
        )

        self.assertEqual(update_response.status_code, 403)

    def test_outsider_cannot_read_or_update_settings(self):
        self.client.force_authenticate(user=self.outsider)

        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.assertEqual(
            self.client.patch(self.url, {'name': 'Blocked'}, format='json').status_code,
            404,
        )
