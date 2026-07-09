# ForgeFlow documentation authoring

This directory contains the repository-hosted Docusaurus site. It is separate from the root `docs/` Django application and from documentation emitted inside generated application packages.

## Commands

```powershell
cd documentation
npm.cmd install
npm.cmd run start
npm.cmd run check:content
npm.cmd run typecheck
npm.cmd run build
npm.cmd run serve
```

Local search is available only from the built site served by `npm.cmd run serve`.

## Content ownership

- `user-guide/` explains visible product workflows and role behavior.
- `developer-guide/` explains implementation, extension, testing, generation, and releases.
- `static/openapi/forgeflow.yaml` is generated from Django; do not hand-edit it.
- `src/pages/developers/api-reference.tsx` renders the committed schema with Redoc.

Every guide page must include `title`, `description`, `audience`, and `last_reviewed` front matter. Use stable headings, relative documentation links, sanitized examples, and screenshots only when they clarify an interaction that text cannot.

## Generate the API schema

From the repository root:

```powershell
venv\Scripts\python.exe manage.py spectacular --file documentation/static/openapi/forgeflow.yaml --validate --fail-on-warn
```

Resolve schema warnings in the owning view or serializer. Do not change runtime API behavior merely to make documentation generation pass.

## Review checklist

- Confirm the behavior against the current product and API.
- Update `last_reviewed` only after verification.
- Build with broken-link checking enabled.
- Test local search from the served production build.
- Regenerate OpenAPI for API changes.
- Keep secrets, production URLs, private data, and build output out of the repository.
