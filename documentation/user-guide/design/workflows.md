---
title: Workflow Designer
description: Create, connect, configure, validate, and save workflow graphs.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# Workflow Designer

Workflow Designer models application behavior as a graph of typed nodes and directed edges.

## Create a workflow

1. Create or select a workflow.
2. Drag a node type from the palette onto the canvas.
3. Select the node and configure its properties.
4. Drag between compatible handles to add an edge.
5. Select an edge to edit its label or remove it.
6. Run validation and resolve every reported issue before generation.

Selecting a node opens **Node Properties**, where you can confirm its type and configure node-specific behavior.

![ForgeFlow Workflow Designer showing the Maintenance Approval graph and selected approval-node properties.](./assets/workflow-node-properties.png)

Start and end nodes expose different handle structures from processing and decision nodes. Connections update when node types or dynamic data change. Auto-arrange uses the shared deterministic layout without changing workflow semantics.

Dragging persists after the drag completes rather than on every pointer movement. Reviewers can select and navigate but cannot drag, connect, delete, or save.
