from typing import List, Dict, Any


def validate_ir(ir: Dict[str, Any]) -> List[Dict[str, str]]:
    errors = []

    # Models should have at least one field
    for m in ir.get('models', []):
        if not m.get('fields'):
            errors.append({'level': 'error', 'message': f"Model '{m.get('name')}' has no fields"})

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
