---
title: API Designer
description: Define endpoint methods, paths, schemas, and generation options.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# API Designer

API Designer manages reusable schemas and endpoint definitions for the generated application. It is separate from the ForgeFlow platform API documented in the [Developer API Reference](/developers/api-reference).

## Define an endpoint

1. Select or create an API schema when the endpoint has a structured body or response.
2. Create an endpoint with its HTTP method, path, name, and description.
3. Choose request and response schemas as required.
4. Configure authentication, permissions, pagination, filtering, ordering, or other supported options.
5. Save the endpoint and inspect its linked route, request schema, and response schema metadata.

The selected endpoint editor keeps its method, path, linked schemas, and generation options visible together.

![ForgeFlow API Designer showing a selected maintenance-request endpoint and its linked schemas.](./assets/api-designer-endpoint-editor.png)

Method accents and selected states help distinguish endpoint cards. The current API provides endpoint and schema definitions, not a relationship graph, so API Designer remains a list-and-detail editor rather than a canvas.

An endpoint definition does not become a live ForgeFlow backend route. It becomes an input to project generation.
