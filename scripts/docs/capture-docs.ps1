[CmdletBinding()]
param(
    [ValidateSet('all', 'getting-started', 'architecture', 'models-routing', 'workflows')]
    [string]$Section = 'all'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stateRoot = Join-Path $repoRoot 'var\demo'
$runtimeFile = Join-Path $stateRoot 'runtime.json'
$captureRuntimeFile = Join-Path $stateRoot 'docs-capture.runtime.json'
$captureDatabase = Join-Path $stateRoot 'docs-capture.sqlite3'
$baselineDatabase = Join-Path $stateRoot 'demo.baseline.sqlite3'
$frontend = Join-Path $repoRoot 'ForgeFlowFrontEnd'
$python = Join-Path $repoRoot 'venv\Scripts\python.exe'
$developerDatabase = [IO.Path]::GetFullPath((Join-Path $repoRoot 'db.sqlite3'))
$docsUsername = if ($env:FORGEFLOW_DOCS_USERNAME) { $env:FORGEFLOW_DOCS_USERNAME } else { 'forgeflow-demo' }
$docsPassword = $env:FORGEFLOW_DOCS_PASSWORD

if (-not $docsPassword) { throw 'FORGEFLOW_DOCS_PASSWORD is required.' }
if (-not (Test-Path $runtimeFile)) { throw 'Demo runtime is missing. Run scripts\demo\prepare-demo.ps1 first.' }
if (-not (Test-Path $python)) { throw "Python environment is missing: $python" }

$runtime = Get-Content -LiteralPath $runtimeFile -Raw | ConvertFrom-Json
$statePrefix = [IO.Path]::GetFullPath($stateRoot).TrimEnd('\') + '\'
$databasePath = [IO.Path]::GetFullPath($captureDatabase)
if (-not $databasePath.StartsWith($statePrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Documentation capture refuses to seed a database outside var\demo.'
}
if ($databasePath -eq $developerDatabase) { throw 'Documentation capture refuses to seed db.sqlite3.' }

$listener = Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue
if ($listener) {
    Write-Host 'Reusing the existing ForgeFlow server on http://127.0.0.1:8080; skipping seed and build.'
} else {
    if (Test-Path $baselineDatabase) {
        Copy-Item -LiteralPath $baselineDatabase -Destination $databasePath -Force
    } elseif (Test-Path $databasePath) {
        Remove-Item -LiteralPath $databasePath -Force
    }
    @{
        database = $databasePath
        secret = [string]$runtime.secret
        url = 'http://127.0.0.1:8080'
    } | ConvertTo-Json | Set-Content -LiteralPath $captureRuntimeFile -Encoding UTF8

    $env:DJANGO_SETTINGS_MODULE = 'ForgeFlow.demo_settings'
    $env:FORGEFLOW_DEMO_DB = $databasePath
    $env:FORGEFLOW_DEMO_SECRET_KEY = [string]$runtime.secret
    $env:FORGEFLOW_DEMO_OWNER_PASSWORD = $docsPassword
    $env:FORGEFLOW_DEMO_REVIEWER_PASSWORD = [Guid]::NewGuid().ToString('N')
    try {
        Push-Location $repoRoot
        try {
            & $python manage.py migrate --noinput
            if ($LASTEXITCODE -ne 0) { throw 'Documentation demo migration failed.' }
            & $python manage.py seed_live_demo --owner-username $docsUsername
            if ($LASTEXITCODE -ne 0) { throw 'Documentation demo seed failed.' }
        } finally {
            Pop-Location
        }

        Push-Location $frontend
        try {
            $env:VITE_API_BASE_URL = '/api'
            & npm.cmd run build
            if ($LASTEXITCODE -ne 0) { throw 'Frontend build for documentation capture failed.' }
        } finally {
            Remove-Item Env:VITE_API_BASE_URL -ErrorAction SilentlyContinue
            Pop-Location
        }
    } finally {
        Remove-Item Env:DJANGO_SETTINGS_MODULE, Env:FORGEFLOW_DEMO_DB, Env:FORGEFLOW_DEMO_SECRET_KEY, Env:FORGEFLOW_DEMO_OWNER_PASSWORD, Env:FORGEFLOW_DEMO_REVIEWER_PASSWORD -ErrorAction SilentlyContinue
    }
}

if (-not (Test-Path $captureRuntimeFile) -and -not $listener) {
    throw 'Documentation capture runtime was not created.'
}

$grepBySection = @{
    'getting-started' = '@getting-started'
    'architecture' = '@architecture'
    'models-routing' = '@models-routing'
    'workflows' = '@workflows'
}
$playwrightArguments = @('exec', '--', 'playwright', 'test', '--config=playwright.docs.config.ts')
if ($Section -ne 'all') {
    $playwrightArguments += @('--grep', $grepBySection[$Section])
}

Push-Location $frontend
try {
    & npm.cmd @playwrightArguments
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
