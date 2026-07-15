---
title: Build your first application
description: Follow the shortest supported path from a new project to generated files.
audience: users
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Build your first application

This walkthrough creates enough project data to exercise ForgeFlow's main design and generation path. Names are examples; adapt them to your application.

## 1. Create the project

Create a project named `Issue Tracker` with a slug such as `issue-tracker`. Confirm that the project appears in the header and that the Dashboard loads.

## 2. Define the architecture

Open **Architecture** and add the major runtime components—for example, a web client, API service, and database. Connect related components using node handles. Drag nodes into a readable flow and save the canvas.

## 3. Create the data model

Open **Models & Routing** and create an `Issue` model. Add fields such as `title`, `description`, `status`, and `created_at`. Use validation before moving on. Add relationships only after both participating models and fields exist.

## 4. Add routes and APIs

Create the routes the application requires. In **API Designer**, define endpoint methods, paths, descriptions, request schemas, and response schemas. Run the available validation or preview actions before generation.

## 5. Design a page

Open **UI Builder**, create a page, and add components. Select components to edit their properties and create endpoint bindings where the interface needs API data.

## 6. Define behavior

Open **Workflows**, create a workflow, and drag nodes from the palette onto the canvas. Connect valid handles, configure node properties, and run workflow validation.

## 7. Generate the project

Open **Code Generation**. Generate the current project, inspect the generated file categories and previews, and resolve validation errors in the source design rather than editing generated previews as the source of truth.

## Expected result

The generated package contains backend, frontend, workflow, and documentation artifacts derived from the project. Generation does not deploy the application or push it to a repository automatically.

:::tip Work incrementally
Generate early with a small model and page. Add complexity only after the basic package validates and builds.
:::
