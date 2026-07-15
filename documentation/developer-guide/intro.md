---
title: ForgeFlow Developer Guide
description: Maintain, test, extend, and release the ForgeFlow platform.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
slug: /
sidebar_position: 1
---

# ForgeFlow Developer Guide

ForgeFlow is a Django REST Framework backend with a React, TypeScript, and Vite frontend. Product data is project-scoped and the generator translates that data into a separate application package.

Use this guide to understand the repository, run it locally, preserve authorization boundaries, extend the product, and validate generated output.

## Start here

1. Complete [Local development](./setup/local-development.md).
2. Read the [System overview](./architecture/system-overview.md).
3. Review [Data and permissions](./architecture/data-and-permissions.md) before changing project-scoped APIs.
4. Use the generated [API Reference](/developers/api-reference) for exact paths and wire shapes.

The [User Guide](/users/) describes visible product workflows. Avoid duplicating those workflows here unless implementation context is necessary.
