---
title: Graph canvases
description: Maintain shared React Flow behavior across architecture, database, and workflow surfaces.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Graph canvases

Architecture Designer, Database Explorer, and Workflow Designer use `@xyflow/react` through shared graph primitives under `src/components/Graph/`.

## Shared expectations

- Use `ReactFlowProvider`, background, controls, minimap, smooth-step edges, marker arrows, and consistent zoom limits.
- Define node types outside render scope and memoize stable option objects.
- Keep node geometry stable. Do not animate or transform node wrappers, handles, or edge paths in ways that change React Flow measurements.
- Use `.dragging` and `.selected` wrapper states for feedback.
- Call `useUpdateNodeInternals` when dynamic handles change.
- Use the shared deterministic layout helper instead of adding another graph-layout dependency.

## Persistence

Controlled node changes update local state immediately. Persist node positions from drag-stop callbacks using the latest ref-backed graph snapshot. Save responses may update metadata but must not rehydrate the active graph and overwrite newer local positions.

Architecture persists nodes, edges, and viewport. Workflow persistence follows its existing bulk payload. Database Explorer is a read-only projection and does not persist React Flow positions.

Reviewers can navigate and select, but mutating handlers must be blocked before they call APIs.
