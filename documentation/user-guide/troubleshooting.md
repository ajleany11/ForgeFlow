---
title: Troubleshooting
description: Resolve common authentication, project, canvas, data, and generation problems.
audience: users
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Troubleshooting

## A page cannot load live data

1. Confirm the Django server is running at `http://127.0.0.1:8000`.
2. Confirm the frontend is running at `http://127.0.0.1:5173`.
3. Verify that the selected project still exists and your account is a member.
4. Sign out and sign in again if token refresh repeatedly fails.
5. Use the page's **Retry** action after correcting the underlying issue.

## A control is disabled or missing

Check your current project's role. Reviewers have read-only access to protected editing surfaces, and membership/settings actions can be owner-only.

## A graph edge attaches incorrectly

Fit the graph, refresh its data, and confirm both endpoint nodes still exist. For the ERD, repair the model relationship in Models & Routing. For workflows or architecture, remove the invalid edge and reconnect compatible handles.

## Changes appear to snap back

Wait for the drag to finish before navigating away. If an older saved position replaces a newer one, capture the project, canvas, node, and steps used; that is a persistence-order defect rather than expected behavior.

## Generation fails

Run validation in Models & Routing, API Designer, UI Builder, and Workflows. Fix the source definition named in the error, then regenerate. If generation succeeds but the exported package fails, use the clean-export checks in the [Developer Guide](/developers/generator/generated-package).
