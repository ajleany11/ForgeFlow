---
title: API overview
description: Authenticate with and navigate the ForgeFlow platform API.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# API overview

ForgeFlow exposes a JSON API under `/api/`. Obtain JWT access and refresh tokens from the authentication endpoints, then send the access token on protected requests:

```http
Authorization: Bearer <access-token>
Content-Type: application/json
```

The platform uses these principal namespaces:

| Prefix | Domain |
| --- | --- |
| `/api/auth/` | Registration, login, refresh, and current user. |
| `/api/projects/` | Projects and nested planning, membership, settings, and activity actions. |
| `/api/models-routing/` | Models, fields, relationships, routes, and validation. |
| `/api/ui-builder/` | Pages, components, and bindings. |
| `/api/architecture/` | Architecture canvases and ERD data. |
| `/api/api-designer/` | Project API schemas, endpoints, preview, and validation. |
| `/api/workflows/` | Workflows, graph records, and validation. |
| `/api/generator/` | IR, generated files, previews, generation, and exports. |
| `/api/comments/` | Entity comments and project discussions. |
| `/api/git-integration/` | Repository connection metadata. |

Use the generated [API Reference](/developers/api-reference) for exact operations and schemas. Error responses follow DRF conventions unless a domain view documents a more specific shape.
