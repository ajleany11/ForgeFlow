[CmdletBinding()]
param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stateRoot = Join-Path $repoRoot 'var\demo'
$runtimeFile = Join-Path $stateRoot 'runtime.json'
$pidFile = Join-Path $stateRoot 'waitress.pid'
$python = Join-Path $repoRoot 'venv\Scripts\python.exe'
$dist = Join-Path $repoRoot 'ForgeFlowFrontEnd\dist'

if (-not (Test-Path $runtimeFile)) { throw 'Demo is not prepared. Run prepare-demo.ps1 first.' }
$runtime = Get-Content -LiteralPath $runtimeFile -Raw | ConvertFrom-Json
foreach ($required in @($python, $runtime.database, $dist)) {
    if (-not (Test-Path $required)) { throw "Required demo file is missing: $required" }
}

if (Test-Path $pidFile) {
    $existingPid = [int](Get-Content -LiteralPath $pidFile -Raw)
    if (Get-Process -Id $existingPid -ErrorAction SilentlyContinue) {
        throw "A recorded demo process is already running with PID $existingPid."
    }
    Remove-Item -LiteralPath $pidFile -Force
}

$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, [int]$runtime.port)
try { $listener.Start() } catch { throw "Port $($runtime.port) is already in use." } finally { $listener.Stop() }

$env:DJANGO_SETTINGS_MODULE = 'ForgeFlow.demo_settings'
$env:FORGEFLOW_DEMO_DB = $runtime.database
$env:FORGEFLOW_DEMO_SECRET_KEY = $runtime.secret
$previousForgeFlowSecret = $env:FORGEFLOW_SECRET_KEY
$env:FORGEFLOW_SECRET_KEY = $runtime.secret
$env:FORGEFLOW_SERVE_FRONTEND = '1'
try {
    $process = Start-Process -FilePath $python -ArgumentList @(
        '-m', 'waitress', '--listen=127.0.0.1:8080', 'ForgeFlow.wsgi:application'
    ) -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput (Join-Path $stateRoot 'waitress.stdout.log') `
      -RedirectStandardError (Join-Path $stateRoot 'waitress.stderr.log')
} finally {
    Remove-Item Env:DJANGO_SETTINGS_MODULE, Env:FORGEFLOW_DEMO_DB, Env:FORGEFLOW_DEMO_SECRET_KEY, Env:FORGEFLOW_SERVE_FRONTEND -ErrorAction SilentlyContinue
    if ($null -eq $previousForgeFlowSecret) {
        Remove-Item Env:FORGEFLOW_SECRET_KEY -ErrorAction SilentlyContinue
    } else {
        $env:FORGEFLOW_SECRET_KEY = $previousForgeFlowSecret
    }
}
$process.Id | Set-Content -LiteralPath $pidFile -Encoding ASCII

$healthy = $false
for ($attempt = 0; $attempt -lt 40; $attempt++) {
    if ($process.HasExited) { break }
    try {
        $response = Invoke-WebRequest -Uri "$($runtime.url)/api/auth/test/" -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) { $healthy = $true; break }
    } catch { Start-Sleep -Milliseconds 500 }
}
if (-not $healthy) {
    if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force }
    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    throw "Demo server did not become healthy. See $stateRoot\waitress.stderr.log"
}

Write-Host "ForgeFlow demo is running at $($runtime.url) (PID $($process.Id))."
if (-not $NoBrowser) { Start-Process $runtime.url }
