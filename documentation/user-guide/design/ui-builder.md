---
title: UI Builder
description: Create pages, arrange components, and bind them to project endpoints.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# UI Builder

UI Builder manages project pages, page components, component properties, ordering, and endpoint bindings.

## Build a page

1. Create a page with a name, slug, description, and status.
2. Add components from the available component types.
3. Select a component and edit its content, layout, style, and component-specific properties.
4. Reorder or remove components as the page evolves.
5. Bind a component to a compatible API Designer endpoint when it needs data or an action.

Select a component in the tree to open its settings alongside the page preview.

![ForgeFlow UI Builder showing the Asset Operations page component tree and selected table settings.](./assets/ui-builder-component-tree.png)

Bindings reference endpoint definitions; they do not call arbitrary URLs outside the project model. If a binding target is missing, define or generate the endpoint first and reload the page data.

Reviewers can inspect pages and component configuration but cannot save mutations.
