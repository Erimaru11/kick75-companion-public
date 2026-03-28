$QmkRoot = $args[0]
$toolRoot = Split-Path -Parent $PSScriptRoot
$serverPath = Join-Path $toolRoot "server.js"
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodePath = (Get-Command node -ErrorAction SilentlyContinue).Source
} else {
    $fallbackNode = "C:\Program Files\nodejs\node.exe"
    if (-not (Test-Path $fallbackNode)) {
        throw "Node.js was not found in PATH and was not found at $fallbackNode."
    }
    $nodePath = $fallbackNode
}

Set-Location $toolRoot
if ($QmkRoot) {
    $env:KICK75_QMK_ROOT = $QmkRoot
}

$existing = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 41775 -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Kick75 app is already running at http://127.0.0.1:41775"
    return
}

$commandParts = @()
$escapedToolRoot = $toolRoot.Replace("'", "''")
$escapedServerPath = $serverPath.Replace("'", "''")
if ($QmkRoot) {
    $escapedRoot = $QmkRoot.Replace("'", "''")
    $commandParts += "`$env:KICK75_QMK_ROOT = '$escapedRoot'"
}
$escapedNodePath = $nodePath.Replace("'", "''")
$commandParts += "Set-Location '$escapedToolRoot'"
$commandParts += "& '$escapedNodePath' '$escapedServerPath'"
$command = $commandParts -join "; "

Start-Process -FilePath "powershell.exe" `
    -ArgumentList @("-NoExit", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $command) `
    -WorkingDirectory $toolRoot

Write-Host "Kick75 app started at http://127.0.0.1:41775"
