---
title: System overview
description: Follow data from the browser through project-scoped APIs to generation output.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# System overview

```mermaid
flowchart LR
  Browser[React + TypeScript client] -->|JWT requests| API[Django REST Framework]
  API --> Auth[Accounts and project membership]
  API --> Design[Design apps]
  API --> Plan[Projects and collaboration]
  Design --> DB[(SQLite in local development)]
  Plan --> DB
  API --> IR[Generator intermediate representation]
  IR --> Files[Stored generated files]
  Files --> Export[Generated application package]
  Schema[drf-spectacular] --> Docs[Docusaurus API reference]
  API --> Schema
```

## Runtime boundaries

- `ForgeFlow/` contains Django project configuration and root URL routing.
- Domain apps own models, serializers, views, URLs, and tests.
- `ForgeFlowFrontEnd/` is the product client. It talks to `/api/...` using Axios and JWT bearer tokens.
- `documentation/` is a separate static Docusaurus application. It does not participate in product runtime.
- `generator/` builds an intermediate representation and emits backend, frontend, workflow, and generated-project documentation files.

The generated application is an output of ForgeFlow, not another runtime module inside the platform.
