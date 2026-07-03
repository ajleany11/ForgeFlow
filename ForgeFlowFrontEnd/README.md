# ForgeFlow frontend

The ForgeFlow product client is a React 19, TypeScript, and Vite application. It authenticates against the Django REST API, maintains selected-project context, and renders the design, collaboration, generation, and settings surfaces.

## Run locally

Start the Django backend from the repository root, then run:

```powershell
npm.cmd install
npm.cmd run dev
```

The frontend is served at `http://127.0.0.1:5173` by default.

## Checks

```powershell
npm.cmd exec -- vitest run <focused-test-files>
npm.cmd run lint
npm.cmd run build
```

## Architecture and conventions

- [Frontend architecture](../documentation/developer-guide/architecture/frontend.md)
- [Graph canvas conventions](../documentation/developer-guide/architecture/graph-canvases.md)
- [Testing and verification](../documentation/developer-guide/testing.md)
- [User Guide](../documentation/user-guide/intro.md)
