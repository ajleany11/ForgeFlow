---
title: Models & Routing
description: Define application models, fields, relationships, and routes.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# Models & Routing

Models & Routing is the source design for generated data structures and application routes.

## Models and fields

Create a model with a valid class-style name and optional description. Add fields using the available field types, then configure requirements such as primary key, required, unique, default, and relationship metadata where supported.

Field names must be unique within a model. Validate a model before depending on it in API schemas or UI bindings.

Open **Manage fields** on a model card to review its field types and constraints in one place.

![ForgeFlow Models & Routing Asset model field drawer showing field types and constraints.](./assets/models-routing-asset-fields.png)

## Relationships

Relationships connect a source model and field to a target model and field. Create both models first. Confirm the relationship kind and deletion behavior before generation because these choices affect emitted backend models.

## Routes

Routes describe application paths and their intended page or endpoint behavior. Use route validation and endpoint-status actions to find missing dependencies. Route endpoint generation writes API Designer data for the route; it does not deploy an endpoint.

Reviewers should treat this surface as read-only.
