[CmdletBinding()]
param([switch]$Start, [switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stateRoot = (Join-Path $repoRoot 'var\demo')
$runtimeFile = Join-Path $stateRoot 'runtime.json'

& (Join-Path $PSScriptRoot 'stop-demo.ps1')
if (-not (Test-Path $runtimeFile)) { throw 'Demo is not prepared. Run prepare-demo.ps1 first.' }
$runtime = Get-Content -LiteralPath $runtimeFile -Raw | ConvertFrom-Json
$statePrefix = [IO.Path]::GetFullPath($stateRoot).TrimEnd('\') + '\'
$databasePath = [IO.Path]::GetFullPath([string]$runtime.database)
$baselinePath = [IO.Path]::GetFullPath([string]$runtime.baseline)
if (-not $databasePath.StartsWith($statePrefix, [StringComparison]::OrdinalIgnoreCase) -or
    -not $baselinePath.StartsWith($statePrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Refusing to reset paths outside var\demo.'
}
if (-not (Test-Path $baselinePath)) { throw 'Demo baseline is missing. Run prepare-demo.ps1 again.' }

Copy-Item -LiteralPath $baselinePath -Destination $databasePath -Force
Write-Host 'Demo database restored from baseline.'
if ($Start) { & (Join-Path $PSScriptRoot 'start-demo.ps1') -NoBrowser:$NoBrowser }
