import os
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from api_designer.models import ApiEndpoint, ApiSchema
from comments.models import Comment, DiscussionThread
from designer.models import CanvasState
from generator.codegen import generate_files_for_project
from generator.ir import build_ir_for_project
from generator.models import GeneratedFile
from generator.validators import validate_ir
from git_integration.models import GitIntegration
from models_routing.models import FieldDefinition, ModelDefinition, RelationshipDefinition, RouteDefinition
from projects.models import Activity, GraphChange, Milestone, Project, ProjectMember, Sprint, Task, TimelineEvent
from ui_builder.models import ComponentBinding, Page, PageComponent
from workflows.models import Workflow, WorkflowEdge, WorkflowNode


User = get_user_model()
PROJECT_SLUG = 'forgeflow-live-demo'
SCHEMA_NAMES = ('Demo Asset Request', 'Demo Asset Response')


class Command(BaseCommand):
    help = 'Create an isolated, coherent data set for the internal ForgeFlow live demo.'

    def add_arguments(self, parser):
        parser.add_argument('--owner-username', default='forgeflow-demo')
        parser.add_argument('--reviewer-username', default='forgeflow-reviewer')

    @transaction.atomic
    def handle(self, *args, **options):
        owner_password = os.environ.get('FORGEFLOW_DEMO_OWNER_PASSWORD')
        reviewer_password = os.environ.get('FORGEFLOW_DEMO_REVIEWER_PASSWORD')
        if not owner_password or not reviewer_password:
            raise CommandError(
                'FORGEFLOW_DEMO_OWNER_PASSWORD and FORGEFLOW_DEMO_REVIEWER_PASSWORD are required.'
            )

        owner = self._user(options['owner_username'], 'Demo', 'Owner', owner_password)
        reviewer = self._user(options['reviewer_username'], 'Demo', 'Reviewer', reviewer_password)

        existing = Project.objects.filter(slug=PROJECT_SLUG).first()
        if existing:
            ApiEndpoint.objects.filter(project=existing).delete()
            existing.delete()
        ApiSchema.objects.filter(name__in=SCHEMA_NAMES).delete()

        project = Project.objects.create(
            name='Asset Operations Platform',
            slug=PROJECT_SLUG,
            description='Track enterprise assets, locations, maintenance requests, and approvals.',
            created_by=owner,
            settings={
                'progress': 72,
                'estimatedCompletion': 'August 14, 2026',
                'lastBuildLabel': 'Demo baseline',
                'backend_target': 'Django',
                'django_version': '6.0.6',
                'frontend_framework': 'React TypeScript',
                'api_style': 'Django REST Framework',
                'database_target': 'SQLite/PostgreSQL-compatible',
            },
        )
        ProjectMember.objects.bulk_create([
            ProjectMember(project=project, user=owner, role='owner'),
            ProjectMember(project=project, user=reviewer, role='reviewer'),
        ])

        today = timezone.localdate()
        sprint = Sprint.objects.create(
            project=project, name='Asset Operations MVP', start_date=today - timedelta(days=5),
            end_date=today + timedelta(days=9), progress=72,
        )
        for position, item in enumerate([
            ('Validate asset import', 'done', 'high'),
            ('Review maintenance workflow', 'in_review', 'high'),
            ('Polish operations dashboard', 'in_progress', 'medium'),
            ('Prepare pilot deployment', 'todo', 'medium'),
        ]):
            Task.objects.create(
                project=project, sprint=sprint, owner=owner, title=item[0], status=item[1],
                priority=item[2], estimate=3 + position, position=position,
                labels=['asset-ops', 'demo'], due_date=today + timedelta(days=position + 1),
            )
        Milestone.objects.bulk_create([
            Milestone(project=project, title='Data model approved', date=today - timedelta(days=2), percent=100, completed=True),
            Milestone(project=project, title='Pilot workflow ready', date=today + timedelta(days=5), percent=70, tone='#527fdc'),
            Milestone(project=project, title='Internal launch', date=today + timedelta(days=14), percent=25, tone='#4cbf7c'),
        ])
        TimelineEvent.objects.bulk_create([
            TimelineEvent(project=project, label='Discovery', start_date=today - timedelta(days=14), end_date=today - timedelta(days=5), color='#55b95e'),
            TimelineEvent(project=project, label='Data and APIs', start_date=today - timedelta(days=6), end_date=today + timedelta(days=8), color='#6d4bd6'),
            TimelineEvent(project=project, label='Workflow and UI', start_date=today + timedelta(days=2), end_date=today + timedelta(days=15), color='#3578d8'),
            TimelineEvent(project=project, label='Pilot readiness', start_date=today + timedelta(days=16), end_date=today + timedelta(days=24), color='#f6b73d'),
        ])
        GraphChange.objects.bulk_create([
            GraphChange(project=project, title='Maintenance request approval added', author_name=owner.get_full_name()),
            GraphChange(project=project, title='Asset location relationship refined', author_name=owner.get_full_name(), tone='#2cad5f'),
        ])

        models = self._create_models(project)
        self._create_architecture(project)
        endpoints = self._create_routes_and_api(project, owner, models)
        self._create_ui(project, models, endpoints)
        workflow = self._create_workflow(project)
        self._create_collaboration(project, owner, reviewer, workflow)
        GitIntegration.objects.create(
            project=project, provider='other', repository_url='https://forgeflow-demo.invalid/asset-operations.git',
            default_branch='main', access_token='', connected_by=owner,
            last_sync_status='success', sync_data={'note': 'Offline demonstration metadata only'},
        )

        ir = build_ir_for_project(project.id)
        issues = validate_ir(ir)
        blocking = [issue for issue in issues if issue.get('level') == 'error']
        if blocking:
            raise CommandError(f'Demo project IR failed validation: {blocking}')
        generated = generate_files_for_project(ir)
        GeneratedFile.objects.bulk_create([
            GeneratedFile(project=project, root=item['root'], app_label=item['app_label'],
                          category=item['category'], path=item['path'], content=item['content'])
            for item in generated
        ])
        Activity.objects.create(
            project=project, user=owner, activity_type='generated',
            description=f'Generated {len(generated)} demo project files', object_type='generator',
            object_id=str(project.id), target_name=project.name, metadata={'file_count': len(generated)},
        )

        self.stdout.write(self.style.SUCCESS(
            f'Demo ready: project={project.slug}, owner={owner.username}, reviewer={reviewer.username}, files={len(generated)}'
        ))

    def _user(self, username, first_name, last_name, password):
        user, _ = User.objects.update_or_create(
            username=username,
            defaults={'email': f'{username}@example.invalid', 'first_name': first_name, 'last_name': last_name},
        )
        user.set_password(password)
        user.save(update_fields=['password', 'email', 'first_name', 'last_name'])
        return user

    def _create_models(self, project):
        definitions = {
            'Location': [('name', 'char', True, True), ('building', 'char', True, False), ('floor', 'char', False, False)],
            'Asset': [('asset_tag', 'char', True, True), ('name', 'char', True, False), ('status', 'char', True, False), ('purchase_date', 'date', False, False)],
            'MaintenanceRequest': [('summary', 'char', True, False), ('details', 'text', False, False), ('priority', 'char', True, False), ('scheduled_for', 'date', False, False)],
        }
        result = {}
        for name, fields in definitions.items():
            model = ModelDefinition.objects.create(
                project=project, name=name, app_label='assets', description=f'{name} records for asset operations.'
            )
            result[name] = model
            FieldDefinition.objects.bulk_create([
                FieldDefinition(model=model, name=field[0], field_type=field[1], required=field[2], unique=field[3], order=index)
                for index, field in enumerate(fields)
            ])
        RelationshipDefinition.objects.create(
            from_model=result['Asset'], to_model=result['Location'], relationship_type='fk',
            field_name='location', required=True, help_text='Current asset location.',
        )
        RelationshipDefinition.objects.create(
            from_model=result['MaintenanceRequest'], to_model=result['Asset'], relationship_type='fk',
            field_name='asset', required=True, help_text='Asset requiring service.',
        )
        return result

    def _create_architecture(self, project):
        nodes = [
            ('web', 'frontend', 'Operations Console', 40, 150),
            ('api', 'api', 'Asset API', 340, 150),
            ('service', 'service', 'Maintenance Service', 640, 50),
            ('db', 'database', 'Asset Database', 640, 260),
            ('worker', 'worker', 'Notification Worker', 940, 50),
        ]
        CanvasState.objects.create(
            project=project, name='Asset Operations Architecture', canvas_type='architecture',
            nodes=[{'id': item[0], 'type': 'architectureNode', 'position': {'x': item[3], 'y': item[4]},
                    'data': {'title': item[2], 'nodeType': item[1], 'description': f'{item[2]} demo component'}} for item in nodes],
            edges=[
                {'id': 'web-api', 'source': 'web', 'target': 'api', 'type': 'smoothstep', 'label': 'HTTPS'},
                {'id': 'api-service', 'source': 'api', 'target': 'service', 'type': 'smoothstep', 'label': 'commands'},
                {'id': 'api-db', 'source': 'api', 'target': 'db', 'type': 'smoothstep', 'label': 'records'},
                {'id': 'service-worker', 'source': 'service', 'target': 'worker', 'type': 'smoothstep', 'label': 'events'},
            ], viewport={'x': 35, 'y': 35, 'zoom': 0.9},
        )

    def _create_routes_and_api(self, project, owner, models):
        route_specs = [
            (models['Asset'], '/api/assets/', ['GET', 'POST']),
            (models['Asset'], '/api/assets/{id}/', ['GET', 'PATCH']),
            (models['Location'], '/api/locations/', ['GET', 'POST']),
            (models['MaintenanceRequest'], '/api/maintenance-requests/', ['GET', 'POST']),
        ]
        for model, path, methods in route_specs:
            RouteDefinition.objects.create(
                model=model, project=project, url_pattern=path, methods=methods,
                description=f'{model.name} operations for the demo application.',
            )
        request_schema = ApiSchema.objects.create(
            name=SCHEMA_NAMES[0], description='Create or update an asset.', version='1.0', created_by=owner,
            schema={'type': 'object', 'required': ['asset_tag', 'name'], 'properties': {'asset_tag': {'type': 'string'}, 'name': {'type': 'string'}, 'status': {'type': 'string'}}},
        )
        response_schema = ApiSchema.objects.create(
            name=SCHEMA_NAMES[1], description='Asset API response.', version='1.0', created_by=owner,
            schema={'type': 'object', 'properties': {'id': {'type': 'integer'}, 'asset_tag': {'type': 'string'}, 'name': {'type': 'string'}, 'status': {'type': 'string'}}},
        )
        endpoints = list(ApiEndpoint.objects.filter(project=project))
        for endpoint in endpoints:
            endpoint.response_schema = response_schema
            if endpoint.method in {'POST', 'PUT', 'PATCH'}:
                endpoint.request_schema = request_schema
            endpoint.save(update_fields=['request_schema', 'response_schema'])
        return endpoints

    def _create_ui(self, project, models, endpoints):
        page = Page.objects.create(
            project=project, name='Asset Operations Dashboard', slug='demo-asset-operations', status='published',
            description='Operational view of assets and maintenance work.', metadata={'layout': 'dashboard'},
        )
        container = PageComponent.objects.create(page=page, component_id='operations-root', component_type='container', label='Asset Operations', order=0)
        table = PageComponent.objects.create(page=page, parent=container, component_id='asset-table', component_type='table', label='Active Assets', order=1, config={'columns': ['asset_tag', 'name', 'status']})
        form = PageComponent.objects.create(page=page, parent=container, component_id='maintenance-form', component_type='form', label='New Maintenance Request', order=2, config={'submitLabel': 'Create request'})
        PageComponent.objects.create(page=page, parent=container, component_id='readiness-card', component_type='card', label='Pilot Readiness', order=3, config={'value': '72%'})
        ComponentBinding.objects.create(component=table, binding_type='field', source=f"model:{models['Asset'].id}", property_name='rows')
        post_endpoint = next(endpoint for endpoint in endpoints if endpoint.path == '/api/maintenance-requests/' and endpoint.method == 'POST')
        ComponentBinding.objects.create(component=form, binding_type='action', source=f'endpoint:{post_endpoint.id}', property_name='onSubmit')

    def _create_workflow(self, project):
        workflow = Workflow.objects.create(project=project, name='Maintenance Approval', status='active', description='Triage, approve, and notify for maintenance requests.')
        specs = [
            ('start', 'start', 'Request received', 40, 140), ('triage', 'task', 'Triage request', 300, 140),
            ('approval', 'approval', 'Manager approval', 560, 140), ('notify', 'notification', 'Notify technician', 820, 140),
            ('end', 'end', 'Work scheduled', 1080, 140),
        ]
        nodes = {}
        for node_id, node_type, label, x, y in specs:
            nodes[node_id] = WorkflowNode.objects.create(workflow=workflow, node_id=node_id, node_type=node_type, label=label, x=x, y=y, config={'demo': True})
        for source, target, label in [('start', 'triage', ''), ('triage', 'approval', 'ready'), ('approval', 'notify', 'approved'), ('notify', 'end', '')]:
            WorkflowEdge.objects.create(workflow=workflow, source_node=nodes[source], target_node=nodes[target], label=label)
        return workflow

    def _create_collaboration(self, project, owner, reviewer, workflow):
        thread = DiscussionThread.objects.create(
            project=project, title='Pilot readiness review', target_type='workflow',
            target_object_id=str(workflow.id), target_label=workflow.name, created_by=owner,
        )
        Comment.objects.create(project=project, thread=thread, author=owner, body='The approval path is ready for reviewer feedback.')
        Comment.objects.create(project=project, thread=thread, author=reviewer, body='Confirmed: reviewer mode remains read-only and the flow is clear.')
        Activity.objects.bulk_create([
            Activity(project=project, user=owner, activity_type='created', description='Created the Asset Operations project', object_type='project', target_name=project.name),
            Activity(project=project, user=owner, activity_type='updated', description='Connected the asset data model and API routes', object_type='model', target_name='Asset'),
            Activity(project=project, user=reviewer, activity_type='commented', description='Reviewed the maintenance approval workflow', object_type='workflow', target_name=workflow.name),
        ])
