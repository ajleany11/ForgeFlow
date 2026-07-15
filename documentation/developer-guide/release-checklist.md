---
title: Release checklist
description: Verify the platform, schema, documentation, and generated application before release.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Release checklist

## Platform

- Django checks, migrations, and affected backend tests pass.
- Focused frontend tests, lint, and production build pass.
- Authentication, project switching, and role restrictions are smoke-tested.
- Graph editing and reviewer read-only behavior are rendered and exercised when relevant.

## API and documentation

- OpenAPI regenerates with validation and no warnings.
- The committed schema matches the generated result.
- Docusaurus typecheck and production build pass with no broken links.
- Local search works from the built site.
- User and developer pages affected by the release have current review dates.

## Generated output

- A clean export passes backend checks, migrations, tests, and authenticated CRUD smoke testing.
- The exported frontend installs and builds.
- The exported package passes the configured high-severity dependency audit.
- Generated documentation and manifest files are present and consistent.

## Repository

- No secrets, local databases, build output, or temporary QA artifacts are staged.
- `git diff --check` passes.
- Remaining changes match the intended release scope.
