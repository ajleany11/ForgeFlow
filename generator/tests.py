from django.test import TestCase

from projects.models import Project
from models_routing.models import ModelDefinition, FieldDefinition, RouteDefinition
from ui_builder.models import Page
from workflows.models import Workflow, WorkflowNode
from api_designer.models import ApiEndpoint

from .ir import build_ir_for_project
from .validators import validate_ir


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
