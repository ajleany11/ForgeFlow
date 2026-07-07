import os
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase

from api_designer.models import ApiEndpoint
from generator.ir import build_ir_for_project
from generator.models import GeneratedFile
from generator.validators import validate_ir
from projects.management.commands.seed_live_demo import PROJECT_SLUG
from projects.models import Project, ProjectMember


class SeedLiveDemoTests(TestCase):
    credentials = {
        'FORGEFLOW_DEMO_OWNER_PASSWORD': 'owner-test-password',
        'FORGEFLOW_DEMO_REVIEWER_PASSWORD': 'reviewer-test-password',
    }

    def seed(self):
        with patch.dict(os.environ, self.credentials):
            call_command('seed_live_demo', verbosity=0)

    def test_seed_is_repeatable_and_cross_feature_complete(self):
        self.seed()
        self.seed()

        project = Project.objects.get(slug=PROJECT_SLUG)
        self.assertEqual(Project.objects.filter(slug=PROJECT_SLUG).count(), 1)
        self.assertEqual(
            set(ProjectMember.objects.filter(project=project).values_list('role', flat=True)),
            {'owner', 'reviewer'},
        )
        self.assertGreaterEqual(project.tasks.count(), 4)
        self.assertGreaterEqual(project.models.count(), 3)
        self.assertGreaterEqual(project.routes.count(), 4)
        self.assertGreaterEqual(project.api_endpoints.count(), 6)
        self.assertTrue(project.pages.filter(components__bindings__isnull=False).exists())
        self.assertTrue(project.workflows.filter(nodes__node_type='start').exists())
        self.assertTrue(project.workflows.filter(nodes__node_type='end').exists())
        self.assertTrue(project.discussion_threads.filter(discussion_comments__isnull=False).exists())
        self.assertTrue(project.generated_files.exists())
        self.assertFalse(project.git_integration.access_token)
        self.assertTrue(ApiEndpoint.objects.filter(project=project, response_schema__isnull=False).exists())

        issues = validate_ir(build_ir_for_project(project.id))
        self.assertEqual([issue for issue in issues if issue.get('level') == 'error'], [])
        self.assertGreater(GeneratedFile.objects.filter(project=project).count(), 8)
