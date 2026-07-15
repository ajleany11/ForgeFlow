---
title: Validate a generated package
description: Smoke-test exported backend, frontend, API, and documentation output from a clean directory.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Validate a generated package

Do not validate generation only by inspecting files inside the ForgeFlow repository. Export into a clean temporary directory and test the package as a consumer receives it.

## Backend checks

1. Create a fresh virtual environment.
2. Install the generated backend requirements.
3. Run `manage.py check`.
4. Run migrations.
5. Run generated backend tests.
6. Obtain a JWT and perform authenticated create, list, update, and delete requests against a representative generated resource.

## Frontend checks

1. Install dependencies from the generated frontend lockfile.
2. Run the production build.
3. Confirm Vite environment typing and TypeScript project references are valid.
4. Run `npm audit --audit-level=high`.

## Documentation checks

Confirm the generated package contains its README, data-model, API, UI-page, workflow, architecture, and manifest documentation. These describe the generated application and should agree with the exported IR.

Delete the temporary export only after failures have been captured with reproducible commands.
