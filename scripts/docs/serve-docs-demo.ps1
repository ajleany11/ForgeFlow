[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stateRoot = (Resolve-Path (Join-Path $repoRoot 'var\demo')).Path
$runtimeFile = Join-Path $stateRoot 'docs-capture.runtime.json'
$python = Join-Path $repoRoot 'venv\Scripts\python.exe'
$developerDatabase = [IO.Path]::GetFullPath((Join-Path $repoRoot 'db.sqlite3'))

if (-not (Test-Path $runtimeFile)) { throw 'Documentation capture runtime is missing. Run npm.cmd run docs:capture.' }
if (-not (Test-Path $python)) { throw "Python environment is missing: $python" }

$runtime = Get-Content -LiteralPath $runtimeFile -Raw | ConvertFrom-Json
$statePrefix = [IO.Path]::GetFullPath($stateRoot).TrimEnd('\') + '\'
$databasePath = [IO.Path]::GetFullPath([string]$runtime.database)
if (-not $databasePath.StartsWith($statePrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Documentation capture refuses to use a database outside var\demo.'
}
if ($databasePath -eq $developerDatabase) {
    throw 'Documentation capture refuses to use db.sqlite3.'
}
if (-not (Test-Path $databasePath)) { throw "Demo database is missing: $databasePath" }

$env:DJANGO_SETTINGS_MODULE = 'ForgeFlow.demo_settings'
$env:FORGEFLOW_DEMO_DB = $databasePath
$env:FORGEFLOW_DEMO_SECRET_KEY = [string]$runtime.secret
$env:FORGEFLOW_SERVE_FRONTEND = '1'
try {
    Push-Location $repoRoot
    try {
        & $python -m waitress --listen=127.0.0.1:8080 ForgeFlow.wsgi:application
        exit $LASTEXITCODE
    } finally {
        Pop-Location
    }
} finally {
    Remove-Item Env:DJANGO_SETTINGS_MODULE, Env:FORGEFLOW_DEMO_DB, Env:FORGEFLOW_DEMO_SECRET_KEY, Env:FORGEFLOW_SERVE_FRONTEND -ErrorAction SilentlyContinue
}
