---
title: Contributing
description: Make focused ForgeFlow changes while preserving APIs, permissions, and documentation.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Contributing

## Working rules

- Start from the failing endpoint, test, page, or exact UI symptom.
- Inspect the owning feature folder before expanding scope.
- Preserve existing API paths, response shapes, routes, and project role behavior unless a change explicitly requires a migration.
- Reuse existing API helpers, graph primitives, activity logging, and permission patterns.
- Keep persistence side effects outside React state updater callbacks.
- Do not overwrite unrelated work in a dirty worktree.

## Documentation requirement

Update the affected User Guide page for visible behavior and the Developer Guide for architecture, setup, or extension changes. Regenerate OpenAPI when public API behavior changes. Set `last_reviewed` to the review date only after confirming the page against current code.

Use sanitized data in screenshots and examples. Never commit access tokens, production URLs, local databases, or credentials.

## Change handoff

Report changed areas, focused tests, build results, schema status, and any browser/runtime limitation separately. Do not present compilation as proof of visual correctness.
