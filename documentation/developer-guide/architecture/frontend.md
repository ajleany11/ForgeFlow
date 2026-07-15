---
title: Frontend architecture
description: Understand the React application shell, page ownership, APIs, and state boundaries.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Frontend architecture

`ForgeFlowFrontEnd/src/App.tsx` owns authentication state, selected project state, dashboard loading, account switching, and top-level page selection. `AppShell` composes the sidebar, header, notifications, search, and the active page content.

## Main layers

- `src/pages/` contains product feature surfaces.
- `src/components/` contains reusable shell, graph, workflow, UI Builder, API Designer, and brand components.
- `src/api/` contains typed Axios helpers and wire types.
- `src/index.css` contains the shared ForgeFlow visual system and feature-scoped styles.

Navigation is application state with targeted URL/hash support for activity and project settings; it is not a conventional client-side route per sidebar item. Preserve existing page labels because they are shared by the sidebar, navigation callbacks, and page selection conditions.

## Data rules

- Keep the selected project explicit in every project-scoped page.
- Preserve backend response shapes at the API-helper boundary.
- Abort or ignore stale async results when a project or selected item changes.
- Do not update external state or call persistence functions inside React state updater callbacks.
- Treat reviewer capability as a product rule, not only a disabled CSS state.
