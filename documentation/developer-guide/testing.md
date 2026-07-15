---
title: Testing and verification
description: Run focused backend, frontend, schema, documentation, and generated-output checks.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Testing and verification

Start with the smallest test that reproduces the changed behavior. Expand only when shared types, routing, permissions, generation, or production compilation is affected.

## Backend

```powershell
venv\Scripts\python.exe manage.py check
venv\Scripts\python.exe manage.py test <app-name> -v 1
```

Run migrations checks when models or migrations change.

## Frontend

```powershell
cd ForgeFlowFrontEnd
npm.cmd exec -- vitest run <focused-test-files>
npm.cmd run lint
npm.cmd run build
```

Vitest does not accept Jest-only command flags. For visible UI changes, verify the real interaction in a rendered browser at desktop and narrow widths.

## Documentation and schema

```powershell
venv\Scripts\python.exe manage.py spectacular --file documentation/static/openapi/forgeflow.yaml --validate --fail-on-warn
cd documentation
npm.cmd run typecheck
npm.cmd run build
npm.cmd run serve
```

Finish with `git diff --check` and a scoped status/diff review.
