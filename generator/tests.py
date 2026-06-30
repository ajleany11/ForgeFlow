from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from projects.models import Activity, Project, ProjectMember
from models_routing.models import ModelDefinition, FieldDefinition, RelationshipDefinition, RouteDefinition
from ui_builder.models import Page
from workflows.models import Workflow, WorkflowNode
from api_designer.models import ApiEndpoint

from .codegen import generate_files_for_project
from .ir import build_ir_for_project
from .models import GeneratedFile
from .validators import validate_ir

User = get_user_model()


class IRBuilderValidatorTests(TestCase):
	def setUp(self):
		self.project = Project.objects.create(name='IRProject', slug='ir-project')

		self.model = ModelDefinition.objects.create(project=self.project, name='Item', app_label='app')
		FieldDefinition.objects.create(model=self.model, name='title', field_type='char')

		self.route = RouteDefinition.objects.create(project=self.project, model=self.model, url_pattern='/items/', methods=['GET'])

		self.page = Page.objects.create(project=self.project, name='Home', slug='home')

		self.workflow = Workflow.objects.create(project=self.project, name='Main Flow')
		WorkflowNode.objects.create(workflow=self.workflow, node_id='start', node_type='start', label='Start')
		WorkflowNode.objects.create(workflow=self.workflow, node_id='end', node_type='end', label='End')

		self.endpoint = ApiEndpoint.objects.get(path='/items/', method='GET')

	def test_build_ir_and_validate(self):
		ir = build_ir_for_project(self.project.id)
		self.assertIn('models', ir)
		self.assertIn('pages', ir)
		errors = validate_ir(ir)
		self.assertEqual(len(errors), 0)


class CodegenTests(TestCase):
    def setUp(self):
        self.project = Project.objects.create(name='CodegenProject', slug='codegen-project')

        self.author = ModelDefinition.objects.create(project=self.project, name='Author', app_label='library')
        FieldDefinition.objects.create(model=self.author, name='name', field_type='char', required=True)

        self.book = ModelDefinition.objects.create(project=self.project, name='Book', app_label='library')
        FieldDefinition.objects.create(model=self.book, name='title', field_type='char', required=True)
        FieldDefinition.objects.create(model=self.book, name='page_count', field_type='int', required=False)
        FieldDefinition.objects.create(model=self.book, name='is_published', field_type='bool', required=False, default='true')

        RelationshipDefinition.objects.create(
            from_model=self.book, to_model=self.author, relationship_type='fk',
            field_name='author', required=True,
        )

        self.ir = build_ir_for_project(self.project.id)

    BACKEND_CATEGORIES = {'models', 'serializers', 'views', 'urls', 'admin', 'tests'}
    FRONTEND_CATEGORIES = {'frontend_api', 'frontend_component'}

    def test_generate_files_covers_every_category(self):
        files = generate_files_for_project(self.ir)
        categories = {f['category'] for f in files}
        self.assertEqual(categories, self.BACKEND_CATEGORIES | self.FRONTEND_CATEGORIES)
        self.assertTrue(all(f['app_label'] == 'library' for f in files))

    def test_generated_models_file_is_syntactically_valid(self):
        files = generate_files_for_project(self.ir)
        models_file = next(f for f in files if f['category'] == 'models')
        self.assertIn('class Author(models.Model):', models_file['content'])
        self.assertIn('class Book(models.Model):', models_file['content'])
        self.assertIn("author = models.ForeignKey('Author'", models_file['content'])
        compile(models_file['content'], models_file['path'], 'exec')

    def test_all_backend_files_are_syntactically_valid_python(self):
        for f in generate_files_for_project(self.ir):
            if f['category'] in self.BACKEND_CATEGORIES:
                compile(f['content'], f['path'], 'exec')

    def test_generated_tests_file_satisfies_required_relationship(self):
        files = generate_files_for_project(self.ir)
        tests_file = next(f for f in files if f['category'] == 'tests')
        self.assertIn('obj_author = Author.objects.create(', tests_file['content'])
        self.assertIn('obj_book = Book.objects.create(', tests_file['content'])
        self.assertIn('author=obj_author', tests_file['content'])

    def test_frontend_api_client_has_type_and_crud_functions(self):
        files = generate_files_for_project(self.ir)
        api_file = next(f for f in files if f['category'] == 'frontend_api' and f['path'].endswith('book.api.ts'))
        content = api_file['content']
        self.assertIn('export type Book = {', content)
        self.assertIn('title: string;', content)
        self.assertIn('page_count?: number;', content)
        self.assertIn('author: number;', content)
        self.assertIn('export async function listBooks(): Promise<Book[]>', content)
        self.assertIn('export async function getBook(id: number): Promise<Book>', content)
        self.assertIn('export async function createBook(', content)
        self.assertIn('export async function updateBook(', content)
        self.assertIn('export async function deleteBook(', content)

    def test_frontend_api_falls_back_to_conventional_path_without_a_route(self):
        files = generate_files_for_project(self.ir)
        api_file = next(f for f in files if f['category'] == 'frontend_api' and f['path'].endswith('book.api.ts'))
        self.assertIn("const basePath = '/api/library/books/';", api_file['content'])

    def test_frontend_api_uses_configured_route_path_when_available(self):
        RouteDefinition.objects.create(
            project=self.project, model=self.book, url_pattern='/library/books/', methods=['GET', 'POST'],
        )
        ir = build_ir_for_project(self.project.id)
        files = generate_files_for_project(ir)
        api_file = next(f for f in files if f['category'] == 'frontend_api' and f['path'].endswith('book.api.ts'))
        self.assertIn("const basePath = '/library/books/';", api_file['content'])

    def test_frontend_table_component_renders_expected_columns(self):
        files = generate_files_for_project(self.ir)
        table_file = next(f for f in files if f['path'] == 'src/components/BookTable.tsx')
        content = table_file['content']
        self.assertIn("import { listBooks, type Book } from '../services/book.api';", content)
        self.assertIn('export function BookTable() {', content)
        self.assertIn('<th>Title</th>', content)
        self.assertIn('<td>{item.title}</td>', content)


class GeneratorEndpointTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='gen_owner', password='pw12345')
        self.reviewer = User.objects.create_user(username='gen_reviewer', password='pw12345')

        self.project = Project.objects.create(name='EndpointProject', slug='endpoint-project', created_by=self.owner)
        ProjectMember.objects.get_or_create(project=self.project, user=self.owner, defaults={'role': 'owner'})
        ProjectMember.objects.get_or_create(project=self.project, user=self.reviewer, defaults={'role': 'reviewer'})

        self.model = ModelDefinition.objects.create(project=self.project, name='Widget', app_label='shop')
        FieldDefinition.objects.create(model=self.model, name='name', field_type='char', required=True)

        self.client = APIClient()

    def test_generate_persists_files_and_lists_them(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(GeneratedFile.objects.filter(project=self.project).count(), 8)
        self.assertTrue(Activity.objects.filter(
            project=self.project,
            activity_type='generated',
            object_type='generator',
        ).exists())

        response = self.client.get('/api/generator/files/', {'project_id': self.project.id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 8)
        self.assertNotIn('content', response.data[0])

        file_id = response.data[0]['id']
        response = self.client.get(f'/api/generator/files/{file_id}/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('content', response.data)

    def test_generate_regenerating_replaces_previous_files(self):
        self.client.force_authenticate(user=self.owner)
        self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')
        self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')
        self.assertEqual(GeneratedFile.objects.filter(project=self.project).count(), 8)

    def test_reviewer_cannot_generate_but_can_read(self):
        self.client.force_authenticate(user=self.owner)
        self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')

        self.client.force_authenticate(user=self.reviewer)
        response = self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')
        self.assertEqual(response.status_code, 403)

        response = self.client.get('/api/generator/files/', {'project_id': self.project.id})
        self.assertEqual(response.status_code, 200)

    def test_generate_with_no_models_returns_400(self):
        empty_project = Project.objects.create(name='EmptyProject', slug='empty-project', created_by=self.owner)
        ProjectMember.objects.get_or_create(project=empty_project, user=self.owner, defaults={'role': 'owner'})

        self.client.force_authenticate(user=self.owner)
        response = self.client.post('/api/generator/generate/', {'project_id': empty_project.id}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_export_returns_zip_of_generated_files(self):
        self.client.force_authenticate(user=self.owner)
        self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')

        response = self.client.get('/api/generator/export/', {'project_id': self.project.id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/zip')
        self.assertTrue(Activity.objects.filter(
            project=self.project,
            activity_type='exported',
            object_type='generator',
        ).exists())

        import io
        import zipfile
        archive = zipfile.ZipFile(io.BytesIO(response.content))
        names = archive.namelist()
        self.assertIn('backend/', names)
        self.assertIn('frontend/', names)
        self.assertIn('docs/', names)
        self.assertIn('backend/shop/models.py', names)
        self.assertIn('frontend/src/services/widget.api.ts', names)
        self.assertIn('frontend/src/components/WidgetTable.tsx', names)
        self.assertIn('docs/README.md', names)
        self.assertNotIn('shop/models.py', names)
        self.assertNotIn('backend/src/services/widget.api.ts', names)

        docs_content = archive.read('docs/README.md').decode('utf-8')
        self.assertIn('backend/shop/models.py', docs_content)
        self.assertIn('frontend/src/services/widget.api.ts', docs_content)

    def test_export_without_generated_files_returns_404(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get('/api/generator/export/', {'project_id': self.project.id})
        self.assertEqual(response.status_code, 404)
