---
title: OpenAPI schema workflow
description: Generate, validate, annotate, and review the committed ForgeFlow OpenAPI schema.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# OpenAPI schema workflow

drf-spectacular generates the ForgeFlow OpenAPI document from URLs, views, serializers, authentication, and explicit annotations.

## Generate the schema

Windows:

```powershell
venv\Scripts\python.exe manage.py spectacular --file documentation/static/openapi/forgeflow.yaml --validate --fail-on-warn
```

macOS or Linux:

```bash
venv/bin/python manage.py spectacular --file documentation/static/openapi/forgeflow.yaml --validate --fail-on-warn
```

The committed schema powers the static [API Reference](/developers/api-reference), so the documentation build does not need a running backend. A development schema endpoint is also available at `/api/schema/`.

## Annotation rules

- Prefer serializer classes over free-form schemas.
- Use `@extend_schema` for APIViews, custom actions, polymorphic responses, or parameters inference cannot determine.
- Give custom operations stable IDs and useful descriptions.
- Keep annotations adjacent to the implementation and do not change runtime wire shapes to make schema generation easier.
- Regenerate the committed file whenever a public URL, request, response, or authentication rule changes.

Schema validation is a required release check. Warnings must be resolved or deliberately justified in code; silently generated incomplete operations are not acceptable.
