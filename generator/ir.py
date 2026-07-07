"""
generator/ir.py — Intermediate Representation builder for ForgeFlow code generation.

The IR is a plain Python dict (JSON-serialisable) that captures the complete,
self-consistent state of a project at one point in time.  A code generator reads
the IR to emit Django models, DRF serialisers/views/URLs, React pages, etc.
without ever touching the database again.

Top-level structure
-------------------
{
  "project":     ProjectIR,
  "models":      [ModelIR, ...],
  "routes":      [RouteIR, ...],
  "endpoints":   [EndpointIR, ...],
  "pages":       [PageIR, ...],
  "workflows":   [WorkflowIR, ...],
}

Key cross-reference conventions
--------------------------------
* Every object carries its database PK as "id".
* Foreign-key references use the "<name>_id" suffix (e.g. "model_id", "page_id").
* Relationship from_model / to_model use model PK ids.
* Component "parent_id" is None for root components, or the PK of the parent
  PageComponent row.

Nested vs flat
--------------
Children that only exist in the context of their parent are embedded:
  * FieldDefinition      inside ModelIR["fields"]
  * RelationshipDefinition inside ModelIR["relationships"]
  * PageComponent        inside PageIR["components"]
  * ComponentBinding     inside each component["bindings"]
  * WorkflowNode         inside WorkflowIR["nodes"]
  * WorkflowEdge         inside WorkflowIR["edges"]

Top-level entities that can be referenced from multiple places are kept flat:
  * EndpointIR (referenced by routes and potentially by bindings)
"""

from typing import Any, Dict

from api_designer.models import ApiEndpoint
from models_routing.models import ModelDefinition, RelationshipDefinition, RouteDefinition
from projects.models import Project
from ui_builder.models import Page, PageComponent
from workflows.models import Workflow
from designer.models import CanvasState


PROJECT_SETTINGS_DEFAULTS = {
    'backend_target': 'Django',
    'django_version': '6.0.6',
    'frontend_framework': 'React TypeScript',
    'api_style': 'Django REST Framework',
    'database_target': 'SQLite/PostgreSQL-compatible',
}


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def build_ir_for_project(project_id: int) -> Dict[str, Any]:
    """Return the complete IR dict for *project_id*.

    Raises Project.DoesNotExist if the id is invalid.
    """
    project = Project.objects.get(id=project_id)

    return {
        "project":   _build_project(project),
        "settings":  _build_settings(project),
        "models":    _build_models(project),
        "routes":    _build_routes(project),
        "endpoints": _build_endpoints(project),
        "pages":     _build_pages(project),
        "workflows": _build_workflows(project),
        "architecture": _build_architecture(project),
    }


# ---------------------------------------------------------------------------
# Section builders
# ---------------------------------------------------------------------------

def _build_project(project: Project) -> Dict[str, Any]:
    return {
        "id":          project.id,
        "name":        project.name,
        "slug":        project.slug,
        "description": project.description,
    }


def _build_settings(project: Project) -> Dict[str, Any]:
    saved = project.settings or {}
    return {key: saved.get(key, default) for key, default in PROJECT_SETTINGS_DEFAULTS.items()}


def _build_models(project: Project):
    model_rows = (
        ModelDefinition.objects
        .filter(project=project)
        .prefetch_related("fields", "outgoing_relationships")
    )

    result = []
    for m in model_rows:
        fields = [
            {
                "id":         f.id,
                "name":       f.name,
                "field_type": f.field_type,
                "required":   f.required,
                "unique":     f.unique,
                "default":    f.default,
                "help_text":  f.help_text,
                "order":      f.order,
            }
            for f in m.fields.order_by("order", "name")
        ]

        relationships = [
            {
                "id":                r.id,
                "from_model_id":     r.from_model_id,
                "to_model_id":       r.to_model_id,
                "relationship_type": r.relationship_type,
                "field_name":        r.field_name,
                "required":          r.required,
                "help_text":         r.help_text,
            }
            for r in m.outgoing_relationships.all()
        ]

        result.append({
            "id":            m.id,
            "name":          m.name,
            "app_label":     m.app_label,
            "description":   m.description,
            "fields":        fields,
            "relationships": relationships,
        })

    return result


def _build_routes(project: Project):
    return [
        {
            "id":          rd.id,
            "model_id":    rd.model_id,
            "url_pattern": rd.url_pattern,
            "methods":     rd.methods,
            "description": rd.description,
        }
        for rd in RouteDefinition.objects.filter(project=project).order_by("url_pattern")
    ]


def _build_endpoints(project: Project):
    endpoints = (
        ApiEndpoint.objects
        .filter(project=project)
        .select_related("request_schema", "response_schema")
        .order_by("path", "method")
    )

    result = []
    for e in endpoints:
        result.append({
            "id":          e.id,
            "name":        e.name,
            "path":        e.path,
            "method":      e.method,
            "description": e.description,
            "route_definition_id": e.route_definition_id,
            "request_schema":  _schema_summary(e.request_schema),
            "response_schema": _schema_summary(e.response_schema),
        })

    return result


def _schema_summary(schema_obj) -> Dict[str, Any] | None:
    if schema_obj is None:
        return None
    return {
        "id":          schema_obj.id,
        "name":        schema_obj.name,
        "description": schema_obj.description,
        "version":     schema_obj.version,
        "schema":      schema_obj.schema,
    }


def _build_pages(project: Project):
    pages = (
        Page.objects
        .filter(project=project)
        .exclude(status='archived')
        .prefetch_related("components__bindings", "components__children")
        .order_by("name")
    )

    result = []
    for page in pages:
        # Build a {pk: component_dict} map first so children can reference parents.
        all_components = list(page.components.order_by("order"))
        component_map: Dict[int, Dict[str, Any]] = {}

        for c in all_components:
            bindings = [
                {
                    "id":            b.id,
                    "binding_type":  b.binding_type,
                    "source":        b.source,
                    "property_name": b.property_name,
                    "settings":      b.settings,
                }
                for b in c.bindings.all()
            ]

            component_map[c.pk] = {
                "id":             c.id,
                "component_id":   c.component_id,
                "component_type": c.component_type,
                "label":          c.label,
                "config":         c.config,
                "order":          c.order,
                "parent_id":      c.parent_id,
                "bindings":       bindings,
                "children":       [],
            }

        # Nest children under parents; collect roots.
        roots = []
        for c in all_components:
            node = component_map[c.pk]
            if c.parent_id and c.parent_id in component_map:
                component_map[c.parent_id]["children"].append(node)
            else:
                roots.append(node)

        result.append({
            "id":          page.id,
            "name":        page.name,
            "slug":        page.slug,
            "description": page.description,
            "status":      page.status,
            "metadata":    page.metadata,
            "components":  roots,
        })

    return result


def _build_workflows(project: Project):
    workflows = (
        Workflow.objects
        .filter(project=project)
        .exclude(status='archived')
        .prefetch_related("nodes__outgoing_edges", "edges")
        .order_by("name")
    )

    result = []
    for w in workflows:
        nodes = [
            {
                "id":        n.id,
                "node_id":   n.node_id,
                "node_type": n.node_type,
                "label":     n.label,
                "description": n.description,
                "x":         n.x,
                "y":         n.y,
                "config":    n.config,
            }
            for n in w.nodes.order_by("created_at")
        ]

        edges = [
            {
                "id":             e.id,
                "source_node_id": e.source_node_id,
                "target_node_id": e.target_node_id,
                "label":          e.label,
                "config":         e.config,
            }
            for e in w.edges.order_by("created_at")
        ]

        result.append({
            "id":          w.id,
            "name":        w.name,
            "description": w.description,
            "status":      w.status,
            "nodes":       nodes,
            "edges":       edges,
        })

    return result


def _build_architecture(project: Project):
    return [
        {
            'id': canvas.id,
            'name': canvas.name,
            'canvas_type': canvas.canvas_type,
            'nodes': canvas.nodes,
            'edges': canvas.edges,
            'viewport': canvas.viewport,
        }
        for canvas in CanvasState.objects.filter(project=project, canvas_type='architecture').order_by('name')
    ]
