[CmdletBinding()]
param(
    [SecureString]$OwnerPassword,
    [SecureString]$ReviewerPassword
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stateRoot = Join-Path $repoRoot 'var\demo'
$python = Join-Path $repoRoot 'venv\Scripts\python.exe'
$frontend = Join-Path $repoRoot 'ForgeFlowFrontEnd'
$database = Join-Path $stateRoot 'demo.sqlite3'
$baseline = Join-Path $stateRoot 'demo.baseline.sqlite3'
$runtimeFile = Join-Path $stateRoot 'runtime.json'
$developerDatabase = Join-Path $repoRoot 'db.sqlite3'

function Convert-SecureStringToPlainText([SecureString]$Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

if (-not $OwnerPassword) { $OwnerPassword = Read-Host 'Demo owner password' -AsSecureString }
if (-not $ReviewerPassword) { $ReviewerPassword = Read-Host 'Demo reviewer password' -AsSecureString }

New-Item -ItemType Directory -Force -Path $stateRoot | Out-Null
if (-not (Test-Path $python)) {
    py -m venv (Join-Path $repoRoot 'venv')
}

& $python -m pip install -r (Join-Path $repoRoot 'requirements-demo.txt')
if ($LASTEXITCODE -ne 0) { throw 'Python dependency installation failed.' }

Push-Location $frontend
try {
    & npm.cmd ls --depth=0
    if ($LASTEXITCODE -ne 0) {
        & npm.cmd install
        if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed.' }
    }
    $env:VITE_API_BASE_URL = '/api'
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend production build failed.' }
} finally {
    Remove-Item Env:VITE_API_BASE_URL -ErrorAction SilentlyContinue
    Pop-Location
}

$secret = (& $python -c "import secrets; print(secrets.token_urlsafe(48))").Trim()
if (-not $secret) { throw 'Could not generate the demo secret.' }
@{
    database = $database
    baseline = $baseline
    secret = $secret
    url = 'http://127.0.0.1:8080'
    port = 8080
} | ConvertTo-Json | Set-Content -LiteralPath $runtimeFile -Encoding UTF8

$developerHash = if (Test-Path $developerDatabase) { (Get-FileHash $developerDatabase -Algorithm SHA256).Hash } else { $null }
Remove-Item -LiteralPath $database, $baseline -Force -ErrorAction SilentlyContinue

$env:DJANGO_SETTINGS_MODULE = 'ForgeFlow.demo_settings'
$env:FORGEFLOW_DEMO_DB = $database
$env:FORGEFLOW_DEMO_SECRET_KEY = $secret
$previousForgeFlowSecret = $env:FORGEFLOW_SECRET_KEY
$env:FORGEFLOW_SECRET_KEY = $secret
$env:FORGEFLOW_DEMO_OWNER_PASSWORD = Convert-SecureStringToPlainText $OwnerPassword
$env:FORGEFLOW_DEMO_REVIEWER_PASSWORD = Convert-SecureStringToPlainText $ReviewerPassword
try {
    Push-Location $repoRoot
    try {
        & $python manage.py migrate --noinput
        if ($LASTEXITCODE -ne 0) { throw 'Demo database migration failed.' }
        & $python manage.py seed_live_demo
        if ($LASTEXITCODE -ne 0) { throw 'Demo data seed failed.' }
        & $python manage.py check --deploy
        if ($LASTEXITCODE -ne 0) { throw 'Django deployment check failed.' }
    } finally { Pop-Location }
} finally {
    Remove-Item Env:FORGEFLOW_DEMO_OWNER_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:FORGEFLOW_DEMO_REVIEWER_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:DJANGO_SETTINGS_MODULE -ErrorAction SilentlyContinue
    Remove-Item Env:FORGEFLOW_DEMO_DB -ErrorAction SilentlyContinue
    Remove-Item Env:FORGEFLOW_DEMO_SECRET_KEY -ErrorAction SilentlyContinue
    if ($null -eq $previousForgeFlowSecret) {
        Remove-Item Env:FORGEFLOW_SECRET_KEY -ErrorAction SilentlyContinue
    } else {
        $env:FORGEFLOW_SECRET_KEY = $previousForgeFlowSecret
    }
}

Copy-Item -LiteralPath $database -Destination $baseline -Force
if ($developerHash -and (Get-FileHash $developerDatabase -Algorithm SHA256).Hash -ne $developerHash) {
    throw 'Safety check failed: the developer database changed during demo preparation.'
}

Write-Host "Demo prepared at $database"
Write-Host 'Run scripts\demo\start-demo.ps1 to start the loopback server.'
