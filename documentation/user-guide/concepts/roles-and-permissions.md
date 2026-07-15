---
title: Roles and permissions
description: Understand owner, developer, and reviewer access within a project.
audience: users
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Roles and permissions

Membership is project-specific. A user can hold different roles in different projects.

| Role | Intended access |
| --- | --- |
| Owner | Full project access, including membership, invitations, settings, and destructive project operations. |
| Developer | Create and modify project design, planning, generated, and integration data where the feature permits it. |
| Reviewer | Navigate, inspect, select, comment, and review without changing protected project data. |

Reviewer restrictions are enforced in both the interface and project-scoped backend operations. In graph tools, reviewers can pan, zoom, select, and inspect, but cannot drag nodes, connect edges, delete graph elements, auto-arrange, or persist canvas changes.

Owner-only controls include project membership management and settings operations that affect the whole project. If a control is disabled or absent, confirm your current project's role before treating it as an error.

:::warning Project boundaries
An authenticated account does not automatically have access to every project. ForgeFlow filters project-scoped data by membership and validates ownership for privileged operations.
:::
