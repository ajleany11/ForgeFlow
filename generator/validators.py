import keyword
import re
from typing import List, Dict, Any


SUPPORTED_SETTINGS = {
    'backend_target': 'Django',
    'django_version': '6.0.6',
    'frontend_framework': 'React TypeScript',
    'api_style': 'Django REST Framework',
    'database_target': 'SQLite/PostgreSQL-compatible',
}


def _issue(level: str, message: str) -> Dict[str, str]:
    return {'level': level, 'message': message}


def validate_ir(ir: Dict[str, Any]) -> List[Dict[str, str]]:
    errors = []

    for key, supported in SUPPORTED_SETTINGS.items():
        actual = (ir.get('settings') or {}).get(key, supported)
        if actual != supported:
            errors.append(_issue('error', f'Unsupported project setting {key}={actual!r}; supported value is {supported!r}'))

    identifier = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')
    model_ids = {m.get('id') for m in ir.get('models', [])}
    endpoint_ids = {e.get('id') for e in ir.get('endpoints', [])}

    # Models should have at least one field
    for m in ir.get('models', []):
        for label, value in (('model name', m.get('name')), ('app label', m.get('app_label'))):
            if not isinstance(value, str) or not identifier.fullmatch(value) or keyword.iskeyword(value):
                errors.append(_issue('error', f'Invalid {label} {value!r}'))
        if not m.get('fields'):
            errors.append(_issue('error', f"Model '{m.get('name')}' has no fields"))

    # Endpoints: no duplicate path+method
    seen = set()
    for e in ir.get('endpoints', []):
        key = (e.get('path'), e.get('method'))
        if key in seen:
            errors.append({'level': 'error', 'message': f"Duplicate endpoint {e.get('method')} {e.get('path')}"})
        seen.add(key)

    # Pages: unique slugs
    slugs = {}
    for p in ir.get('pages', []):
        slug = p.get('slug')
        if slug in slugs:
            errors.append({'level': 'error', 'message': f"Duplicate page slug '{slug}'"})
        slugs[slug] = p.get('id')
        stack = list(p.get('components') or [])
        while stack:
            component = stack.pop()
            stack.extend(component.get('children') or [])
            component_type = component.get('component_type')
            bindings = component.get('bindings') or []
            if component_type in {'table', 'form'} and not bindings:
                errors.append(_issue('warning', f"Page '{p.get('name')}' has an unbound {component_type} component"))
            for binding in bindings:
                source = binding.get('source', '')
                match = re.fullmatch(r'(model|endpoint):(\d+)', source)
                if not match:
                    errors.append(_issue('error', f"Component '{component.get('component_id')}' has invalid binding source {source!r}"))
                    continue
                source_id = int(match.group(2))
                valid_ids = model_ids if match.group(1) == 'model' else endpoint_ids
                if source_id not in valid_ids:
                    errors.append(_issue('error', f"Component '{component.get('component_id')}' references missing {match.group(1)} {source_id}"))

    # Routes: methods present and valid
    VALID_METHODS = {'GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'}
    for r in ir.get('routes', []):
        methods = r.get('methods') or []
        if not methods:
            errors.append({'level': 'error', 'message': f"Route {r.get('url_pattern')} has no methods"})
            continue
        for m in methods:
            if not isinstance(m, str) or m.strip().upper() not in VALID_METHODS:
                errors.append({'level': 'error', 'message': f"Route {r.get('url_pattern')} has invalid method '{m}'"})

    # Workflows: ensure each workflow has nodes and contains start/end
    for w in ir.get('workflows', []):
        nodes = w.get('nodes', [])
        if not nodes:
            errors.append({'level': 'error', 'message': f"Workflow '{w.get('name')}' has no nodes"})
            continue
        node_types = [n.get('node_type') for n in nodes]
        if 'start' not in node_types:
            errors.append({'level': 'error', 'message': f"Workflow '{w.get('name')}' has no start node"})
        if 'end' not in node_types:
            errors.append({'level': 'error', 'message': f"Workflow '{w.get('name')}' has no end node"})

    return errors
