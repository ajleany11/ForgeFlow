from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from models_routing.models import FieldDefinition, ModelDefinition, RouteDefinition


class APIDesignerPreviewTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(username='previewuser', password='testpass')
        self.client.force_authenticate(user=self.user)

        from projects.models import Project

        project = Project.objects.create(name='APIDesigner Project', slug='api-designer', created_by=self.user)
        self.model = ModelDefinition.objects.create(project=project, name='TestModel', app_label='testapp')
        FieldDefinition.objects.create(model=self.model, name='title', field_type='char', required=True)
        FieldDefinition.objects.create(model=self.model, name='count', field_type='int')

        self.route = RouteDefinition.objects.create(
            model=self.model,
            project=project,
            url_pattern='/preview-route/',
            methods=['GET'],
            description='Preview route',
        )

    def test_preview_from_model_definition(self):
        response = self.client.post(
            '/api/api-designer/preview/',
            data={'model_definition': self.model.id},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn('serializer', response.data)
        self.assertIn('viewset', response.data)
        self.assertIn('router', response.data)
        self.assertIn('class TestModelSerializer', response.data['serializer'])
        self.assertIn('class TestModelViewSet', response.data['viewset'])

    def test_preview_from_route_definition(self):
        response = self.client.post(
            '/api/api-designer/preview/',
            data={'route_definition': self.route.id},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn('testmodels', response.data['router'])
        self.assertIn('TestModelSerializer', response.data['serializer'])
