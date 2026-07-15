---
title: Code Generation
description: Generate, inspect, preview, and export a project package.
audience: users
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Code Generation

Code Generation converts the current ForgeFlow project into an intermediate representation and then emits backend, frontend, workflow, and documentation files.

## Generate safely

1. Validate models, routes, APIs, UI bindings, and workflows in their source tools.
2. Open **Code Generation** and start generation for the active project.
3. Review validation output before trusting generated files.
4. Browse file summaries by root, application label, category, and path.
5. Open individual file previews when investigating a result.
6. Export the generated package when it is ready for external validation.

Regeneration replaces the stored generated representation for the project. Treat ForgeFlow design data—not edited generated output—as the source of truth.

Generated packages include their own documentation under the generated `docs/` root. That material documents the exported application, while this site documents ForgeFlow itself.

Reviewers can inspect generated files but cannot run protected generation or export mutations.
