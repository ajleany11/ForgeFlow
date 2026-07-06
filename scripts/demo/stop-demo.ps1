[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stateRoot = Join-Path $repoRoot 'var\demo'
$pidFile = Join-Path $stateRoot 'waitress.pid'
if (-not (Test-Path $pidFile)) { Write-Host 'No recorded demo process is running.'; return }

$recordedPid = [int](Get-Content -LiteralPath $pidFile -Raw)
$process = Get-Process -Id $recordedPid -ErrorAction SilentlyContinue
if (-not $process) { Remove-Item -LiteralPath $pidFile -Force; Write-Host 'Removed a stale demo PID file.'; return }

$expectedPython = (Join-Path $repoRoot 'venv\Scripts\python.exe').ToLowerInvariant()
$actualPath = if ($process.Path) { $process.Path.ToLowerInvariant() } else { '' }
$recordedAt = (Get-Item -LiteralPath $pidFile).LastWriteTime
$recordAgeSeconds = [Math]::Abs(($recordedAt - $process.StartTime).TotalSeconds)
if ($actualPath -ne $expectedPython -or $recordAgeSeconds -gt 120) {
    throw "PID $recordedPid is not the expected ForgeFlow Waitress process; it was not stopped."
}

Stop-Process -Id $recordedPid
Wait-Process -Id $recordedPid -Timeout 10 -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $pidFile -Force
Write-Host "Stopped ForgeFlow demo process $recordedPid."
