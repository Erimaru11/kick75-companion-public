param(
    [string]$Keymap = "default",
    [string]$QmkRoot = ""
)

$toolRoot = Split-Path -Parent $PSScriptRoot
$defaultFirmwareRoot = Join-Path (Split-Path -Parent $toolRoot) "qmk_firmware-20260111"
$firmwareRoot = if ($QmkRoot) { $QmkRoot } else { $env:KICK75_QMK_ROOT }
if (-not $firmwareRoot) {
    $firmwareRoot = $defaultFirmwareRoot
}
$defaultQmkCliPath = "C:\QMK_MSYS\mingw64\bin\qmk.exe"
$defaultPythonPath = "C:\QMK_MSYS\mingw64\bin\python3.exe"
$qmkCliPath = if ($env:KICK75_QMK_CLI) { $env:KICK75_QMK_CLI } else { $defaultQmkCliPath }
$pythonPath = if ($env:KICK75_QMK_PYTHON) { $env:KICK75_QMK_PYTHON } else { $defaultPythonPath }

if (-not (Test-Path $firmwareRoot)) {
    throw "QMK firmware root was not found next to the app: $firmwareRoot"
}

if (-not (Test-Path $qmkCliPath)) {
    throw "QMK CLI was not found at $qmkCliPath. Set KICK75_QMK_CLI if your QMK MSYS install lives elsewhere."
}

if (-not (Test-Path $pythonPath)) {
    throw "Python 3 was not found at $pythonPath. Set KICK75_QMK_PYTHON if your QMK MSYS install lives elsewhere."
}

$oldPath = $env:PATH
$oldQmkHome = $env:QMK_HOME
$oldMsystem = $env:MSYSTEM
$oldMsys2PathType = $env:MSYS2_PATH_TYPE
$env:PATH = "C:\QMK_MSYS\mingw64\bin;C:\QMK_MSYS\usr\bin;$oldPath"
$env:QMK_HOME = $firmwareRoot
$env:MSYSTEM = "MINGW64"
$env:MSYS2_PATH_TYPE = "inherit"

try {
    Write-Host "Running: qmk compile -kb nuphy/kick75/ansi -km $Keymap"
    Push-Location $firmwareRoot
    & $qmkCliPath compile -kb nuphy/kick75/ansi -km $Keymap
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
} finally {
    Pop-Location
    $env:PATH = $oldPath
    $env:QMK_HOME = $oldQmkHome
    $env:MSYSTEM = $oldMsystem
    $env:MSYS2_PATH_TYPE = $oldMsys2PathType
}
