# ForgeFlow Agent Guidance

## Codex Token-Efficient Working Rules

* Start with the smallest executable reproduction before broad repo inspection.
* Use the error, failing endpoint, failing test, or exact UI symptom to choose frontend, backend, database, or configuration scope.
* Do not search the entire repo unless targeted searches fail.
* Prefer exact feature folders, exact symbols, and +/-30-60 line reads over whole-file reads.
* Do not inspect unrelated feature folders unless evidence points there.
* Ignore IDE tabs unless the prompt explicitly says they are relevant.
* Reuse known ForgeFlow patterns instead of rediscovering them.
* Run one baseline `git status` and one final diff/status check; avoid repeated status checks.
* For frontend tasks, start with the page, component, API helper, or test named in the prompt.
* For backend tasks, start with the app's `urls.py`, relevant view, serializer, model, and migration state if schema symptoms exist.
* Run focused tests first. Run full lint/build only if shared types, routing, app shell, or production compilation may be affected.
* Stop and ask before expanding into unrelated subsystems, changing local data, resetting users/passwords, or making broad refactors.
* Keep progress updates minimal: one update per investigation phase, not one per file read.
* Preserve existing API paths, response shapes, UI behavior, unrelated user changes, and accepted merge resolutions.

### ForgeFlow Feature Scope Hints

Frontend API Designer:

* Start with `ForgeFlowFrontEnd/src/api/apiDesignerApi.ts`.
* Then inspect `ForgeFlowFrontEnd/src/pages/ApiDesignerPage.tsx`.
* Then inspect focused tests and `ForgeFlowFrontEnd/src/components/api-designer/` only if needed.

Backend API Designer:

* Start with `api_designer/urls.py`.
* Then inspect the exact view class in `api_designer/views.py`.
* Then inspect `api_designer/serializers.py`, `api_designer/models.py`, and migrations only if relevant.

Avoid unless evidence points there:

* `venv/`
* Entire-repository searches.
* Unrelated UI Builder, generator, Models & Routing, AppShell, or dashboard files.
* Database inspection for frontend-only defects.
