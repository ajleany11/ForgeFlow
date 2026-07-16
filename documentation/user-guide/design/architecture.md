---
title: Architecture Designer
description: Build and arrange the high-level application architecture graph.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# Architecture Designer

The Architecture Designer stores a project canvas containing nodes, edges, and a viewport. It is intended for high-level runtime components rather than database fields or detailed workflow logic.

## Create a diagram

1. Select **Add node** and choose the component type.
2. Enter a label and description.
3. Drag from one node handle to another to create a connection.
4. Drag nodes to refine the layout, or use **Auto arrange** for a deterministic left-to-right layout.
5. Select a node or edge to inspect it. Double-click a node to edit it.

The details panel identifies the selected component and lists every connection attached to it.

![ForgeFlow Architecture Designer showing connected application components and the selected API node details.](./assets/architecture-designer-canvas.png)

Duplicate connections are rejected. Deleting a node also removes its attached edges. Canvas changes preserve the backend payload shape: nodes, edges, and viewport.

## Navigation and persistence

Use the canvas controls to zoom, pan, fit the graph, and inspect the minimap. Node positions save after a completed drag; viewport changes save after navigation finishes. A delayed save response should not move a node back to an older position.

Reviewers can navigate and select but cannot mutate or persist the graph.
