from typing import Dict, Any

from projects.models import Project
from models_routing.models import ModelDefinition, FieldDefinition, RelationshipDefinition, RouteDefinition
from ui_builder.models import Page
from workflows.models import Workflow
from api_designer.models import ApiEndpoint


def build_ir_for_project(project_id: int) -> Dict[str, Any]:
    project = Project.objects.get(id=project_id)

    models = []
    for m in ModelDefinition.objects.filter(project=project):
        fields = [
            {
                'name': f.name,
                'field_type': f.field_type,
                'required': f.required,
                'unique': f.unique,
                'default': f.default,
            }
            for f in m.fields.all()
        ]
        models.append({'id': m.id, 'name': m.name, 'app_label': m.app_label, 'fields': fields})

    relationships = [
        {
            'id': r.id,
            'from_model': r.from_model.id,
            'to_model': r.to_model.id,
            'type': r.relationship_type,
            'field_name': r.field_name,
        }
        for r in RelationshipDefinition.objects.filter(from_model__project=project)
    ]

    routes = [
        {
            'id': rd.id,
            'model': rd.model.id,
            'url_pattern': rd.url_pattern,
            'methods': rd.methods,
        }
        for rd in RouteDefinition.objects.filter(project=project)
    ]

    pages = [
        {
            'id': p.id,
            'name': p.name,
            'slug': p.slug,
        }
        for p in Page.objects.filter(project=project)
    ]

    workflows = [
        {
            'id': w.id,
            'name': w.name,
            'status': w.status,
            'nodes': [
                {
                    'id': node.id,
                    'node_id': node.node_id,
                    'node_type': node.node_type,
                    'label': node.label,
                }
                for node in w.nodes.all()
            ],
        }
        for w in Workflow.objects.filter(project=project).prefetch_related('nodes')
    ]

    endpoints = [
        {
            'id': e.id,
            'name': e.name,
            'path': e.path,
            'method': e.method,
        }
        for e in ApiEndpoint.objects.filter(project=project)
    ]

    return {
        'project': {'id': project.id, 'name': project.name},
        'models': models,
        'relationships': relationships,
        'routes': routes,
        'pages': pages,
        'workflows': workflows,
        'endpoints': endpoints,
    }
