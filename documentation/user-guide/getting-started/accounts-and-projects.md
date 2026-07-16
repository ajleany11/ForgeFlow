---
title: Accounts and projects
description: Sign in, create a project, switch projects, and respond to invitations.
audience: users
last_reviewed: 2026-07-16
last_update:
  date: 2026-07-16
---

# Accounts and projects

## Sign in or register

Use the authentication screen to register an account or sign in. ForgeFlow stores an access token and refresh token in the browser for the current account. If an access token expires, the application attempts to refresh it before returning you to sign-in.

Previously used accounts can be remembered in the account switcher. Removing a remembered account removes its saved browser credentials; it does not delete the ForgeFlow user.

## Create a project

1. Open the project menu in the header.
2. Choose **Create new project**.
3. Enter a name, slug, and optional description.
4. Submit the form. The creator becomes the project owner.

The dialog previews the slug that ForgeFlow derives from the project name; you can edit it before creating the project.

![ForgeFlow Create project dialog with project name, slug, and description fields.](./assets/create-project-form.png)

The project slug identifies the project in project-scoped requests. Keep it short, readable, and unique.

## Switch projects

Select another project from the project menu. ForgeFlow reloads the dashboard and feature data for the selected project and remembers the selection in the browser.

## Respond to invitations

An owner can invite an existing ForgeFlow user as a developer or reviewer. Invitations remain pending until the invited user accepts or declines them. Accepting creates project membership; declining leaves the project unchanged.

If a project is missing, confirm that you accepted its invitation and that the owner has not removed your membership.
