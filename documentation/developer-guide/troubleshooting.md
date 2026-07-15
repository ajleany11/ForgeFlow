---
title: Developer troubleshooting
description: Diagnose common local backend, frontend, schema, docs, and generated-package failures.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Developer troubleshooting

## Django cannot import `corsheaders` or `drf_spectacular`

Install the pinned root requirements into the active virtual environment. Confirm that commands use the same environment's Python executable.

## The frontend receives CORS errors

Run Vite on the configured localhost or `127.0.0.1` origin, or deliberately update `CORS_ALLOWED_ORIGINS` for the local origin. Do not use a wildcard as a shortcut.

## OpenAPI generation emits warnings

Find the named view or operation. Add a concrete serializer, parameter declaration, response map, or `@extend_schema` annotation. Regenerate with `--fail-on-warn` until the document is complete.

## Docusaurus search returns no results

Local search does not index the development server. Run `npm.cmd run build`, then `npm.cmd run serve`, and search the served production output.

## Docusaurus cannot render Redoc during build

Keep Redoc inside `BrowserOnly`. The static build should emit the page shell and load `/openapi/forgeflow.yaml` only in the browser.

## A generated frontend fails on Vite types

Confirm that the generator emitted `src/vite-env.d.ts` and that TypeScript project references match the generated package layout. Fix the scaffold template and add a generator regression test instead of weakening the generated compiler configuration.
