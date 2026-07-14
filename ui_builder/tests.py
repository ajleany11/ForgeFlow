from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from projects.models import Project, ProjectMember
from .models import ComponentBinding, Page, PageComponent

User = get_user_model()


class ComponentBindingApiTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='binding_owner', password='pw12345')
        self.project = Project.objects.create(name='Binding Project', slug='binding-project', created_by=self.user)
        ProjectMember.objects.get_or_create(project=self.project, user=self.user, defaults={'role': 'owner'})
        self.page = Page.objects.create(project=self.project, name='Books', slug='books')
        self.component = PageComponent.objects.create(
            page=self.page,
            component_id='books-table',
            component_type='table',
            label='Books Table',
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_nested_binding_create_update_and_delete(self):
        create_response = self.client.post(
            f'/api/ui-builder/components/{self.component.id}/bindings/',
            {
                'binding_type': 'context',
                'source': 'model:7',
                'property_name': 'data',
                'settings': {},
            },
            format='json',
        )

        self.assertEqual(create_response.status_code, 201)
        self.assertEqual(create_response.data['component'], self.component.id)
        self.assertEqual(create_response.data['source'], 'model:7')
        self.assertEqual(create_response.data['property_name'], 'data')
        self.assertEqual(create_response.data['settings'], {})

        binding = ComponentBinding.objects.get(component=self.component)
        update_response = self.client.patch(
            f'/api/ui-builder/components/{self.component.id}/bindings/{binding.id}/',
            {'source': 'endpoint:9'},
            format='json',
        )

        self.assertEqual(update_response.status_code, 200)
        self.assertEqual(update_response.data['source'], 'endpoint:9')
        binding.refresh_from_db()
        self.assertEqual(binding.source, 'endpoint:9')

        delete_response = self.client.delete(
            f'/api/ui-builder/components/{self.component.id}/bindings/{binding.id}/',
        )

        self.assertEqual(delete_response.status_code, 204)
        self.assertFalse(ComponentBinding.objects.filter(pk=binding.id).exists())
