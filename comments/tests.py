from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from projects.models import Activity, Project, ProjectMember, Task

from .models import Comment, DiscussionThread


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class DiscussionApiTests(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(username='owner', password='testpass')
        self.developer = user_model.objects.create_user(username='developer', password='testpass')
        self.reviewer = user_model.objects.create_user(username='reviewer', password='testpass')
        self.outsider = user_model.objects.create_user(username='outsider', password='testpass')
        self.project = Project.objects.create(
            name='Discussion Project',
            slug='discussion-project',
            created_by=self.owner,
        )
        ProjectMember.objects.create(project=self.project, user=self.owner, role='owner')
        ProjectMember.objects.create(project=self.project, user=self.developer, role='developer')
        ProjectMember.objects.create(project=self.project, user=self.reviewer, role='reviewer')
        self.client = APIClient()
        self.list_url = f'/api/projects/{self.project.id}/discussions/'

    def create_thread(self, user=None, title='Review customer endpoint'):
        self.client.force_authenticate(user=user or self.owner)
        return self.client.post(
            self.list_url,
            {
                'title': title,
                'target_type': 'endpoint',
                'target_object_id': '12',
                'target_label': 'PATCH /api/customers/:id/',
                'body': 'Should this endpoint require an approval step?',
            },
            format='json',
        )

    def test_member_can_create_and_list_thread_with_first_comment(self):
        response = self.create_thread(self.developer)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['comment_count'], 1)
        self.assertEqual(
            response.data['latest_comment_body'],
            'Should this endpoint require an approval step?',
        )
        thread = DiscussionThread.objects.get(pk=response.data['id'])
        self.assertEqual(thread.created_by, self.developer)
        self.assertEqual(thread.discussion_comments.get().project, self.project)
        self.assertTrue(
            Activity.objects.filter(
                project=self.project,
                user=self.developer,
                description='Created discussion: Review customer endpoint',
            ).exists()
        )

        list_response = self.client.get(self.list_url)
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.data), 1)
        self.assertEqual(list_response.data[0]['title'], 'Review customer endpoint')

    def test_create_validates_required_fields_and_target_type(self):
        self.client.force_authenticate(user=self.owner)

        empty_response = self.client.post(
            self.list_url,
            {'title': ' ', 'target_type': 'project', 'body': ' '},
            format='json',
        )
        invalid_target_response = self.client.post(
            self.list_url,
            {'title': 'Question', 'target_type': 'route', 'body': 'First message'},
            format='json',
        )

        self.assertEqual(empty_response.status_code, 400)
        self.assertIn('title', empty_response.data)
        self.assertIn('body', empty_response.data)
        self.assertEqual(invalid_target_response.status_code, 400)
        self.assertIn('target_type', invalid_target_response.data)
        self.assertEqual(DiscussionThread.objects.count(), 0)

    def test_member_can_read_and_add_chronological_comments(self):
        thread_id = self.create_thread(self.owner).data['id']
        comments_url = f'{self.list_url}{thread_id}/comments/'
        self.client.force_authenticate(user=self.reviewer)

        create_response = self.client.post(
            comments_url,
            {'body': 'I agree; document the permission requirement.'},
            format='json',
        )
        list_response = self.client.get(comments_url)

        self.assertEqual(create_response.status_code, 201)
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.data), 2)
        self.assertEqual(list_response.data[1]['author_username'], 'reviewer')
        self.assertEqual(
            Activity.objects.filter(project=self.project, activity_type='commented').count(),
            1,
        )

    def test_owner_and_developer_can_resolve_and_reopen(self):
        thread_id = self.create_thread(self.owner).data['id']
        detail_url = f'{self.list_url}{thread_id}/'
        self.client.force_authenticate(user=self.developer)

        resolve_response = self.client.patch(detail_url, {'status': 'resolved'}, format='json')
        self.assertEqual(resolve_response.status_code, 200)
        self.assertEqual(resolve_response.data['status'], 'resolved')
        self.assertIsNotNone(resolve_response.data['resolved_at'])

        reopen_response = self.client.patch(detail_url, {'status': 'open'}, format='json')
        self.assertEqual(reopen_response.status_code, 200)
        self.assertEqual(reopen_response.data['status'], 'open')
        self.assertIsNone(reopen_response.data['resolved_at'])
        self.assertEqual(
            Activity.objects.filter(
                project=self.project,
                description__in=[
                    'Resolved discussion: Review customer endpoint',
                    'Reopened discussion: Review customer endpoint',
                ],
            ).count(),
            2,
        )

    def test_reviewer_can_create_and_comment_but_cannot_change_status(self):
        create_response = self.create_thread(self.reviewer, title='Reviewer question')
        self.assertEqual(create_response.status_code, 201)
        detail_url = f"{self.list_url}{create_response.data['id']}/"

        status_response = self.client.patch(detail_url, {'status': 'resolved'}, format='json')

        self.assertEqual(status_response.status_code, 403)

    def test_outsider_cannot_access_discussion_endpoints(self):
        thread_id = self.create_thread(self.owner).data['id']
        detail_url = f'{self.list_url}{thread_id}/'
        comments_url = f'{detail_url}comments/'
        self.client.force_authenticate(user=self.outsider)

        self.assertEqual(self.client.get(self.list_url).status_code, 404)
        self.assertEqual(self.client.get(detail_url).status_code, 404)
        self.assertEqual(self.client.get(comments_url).status_code, 404)
        self.assertEqual(
            self.client.post(
                self.list_url,
                {'title': 'Blocked', 'target_type': 'project', 'body': 'No access'},
                format='json',
            ).status_code,
            404,
        )

    def test_existing_entity_comment_shape_remains_supported(self):
        task = Task.objects.create(project=self.project, title='Existing comment target')
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            '/api/comments/',
            {'entity_type': 'task', 'entity_id': task.id, 'body': 'Existing API comment.'},
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        comment = Comment.objects.get(pk=response.data['id'])
        self.assertIsNone(comment.thread_id)
        self.assertEqual(comment.object_id, task.id)
