param(
    [Parameter(Mandatory = $true)]
    [string]$QmkRoot
)

$toolRoot = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent $toolRoot
$publicPatchRoot = Join-Path $workspaceRoot "firmware-patch\keyboards\nuphy\kick75\ansi"
$legacyPatchRoot = Join-Path $workspaceRoot "qmk_firmware-20260111\keyboards\nuphy\kick75\ansi"
$sourceKeyboardRoot = if (Test-Path $publicPatchRoot) { $publicPatchRoot } else { $legacyPatchRoot }
$targetKeyboardRoot = Join-Path $QmkRoot "keyboards\nuphy\kick75\ansi"

if (-not (Test-Path $sourceKeyboardRoot)) {
    throw "Patched Kick75 source was not found at $sourceKeyboardRoot"
}

if (-not (Test-Path $QmkRoot)) {
    throw "Target QMK root was not found: $QmkRoot"
}

if (-not (Test-Path (Join-Path $QmkRoot ".git"))) {
    Write-Warning "Target path does not look like a git clone: $QmkRoot"
}

if (-not (Test-Path $targetKeyboardRoot)) {
    Write-Host "Creating Kick75 keyboard path in target QMK root: $targetKeyboardRoot"
    New-Item -ItemType Directory -Force $targetKeyboardRoot | Out-Null
}

Write-Host "Syncing patched Kick75 files to $targetKeyboardRoot"
robocopy $sourceKeyboardRoot $targetKeyboardRoot /E /NFL /NDL /NJH /NJS /NP | Out-Null

if ($LASTEXITCODE -gt 7) {
    throw "robocopy failed with exit code $LASTEXITCODE"
}

Write-Host "Done."
