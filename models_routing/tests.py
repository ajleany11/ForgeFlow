from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APITestCase

from api_designer.models import ApiEndpoint
from projects.models import Project, ProjectMember
from .models import FieldDefinition, ModelDefinition, RouteDefinition


class RouteDefinitionAutoGenerationTests(TestCase):
    def setUp(self):
        from projects.models import Project

        project = Project.objects.create(name='MRProject', slug='mr-project')
        self.model_definition = ModelDefinition.objects.create(
            project=project,
            name='TestModel',
            app_label='testapp',
        )

    def test_create_route_generates_api_endpoints(self):
        route = RouteDefinition.objects.create(
            model=self.model_definition,
            url_pattern='/test-route/',
            methods=['GET', 'POST'],
            description='Test route generation',
        )

        endpoints = ApiEndpoint.objects.filter(route_definition=route)
        self.assertEqual(endpoints.count(), 2)
        self.assertTrue(endpoints.filter(path='/test-route/', method='GET').exists())
        self.assertTrue(endpoints.filter(path='/test-route/', method='POST').exists())

    def test_update_route_syncs_endpoints(self):
        route = RouteDefinition.objects.create(
            model=self.model_definition,
            url_pattern='/sync-route/',
            methods=['GET', 'POST'],
            description='Sync test',
        )

        route.url_pattern = '/updated-route/'
        route.methods = ['GET', 'PATCH']
        route.save()

        self.assertTrue(ApiEndpoint.objects.filter(route_definition=route, path='/updated-route/', method='GET').exists())
        self.assertTrue(ApiEndpoint.objects.filter(route_definition=route, path='/updated-route/', method='PATCH').exists())
        self.assertFalse(ApiEndpoint.objects.filter(route_definition=route, path='/sync-route/', method='POST').exists())

    def test_delete_route_removes_endpoints(self):
        route = RouteDefinition.objects.create(
            model=self.model_definition,
            url_pattern='/delete-route/',
            methods=['GET'],
            description='Delete sync test',
        )

        self.assertEqual(ApiEndpoint.objects.filter(route_definition=route).count(), 1)
        route.delete()
        self.assertEqual(ApiEndpoint.objects.filter(route_definition=route).count(), 0)


class FieldDefinitionAPITests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(username='field-owner', password='testpass')
        self.outsider = user_model.objects.create_user(username='field-outsider', password='testpass')
        self.member = user_model.objects.create_user(username='field-member', password='testpass')
        self.project = Project.objects.create(name='Field Project', slug='field-project', created_by=self.owner)
        ProjectMember.objects.create(project=self.project, user=self.member)
        self.model_definition = ModelDefinition.objects.create(
            project=self.project,
            name='Customer',
            app_label='crm',
        )
        self.field = FieldDefinition.objects.create(
            model=self.model_definition,
            name='email',
            field_type='email',
            required=True,
            unique=True,
            order=0,
        )
        self.list_url = f'/api/models-routing/models/{self.model_definition.id}/fields/'
        self.detail_url = f'{self.list_url}{self.field.id}/'

    def test_authenticated_member_can_list_fields(self):
        self.client.force_authenticate(user=self.member)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['name'], 'email')

    def test_owner_can_create_field_without_model_in_payload(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            self.list_url,
            {
                'name': 'display_name',
                'field_type': 'char',
                'required': True,
                'unique': False,
                'default': '',
                'help_text': 'Shown in the customer list.',
                'order': 1,
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['model'], self.model_definition.id)
        self.assertTrue(FieldDefinition.objects.filter(model=self.model_definition, name='display_name').exists())

    def test_owner_can_persist_indexed_field_metadata(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.patch(self.detail_url, {'indexed': True}, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['indexed'])
        self.field.refresh_from_db()
        self.assertTrue(self.field.indexed)

    def test_owner_can_update_and_delete_field(self):
        self.client.force_authenticate(user=self.owner)

        update_response = self.client.patch(
            self.detail_url,
            {'name': 'primary_email', 'order': 2},
            format='json',
        )
        delete_response = self.client.delete(self.detail_url)

        self.assertEqual(update_response.status_code, 200)
        self.assertEqual(update_response.data['name'], 'primary_email')
        self.assertEqual(delete_response.status_code, 204)
        self.assertFalse(FieldDefinition.objects.filter(pk=self.field.pk).exists())

    def test_outsider_cannot_access_project_fields(self):
        self.client.force_authenticate(user=self.outsider)

        self.assertEqual(self.client.get(self.list_url).status_code, 404)
        self.assertEqual(self.client.get(self.detail_url).status_code, 404)
        self.assertEqual(
            self.client.post(
                self.list_url,
                {'name': 'blocked', 'field_type': 'char', 'order': 0},
                format='json',
            ).status_code,
            404,
        )

    def test_rejects_duplicate_reserved_invalid_type_and_negative_order(self):
        self.client.force_authenticate(user=self.owner)

        duplicate_response = self.client.post(
            self.list_url,
            {'name': 'EMAIL', 'field_type': 'char', 'order': 1},
            format='json',
        )
        reserved_response = self.client.post(
            self.list_url,
            {'name': 'class', 'field_type': 'char', 'order': 1},
            format='json',
        )
        invalid_type_response = self.client.post(
            self.list_url,
            {'name': 'status', 'field_type': 'unsupported', 'order': 1},
            format='json',
        )
        negative_order_response = self.client.post(
            self.list_url,
            {'name': 'status', 'field_type': 'char', 'order': -1},
            format='json',
        )

        self.assertEqual(duplicate_response.status_code, 400)
        self.assertIn('name', duplicate_response.data)
        self.assertEqual(reserved_response.status_code, 400)
        self.assertIn('name', reserved_response.data)
        self.assertEqual(invalid_type_response.status_code, 400)
        self.assertIn('field_type', invalid_type_response.data)
        self.assertEqual(negative_order_response.status_code, 400)
        self.assertIn('order', negative_order_response.data)
