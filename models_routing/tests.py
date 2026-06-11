from django.test import TestCase

from api_designer.models import ApiEndpoint
from .models import ModelDefinition, RouteDefinition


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
