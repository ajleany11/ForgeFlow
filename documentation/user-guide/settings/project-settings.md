---
title: Project Settings
description: Configure project identity, environments, defaults, and owner-managed membership.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# Project Settings

Project Settings is a tabbed settings hub backed by the project's settings data. Direct links can open a specific tab, including environments.

The **General** tab shows project identity and delivery timeline fields together.

![ForgeFlow Project Settings general tab showing project identity and delivery timeline fields.](./assets/project-settings-general.png)

Settings cover the project identity and supported typed configuration, including environment entries. Updates merge recognized keys into the existing settings object so unrelated settings are preserved.

Membership controls are owner-only. Owners can invite users and manage roles from the appropriate settings or team surface. Developers and reviewers should not expect those controls to be enabled.

Before changing an environment or integration value, confirm which generated or deployment behavior consumes it. Never store production secrets in fields that are displayed back to ordinary project members.
