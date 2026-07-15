---
title: Backend architecture
description: Understand Django application ownership and backend request conventions.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Backend architecture

| Application | Responsibility |
| --- | --- |
| `accounts` | Registration, JWT login, token refresh, and current-user data. |
| `projects` | Projects, membership, invitations, settings, tasks, sprints, milestones, timeline, activity, and dashboard data. |
| `models_routing` | Model, field, relationship, and route definitions plus validation and endpoint generation. |
| `ui_builder` | Pages, page components, endpoint bindings, and overview data. |
| `designer` | Architecture canvas persistence and read-only ERD projection. |
| `api_designer` | Project API schemas, endpoints, validation, preview, and overview data. |
| `workflows` | Workflows, nodes, edges, bulk graph persistence, validation, and overview data. |
| `generator` | IR, validation, generated-file persistence, preview, and ZIP export. |
| `comments` | Entity comments and project discussion threads. |
| `git_integration` | Project repository connection metadata. |
| `docs` | Reserved Django application; it is not the Docusaurus content directory. |

## Request conventions

DRF authenticates with Simple JWT and requires authentication by default. Most feature viewsets filter querysets by project membership and validate project ownership or role before mutations.

Use serializers for wire-shape validation. Put cross-object project checks in the view or shared permission/service helpers already used by that domain. Log meaningful user-visible operations through the existing project activity system.

When adding an endpoint, update its schema annotation if drf-spectacular cannot infer the request or response shape.
