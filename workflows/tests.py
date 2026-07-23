from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from projects.models import Project, ProjectMember
from .models import Workflow, WorkflowEdge, WorkflowNode


class WorkflowApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(username='workflow-owner', password='pw12345')
        self.reviewer = user_model.objects.create_user(username='workflow-reviewer', password='pw12345')
        self.project = Project.objects.create(name='Workflow Project', slug='workflow-project', created_by=self.owner)
        ProjectMember.objects.create(project=self.project, user=self.owner, role='owner')
        ProjectMember.objects.create(project=self.project, user=self.reviewer, role='reviewer')
        self.workflow = Workflow.objects.create(project=self.project, name='Approval flow')
        self.start = WorkflowNode.objects.create(workflow=self.workflow, node_id='start', node_type='start', label='Start')
        self.approval = WorkflowNode.objects.create(workflow=self.workflow, node_id='approval', node_type='approval', label='Approve')
        self.end = WorkflowNode.objects.create(workflow=self.workflow, node_id='end', node_type='end', label='End')
        WorkflowEdge.objects.create(workflow=self.workflow, source_node=self.start, target_node=self.approval)
        WorkflowEdge.objects.create(workflow=self.workflow, source_node=self.approval, target_node=self.end)

    def test_member_can_validate_and_simulate_saved_workflow(self):
        self.client.force_authenticate(self.owner)
        validation = self.client.post(f'/api/workflows/{self.workflow.id}/validate/', {}, format='json')
        self.assertEqual(validation.status_code, 200)
        self.assertTrue(validation.data['valid'])
        simulation = self.client.post(f'/api/workflows/{self.workflow.id}/simulate/', {}, format='json')
        self.assertEqual(simulation.status_code, 200)
        self.assertTrue(simulation.data['completed'])
        self.assertEqual(simulation.data['steps_executed'], 3)

    def test_reviewer_cannot_mutate_workflow(self):
        self.client.force_authenticate(self.reviewer)
        response = self.client.patch(f'/api/workflows/{self.workflow.id}/', {'name': 'Changed'}, format='json')
        self.assertEqual(response.status_code, 403)
