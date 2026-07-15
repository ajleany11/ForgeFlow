---
title: Git Integration and Deployments
description: Connect project repository metadata and review deployment readiness.
audience: users
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Git Integration and Deployments

## Git Integration

Git Integration stores project repository connection settings such as provider, repository URL, branch, and related configuration supported by the form. Saving settings does not silently rewrite source files or publish generated output unless an explicit product action says so.

Treat access tokens and credentials as secrets. Do not place them in descriptions, screenshots, generated documentation, or discussion threads.

## Deployments

The Deployments page reports readiness based on generated files and project configuration. Use it to identify missing generation or integration prerequisites and follow the available navigation back to the source feature.

Deployment readiness is not proof that a generated application has passed its own migrations, tests, frontend build, or security checks. Validate the exported package separately before release.
