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
    for r in ir.get('routes', []):
        if not r.get('methods'):
            errors.append({'level': 'error', 'message': f"Route {r.get('url_pattern')} has no methods"})

    return errors
