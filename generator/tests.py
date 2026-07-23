from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient
from unittest.mock import patch

from designer.models import CanvasState
from projects.models import Activity, Project, ProjectMember
from models_routing.models import ModelDefinition, FieldDefinition, RelationshipDefinition, RouteDefinition
from ui_builder.models import ComponentBinding, Page, PageComponent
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
		self.assertEqual(ir['settings']['django_version'], '6.0.6')
		errors = validate_ir(ir)
		self.assertEqual(len(errors), 0)

	def test_ir_includes_architecture_and_filters_archived_designs(self):
		CanvasState.objects.create(project=self.project, name='Main Architecture', canvas_type='architecture', nodes=[{'id': 'api'}])
		Page.objects.create(project=self.project, name='Old', slug='old', status='archived')
		Workflow.objects.create(project=self.project, name='Old Flow', status='archived')

		ir = build_ir_for_project(self.project.id)

		self.assertEqual([page['slug'] for page in ir['pages']], ['home'])
		self.assertEqual([workflow['name'] for workflow in ir['workflows']], ['Main Flow'])
		self.assertEqual(ir['architecture'][0]['name'], 'Main Architecture')

	def test_validator_resolves_component_binding_sources(self):
		component = PageComponent.objects.create(page=self.page, component_id='items', component_type='table')
		ComponentBinding.objects.create(
			component=component, binding_type='context', source=f'model:{self.model.id}', property_name='data'
		)
		ir = build_ir_for_project(self.project.id)
		self.assertFalse([issue for issue in validate_ir(ir) if issue['level'] == 'error'])

		ir['pages'][0]['components'][0]['bindings'][0]['source'] = 'model:999999'
		self.assertTrue(any('missing model' in issue['message'] for issue in validate_ir(ir)))

		ir['pages'][0]['components'][0]['bindings'][0]['source'] = f'endpoint:{self.endpoint.id}'
		self.assertFalse([issue for issue in validate_ir(ir) if issue['level'] == 'error'])

		ir['pages'][0]['components'][0]['bindings'][0]['source'] = 'endpoint:999999'
		self.assertTrue(any('missing endpoint' in issue['message'] for issue in validate_ir(ir)))

	def test_validator_blocks_unsupported_template_targets(self):
		ir = build_ir_for_project(self.project.id)
		ir['settings']['django_version'] = '5.2'
		self.assertTrue(any(
			issue['level'] == 'error' and 'Unsupported project setting django_version' in issue['message']
			for issue in validate_ir(ir)
		))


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
    PROJECT_CATEGORIES = {
        'backend_scaffold', 'frontend_scaffold', 'frontend_page', 'workflow',
        'configuration', 'documentation',
    }

    def test_generate_files_covers_every_category(self):
        files = generate_files_for_project(self.ir)
        categories = {f['category'] for f in files}
        self.assertEqual(categories, self.BACKEND_CATEGORIES | self.FRONTEND_CATEGORIES | self.PROJECT_CATEGORIES)
        self.assertTrue(all(f['root'] in {'backend', 'frontend', 'docs'} for f in files))
        self.assertTrue(all(
            f['app_label'] == 'library'
            for f in files
            if f['category'] in self.BACKEND_CATEGORIES | self.FRONTEND_CATEGORIES
            and f['app_label'] != '_project'
        ))

    def test_generated_models_file_is_syntactically_valid(self):
        files = generate_files_for_project(self.ir)
        models_file = next(f for f in files if f['category'] == 'models')
        self.assertIn('class Author(models.Model):', models_file['content'])
        self.assertIn('class Book(models.Model):', models_file['content'])
        self.assertIn("author = models.ForeignKey('Author'", models_file['content'])
        compile(models_file['content'], models_file['path'], 'exec')

    def test_all_backend_files_are_syntactically_valid_python(self):
        for f in generate_files_for_project(self.ir):
            if f['root'] == 'backend' and f['path'].endswith('.py'):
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
        self.assertIn("const basePath = 'library/books/';", api_file['content'])

    def test_frontend_api_uses_configured_route_path_when_available(self):
        RouteDefinition.objects.create(
            project=self.project, model=self.book, url_pattern='/library/books/', methods=['GET', 'POST'],
        )
        ir = build_ir_for_project(self.project.id)
        files = generate_files_for_project(ir)
        api_file = next(f for f in files if f['category'] == 'frontend_api' and f['path'].endswith('book.api.ts'))
        self.assertIn("const basePath = 'library/books/';", api_file['content'])

    def test_frontend_table_component_renders_expected_columns(self):
        files = generate_files_for_project(self.ir)
        table_file = next(f for f in files if f['path'] == 'src/components/BookTable.tsx')
        content = table_file['content']
        self.assertIn("import { deleteBook, listBooks, type Book } from '../services/book.api';", content)
        self.assertIn('export function BookTable() {', content)
        self.assertIn('<th>Title</th>', content)
        self.assertIn("<td>{String(item.title ?? '')}</td>", content)
        self.assertIn('Create Book', content)

    def test_complete_scaffold_contains_runnable_entrypoints_and_docs(self):
        files = generate_files_for_project(self.ir)
        paths = {f"{item['root']}/{item['path']}" for item in files}
        self.assertIn('backend/manage.py', paths)
        self.assertIn('backend/requirements.txt', paths)
        self.assertIn('backend/codegen_project_backend/settings.py', paths)
        self.assertIn('frontend/package.json', paths)
        self.assertIn('frontend/src/App.tsx', paths)
        self.assertIn('frontend/src/pages/LoginPage.tsx', paths)
        self.assertIn('frontend/src/pages/BookFormPage.tsx', paths)
        self.assertIn('docs/generation-manifest.json', paths)

        import json
        manifest = next(item for item in files if item['root'] == 'docs' and item['path'] == 'generation-manifest.json')
        payload = json.loads(manifest['content'])
        self.assertIn('backend/manage.py', payload['files'])
        self.assertIn('frontend/package.json', payload['files'])

        readme = next(item for item in files if item['root'] == 'docs' and item['path'] == 'README.md')
        self.assertIn('Django: 6.0.6', readme['content'])
        self.assertIn('Frontend: React TypeScript', readme['content'])
        self.assertIn('API: Django REST Framework', readme['content'])
        self.assertIn('Database: SQLite/PostgreSQL-compatible', readme['content'])

    def test_workflow_documentation_lists_each_configured_step(self):
        workflow = Workflow.objects.create(project=self.project, name='Review Book')
        WorkflowNode.objects.create(workflow=workflow, node_id='start', node_type='start', label='Begin review')
        WorkflowNode.objects.create(workflow=workflow, node_id='approval', node_type='approval', label='Approve title')

        files = generate_files_for_project(build_ir_for_project(self.project.id))
        workflow_doc = next(item for item in files if item['root'] == 'docs' and item['path'] == 'workflows.md')

        self.assertIn('### Steps', workflow_doc['content'])
        self.assertIn('- Begin review: start', workflow_doc['content'])
        self.assertIn('- Approve title: approval', workflow_doc['content'])

    def test_generation_is_deterministic(self):
        first = [(item['root'], item['path'], item['content']) for item in generate_files_for_project(self.ir)]
        second = [(item['root'], item['path'], item['content']) for item in generate_files_for_project(self.ir)]
        self.assertEqual(first, second)

    def test_ui_builder_endpoint_and_control_components_generate_safe_tsx(self):
        route = RouteDefinition.objects.create(
            project=self.project, model=self.book, url_pattern='/library/books/', methods=['GET'],
        )
        endpoint = route.api_endpoints.get(method='GET')
        page = Page.objects.create(project=self.project, name='Bound Books', slug='bound-books')
        table = PageComponent.objects.create(page=page, component_id='books-table', component_type='table')
        PageComponent.objects.create(page=page, component_id='search', component_type='input', label='Search')
        ComponentBinding.objects.create(
            component=table,
            binding_type='context',
            source=f'endpoint:{endpoint.id}',
            property_name='data',
        )

        files = generate_files_for_project(build_ir_for_project(self.project.id))
        page_file = next(item for item in files if item['path'] == 'src/pages/BoundBooks.tsx')

        self.assertIn("import { EndpointDataPanel }", page_file['content'])
        self.assertIn('path="/library/books/"', page_file['content'])
        self.assertIn('method="GET"', page_file['content'])
        self.assertIn('<input name="search"/>', page_file['content'])

    def test_ui_builder_static_components_generate_without_bindings(self):
        page = Page.objects.create(project=self.project, name='Static Layout', slug='static-layout')
        PageComponent.objects.create(page=page, component_id='hero-copy', component_type='text', label='Welcome readers')
        PageComponent.objects.create(page=page, component_id='cover-art', component_type='image', label='Cover art', config={
            'src': '/covers/featured.png',
            'alt': 'Featured cover',
        })
        PageComponent.objects.create(page=page, component_id='filters', component_type='select', label='Genre filter')
        PageComponent.objects.create(page=page, component_id='summary-card', component_type='card', label='Summary')

        files = generate_files_for_project(build_ir_for_project(self.project.id))
        page_file = next(item for item in files if item['path'] == 'src/pages/StaticLayout.tsx')

        self.assertIn('<p>Welcome readers</p>', page_file['content'])
        self.assertIn('<img src="/covers/featured.png" alt="Featured cover"/>', page_file['content'])
        self.assertIn('<label>Genre filter<select name="filters"><option value="">Select an option</option></select></label>', page_file['content'])
        self.assertIn('<section><h3>Summary</h3><p>Configure this component in ForgeFlow.</p></section>', page_file['content'])

    def test_ui_builder_layout_and_modal_components_generate_accessible_tsx(self):
        page = Page.objects.create(project=self.project, name='Review Layout', slug='review-layout')
        PageComponent.objects.create(page=page, component_id='row', component_type='row', label='Review row')
        PageComponent.objects.create(page=page, component_id='column', component_type='column', label='Review column')
        PageComponent.objects.create(page=page, component_id='modal', component_type='modal', label='Review details')

        files = generate_files_for_project(build_ir_for_project(self.project.id))
        page_file = next(item for item in files if item['path'] == 'src/pages/ReviewLayout.tsx')

        self.assertIn('<section><h3>Review row</h3>', page_file['content'])
        self.assertIn('<section><h3>Review column</h3>', page_file['content'])
        self.assertIn('<div role="dialog" aria-label="Review details">', page_file['content'])

    def test_ui_builder_model_bound_table_and_form_generate_model_components(self):
        page = Page.objects.create(project=self.project, name='Model Bound', slug='model-bound')
        table = PageComponent.objects.create(page=page, component_id='books-table', component_type='table', label='Books')
        form = PageComponent.objects.create(page=page, component_id='book-form', component_type='form', label='Book Form')
        ComponentBinding.objects.create(
            component=table,
            binding_type='context',
            source=f'model:{self.book.id}',
            property_name='data',
        )
        ComponentBinding.objects.create(
            component=form,
            binding_type='context',
            source=f'model:{self.book.id}',
            property_name='data',
        )

        files = generate_files_for_project(build_ir_for_project(self.project.id))
        page_file = next(item for item in files if item['path'] == 'src/pages/ModelBound.tsx')

        self.assertIn("import BookTable from '../components/BookTable';", page_file['content'])
        self.assertIn("import {BookFormPage} from './BookFormPage';", page_file['content'])
        self.assertIn('<BookTable/>', page_file['content'])
        self.assertIn('<BookFormPage/>', page_file['content'])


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
        self.assertGreater(GeneratedFile.objects.filter(project=self.project).count(), 8)
        self.assertTrue(Activity.objects.filter(
            project=self.project,
            activity_type='generated',
            object_type='generator',
        ).exists())

        response = self.client.get('/api/generator/files/', {'project_id': self.project.id})
        self.assertEqual(response.status_code, 200)
        self.assertGreater(len(response.data), 8)
        self.assertNotIn('content', response.data[0])
        self.assertIn('root', response.data[0])

        file_id = response.data[0]['id']
        response = self.client.get(f'/api/generator/files/{file_id}/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('content', response.data)

    def test_generate_regenerating_replaces_previous_files(self):
        self.client.force_authenticate(user=self.owner)
        self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')
        first_count = GeneratedFile.objects.filter(project=self.project).count()
        self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')
        self.assertGreater(first_count, 8)
        self.assertEqual(GeneratedFile.objects.filter(project=self.project).count(), first_count)

    def test_generation_failure_preserves_previous_files(self):
        GeneratedFile.objects.create(
            project=self.project,
            root='docs',
            app_label='_project',
            category='documentation',
            path='README.md',
            content='last valid export',
        )
        self.client.force_authenticate(user=self.owner)
        self.client.raise_request_exception = False

        with patch('generator.views.generate_files_for_project', side_effect=RuntimeError('render failed')):
            response = self.client.post('/api/generator/generate/', {'project_id': self.project.id}, format='json')

        self.assertEqual(response.status_code, 500)
        self.assertTrue(GeneratedFile.objects.filter(project=self.project, content='last valid export').exists())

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
        self.assertIn('backend/manage.py', names)
        self.assertIn('backend/endpoint_project_backend/settings.py', names)
        self.assertIn('frontend/package.json', names)
        self.assertIn('frontend/src/services/widget.api.ts', names)
        self.assertIn('frontend/src/components/WidgetTable.tsx', names)
        self.assertIn('docs/README.md', names)
        self.assertNotIn('shop/models.py', names)
        self.assertNotIn('backend/src/services/widget.api.ts', names)

        docs_content = archive.read('docs/README.md').decode('utf-8')
        self.assertIn('manage.py makemigrations', docs_content)
        self.assertIn('npm run dev', docs_content)

    def test_export_without_generated_files_returns_404(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get('/api/generator/export/', {'project_id': self.project.id})
        self.assertEqual(response.status_code, 404)

    def test_export_rejects_path_traversal(self):
        GeneratedFile.objects.create(
            project=self.project,
            root='docs',
            app_label='_project',
            category='documentation',
            path='../escape.txt',
            content='unsafe',
        )
        self.client.force_authenticate(user=self.owner)

        response = self.client.get('/api/generator/export/', {'project_id': self.project.id})

        self.assertEqual(response.status_code, 500)
        self.assertIn('Unsafe generated path', response.data['detail'])
