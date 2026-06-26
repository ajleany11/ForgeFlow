from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from projects.models import Project, ProjectMember

from .models import GitIntegration
from .services import GitSyncError, _parse_github_owner_repo, sync_github_repository

User = get_user_model()


class GitHubUrlParsingTests(TestCase):
    def test_parses_owner_and_repo(self):
        self.assertEqual(_parse_github_owner_repo('https://github.com/django/django'), ('django', 'django'))

    def test_parses_url_with_trailing_slash_and_dot_git(self):
        self.assertEqual(_parse_github_owner_repo('https://github.com/django/django.git'), ('django', 'django'))
        self.assertEqual(_parse_github_owner_repo('https://github.com/django/django/'), ('django', 'django'))

    def test_rejects_non_github_url(self):
        self.assertIsNone(_parse_github_owner_repo('https://gitlab.com/django/django'))


class SyncGithubRepositoryTests(TestCase):
    def setUp(self):
        self.project = Project.objects.create(name='SyncProject', slug='sync-project')
        self.integration = GitIntegration.objects.create(
            project=self.project, provider='github',
            repository_url='https://github.com/django/django', default_branch='main',
        )

    @patch('git_integration.services._github_get')
    def test_sync_returns_repo_and_commit_data(self, mock_get):
        mock_get.side_effect = [
            {
                'full_name': 'django/django', 'html_url': 'https://github.com/django/django',
                'description': 'The web framework.', 'default_branch': 'main',
                'stargazers_count': 100, 'open_issues_count': 5, 'pushed_at': '2026-01-01T00:00:00Z',
            },
            [{
                'sha': 'abc123', 'html_url': 'https://github.com/django/django/commit/abc123',
                'commit': {'message': 'Fix bug', 'author': {'name': 'Jane Doe', 'date': '2026-01-01T00:00:00Z'}},
            }],
        ]
        data = sync_github_repository(self.integration)
        self.assertEqual(data['full_name'], 'django/django')
        self.assertEqual(data['stargazers_count'], 100)
        self.assertEqual(data['last_commit']['sha'], 'abc123')
        self.assertEqual(data['last_commit']['author'], 'Jane Doe')

    @patch('git_integration.services._github_get')
    def test_sync_handles_repo_with_no_commits(self, mock_get):
        mock_get.side_effect = [
            {'full_name': 'django/django', 'default_branch': 'main'},
            [],
        ]
        data = sync_github_repository(self.integration)
        self.assertIsNone(data['last_commit'])

    def test_sync_rejects_non_github_provider(self):
        self.integration.provider = 'gitlab'
        with self.assertRaises(GitSyncError):
            sync_github_repository(self.integration)

    def test_sync_rejects_unparseable_url(self):
        self.integration.repository_url = 'https://github.com/'
        with self.assertRaises(GitSyncError):
            sync_github_repository(self.integration)


class GitIntegrationEndpointTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='git_owner', password='pw12345')
        self.reviewer = User.objects.create_user(username='git_reviewer', password='pw12345')

        self.project = Project.objects.create(name='GitEndpointProject', slug='git-endpoint-project', created_by=self.owner)
        ProjectMember.objects.get_or_create(project=self.project, user=self.owner, defaults={'role': 'owner'})
        ProjectMember.objects.get_or_create(project=self.project, user=self.reviewer, defaults={'role': 'reviewer'})

        self.client = APIClient()

    def test_connect_repository(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post('/api/git-integration/', {
            'project': self.project.id,
            'provider': 'github',
            'repository_url': 'https://github.com/django/django',
            'default_branch': 'main',
            'access_token': 'secret-token',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['repository_url'], 'https://github.com/django/django')
        self.assertTrue(response.data['has_access_token'])
        self.assertNotIn('access_token', response.data)

        stored = GitIntegration.objects.get(project=self.project)
        self.assertEqual(stored.access_token, 'secret-token')
        self.assertEqual(stored.connected_by, self.owner)

    def test_cannot_connect_same_project_twice(self):
        self.client.force_authenticate(user=self.owner)
        payload = {'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b'}
        self.client.post('/api/git-integration/', payload, format='json')
        response = self.client.post('/api/git-integration/', payload, format='json')
        self.assertEqual(response.status_code, 400)

    def test_reviewer_can_view_but_not_connect_or_disconnect(self):
        self.client.force_authenticate(user=self.owner)
        resp = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        integration_id = resp.data['id']

        self.client.force_authenticate(user=self.reviewer)
        response = self.client.get('/api/git-integration/', {'project': self.project.id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

        response = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/x/y',
        }, format='json')
        self.assertEqual(response.status_code, 403)  # reviewers can't connect, regardless of duplicate-check

        response = self.client.delete(f'/api/git-integration/{integration_id}/')
        self.assertEqual(response.status_code, 403)

    def test_update_repository_settings(self):
        self.client.force_authenticate(user=self.owner)
        resp = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        integration_id = resp.data['id']

        response = self.client.patch(f'/api/git-integration/{integration_id}/', {
            'default_branch': 'develop',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['default_branch'], 'develop')

    def test_disconnect_repository(self):
        self.client.force_authenticate(user=self.owner)
        resp = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        integration_id = resp.data['id']

        response = self.client.delete(f'/api/git-integration/{integration_id}/')
        self.assertEqual(response.status_code, 204)
        self.assertFalse(GitIntegration.objects.filter(id=integration_id).exists())

    @patch('git_integration.views.sync_github_repository')
    def test_sync_success_updates_record(self, mock_sync):
        mock_sync.return_value = {'full_name': 'a/b', 'stargazers_count': 1, 'last_commit': None}
        self.client.force_authenticate(user=self.owner)
        resp = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        integration_id = resp.data['id']

        response = self.client.post(f'/api/git-integration/{integration_id}/sync/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['last_sync_status'], 'success')
        self.assertEqual(response.data['sync_data']['full_name'], 'a/b')

    @patch('git_integration.views.sync_github_repository')
    def test_sync_failure_records_error(self, mock_sync):
        mock_sync.side_effect = GitSyncError('Repository not found on GitHub.')
        self.client.force_authenticate(user=self.owner)
        resp = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        integration_id = resp.data['id']

        response = self.client.post(f'/api/git-integration/{integration_id}/sync/')
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.data['last_sync_status'], 'error')
        self.assertIn('not found', response.data['last_sync_error'])

    def test_reviewer_cannot_sync(self):
        self.client.force_authenticate(user=self.owner)
        resp = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        integration_id = resp.data['id']

        self.client.force_authenticate(user=self.reviewer)
        response = self.client.post(f'/api/git-integration/{integration_id}/sync/')
        self.assertEqual(response.status_code, 403)

    def test_outsider_cannot_see_or_connect(self):
        outsider = User.objects.create_user(username='git_outsider', password='pw12345')
        self.client.force_authenticate(user=outsider)
        response = self.client.get('/api/git-integration/', {'project': self.project.id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 0)

        response = self.client.post('/api/git-integration/', {
            'project': self.project.id, 'provider': 'github', 'repository_url': 'https://github.com/a/b',
        }, format='json')
        self.assertEqual(response.status_code, 400)  # 'project' not in the outsider-scoped queryset
