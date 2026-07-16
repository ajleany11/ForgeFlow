---
title: Database Explorer
description: Inspect the project ERD, fields, constraints, and relationships.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# Database Explorer

Database Explorer is a read-only entity relationship diagram generated from the project's Models & Routing definitions.

Each table node shows its application label, model name, description, field type, and field constraints. Badges identify primary keys, required fields, and unique fields. Relationship edges attach to matching field handles when the backend data identifies a field.

## Inspect the ERD

- Pan and zoom with the canvas or controls.
- Use **Fit view** to frame the complete graph.
- Use the minimap to navigate a large model.
- Select a table to open its details panel.
- Refresh after model or relationship changes.

The selected table's panel summarizes its fields and incoming and outgoing relationships.

![ForgeFlow Database Explorer showing the seeded entity relationship diagram and Asset table details.](./assets/database-explorer-erd.png)

Database Explorer does not edit model positions or definitions. Make structural changes in Models & Routing, then refresh the ERD.
