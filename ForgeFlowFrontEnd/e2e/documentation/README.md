# Documentation screenshot capture

These Playwright workflows regenerate the screenshots committed beside the ForgeFlow user guides. They create a disposable `var/demo/docs-capture.sqlite3` database from the isolated demo baseline and refuse to use either the developer `db.sqlite3` or the tracked demo database.

## One-time preparation

From the repository root, prepare the existing demo runtime if `var/demo/runtime.json` does not exist:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo\prepare-demo.ps1
```

Install the frontend dependencies and Chromium:

```powershell
cd ForgeFlowFrontEnd
npm.cmd install
npm.cmd exec playwright install chromium
```

## Capture screenshots

Use a fictional documentation account password. The username defaults to `forgeflow-demo`.

```powershell
$docsCredential = Get-Credential -UserName forgeflow-demo -Message 'ForgeFlow documentation account'
$env:FORGEFLOW_DOCS_USERNAME = $docsCredential.UserName
$env:FORGEFLOW_DOCS_PASSWORD = $docsCredential.GetNetworkCredential().Password
npm.cmd run docs:capture
Remove-Item Env:FORGEFLOW_DOCS_USERNAME, Env:FORGEFLOW_DOCS_PASSWORD
```

The command safely reseeds the isolated demo project, rebuilds the frontend with the same-origin `/api` base, starts or reuses `http://127.0.0.1:8080`, and writes viewport-sized PNGs under `documentation/user-guide/**/assets/`.

Focused commands are available for the main workflows:

```powershell
npm.cmd run docs:capture:getting-started
npm.cmd run docs:capture:architecture
npm.cmd run docs:capture:models-routing
npm.cmd run docs:capture:workflows
```

## Add another workflow

1. Add the output path to `helpers/docsCapture.ts`.
2. Add a semantic, read-only Playwright flow to the closest `*.docs.spec.ts` file.
3. Wait for a visible heading, API response, graph node count, or other deterministic state.
4. Call `captureDocsScreenshot` with the guide heading it supports.
5. Add the resulting relative image link and descriptive alt text to the existing guide.

Do not submit destructive forms, persist credentials, capture account menus, or place automatic Playwright failure screenshots in documentation asset folders.

## Troubleshooting

- Missing `runtime.json`: run the one-time demo preparation command.
- Authentication failure: confirm the two `FORGEFLOW_DOCS_*` variables are present and port 8080 is not serving an older demo with different credentials.
- Port 8080 already in use: stop the unrelated process or intentionally reuse a correctly prepared ForgeFlow demo.
- Server startup failure: inspect `var/demo/playwright-results` and confirm Waitress and WhiteNoise are installed from `requirements-demo.txt`.
- Empty or stale screenshots: rerun the full command so the frontend is rebuilt with `VITE_API_BASE_URL=/api` before capture.
