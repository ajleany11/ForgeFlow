from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from projects.models import Project
from ui_builder.models import ComponentBinding, Page, PageComponent


class UIBuilderBindingTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(username='uibuilder', password='testpass')
        self.client.force_authenticate(user=self.user)
        self.project = Project.objects.create(
            name='UI Builder Project',
            slug='ui-builder-project',
            created_by=self.user,
        )
        self.page = Page.objects.create(
            project=self.project,
            name='Dashboard',
            slug='dashboard',
        )
        self.component = PageComponent.objects.create(
            page=self.page,
            component_id='customers-table',
            component_type='table',
            label='Customers Table',
        )

    def test_nested_binding_create_and_update_have_request_context(self):
        create_response = self.client.post(
            f'/api/ui-builder/components/{self.component.id}/bindings/',
            data={
                'binding_type': 'field',
                'source': 'model:2',
                'property_name': 'rows',
                'settings': {
                    'sourceKind': 'model',
                    'modelId': 2,
                    'fields': ['name'],
                    'componentType': 'table',
                },
            },
            format='json',
        )

        self.assertEqual(create_response.status_code, 201)
        self.assertEqual(create_response.data['component'], self.component.id)
        self.assertEqual(create_response.data['settings']['fields'], ['name'])

        binding = ComponentBinding.objects.get(id=create_response.data['id'])
        update_response = self.client.patch(
            f'/api/ui-builder/components/{self.component.id}/bindings/{binding.id}/',
            data={
                'binding_type': 'field',
                'source': 'model:2',
                'property_name': 'rows',
                'settings': {
                    'sourceKind': 'model',
                    'modelId': 2,
                    'fields': ['name', 'email'],
                    'componentType': 'table',
                },
            },
            format='json',
        )

        self.assertEqual(update_response.status_code, 200)
        self.assertEqual(update_response.data['settings']['fields'], ['name', 'email'])
