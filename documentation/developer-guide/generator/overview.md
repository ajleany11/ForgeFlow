---
title: Generator architecture
description: Understand the intermediate representation and generated-file pipeline.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Generator architecture

The generator reads project design data, normalizes it into an intermediate representation, validates cross-feature assumptions, renders files, stores generated-file records, and optionally packages them for export.

`generator/scaffold.py` is the main source for generated backend, frontend, workflow, and documentation output. `generator/views.py` exposes IR, validation, generation, file, preview, and ZIP export actions. `generator/tests.py` is the primary regression suite for deterministic output and package content.

Generated files include a root, application label, category, path, content, and timestamps. Preserve root-aware paths and category semantics because the frontend file browser and deployment-readiness checks depend on them.

The generator emits application documentation under the generated package's `docs/` directory. Do not couple those templates to the ForgeFlow Docusaurus site.
