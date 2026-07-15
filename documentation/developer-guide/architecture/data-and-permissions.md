---
title: Data and permissions
description: Preserve project isolation, roles, invitations, and mutation rules.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Data and permissions

`Project` is the principal data boundary. Most domain records point directly to a project or reach one through their parent object.

## Membership roles

- `owner` manages the project, membership, invitations, and owner-only settings.
- `developer` edits project design and planning data where supported.
- `reviewer` inspects and reviews but is blocked from protected mutations.

Do not trust a project identifier from request data. Resolve it through the authenticated user's accessible projects and verify related objects belong to the same project. The same rule applies when assigning a task owner, sprint, endpoint schema, workflow node, UI binding, or relationship field.

Invitations are separate records until accepted. Creating an invitation must not create membership early. Permission changes and membership changes should produce activity entries where the existing domain flow expects them.

## Settings

Project settings use a JSON-backed field with typed serializer keys. Updates merge supported keys instead of replacing the complete blob. Preserve unknown or unrelated settings when adding a new section.
