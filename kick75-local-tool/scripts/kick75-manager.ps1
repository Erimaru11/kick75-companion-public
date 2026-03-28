param(
    [ValidateSet("menu", "show-root", "set-root", "sync", "build", "sync-build", "app")]
    [string]$Action = "menu",
    [string]$QmkRoot = "",
    [string]$Keymap = "default"
)

$toolRoot = Split-Path -Parent $PSScriptRoot
$settingsPath = Join-Path $toolRoot "settings.json"
$syncScript = Join-Path $PSScriptRoot "sync-to-qmk-root.ps1"
$buildScript = Join-Path $PSScriptRoot "build-firmware.ps1"
$appScript = Join-Path $PSScriptRoot "start-app.ps1"

function Get-Settings {
    if (-not (Test-Path $settingsPath)) {
        return @{ }
    }

    try {
        $raw = Get-Content $settingsPath -Raw
        if ([string]::IsNullOrWhiteSpace($raw)) {
            return @{ }
        }

        $parsed = $raw | ConvertFrom-Json
        $settings = @{ }
        if ($parsed -and $parsed.PSObject.Properties.Name -contains "qmkRoot") {
            $settings.qmkRoot = [string]$parsed.qmkRoot
        }
        return $settings
    } catch {
        return @{ }
    }
}

function Save-Settings([hashtable]$Settings) {
    $Settings | ConvertTo-Json | Set-Content $settingsPath -Encoding UTF8
}

function Resolve-QmkRoot([string]$Candidate) {
    if ($Candidate) {
        return (Resolve-Path $Candidate).Path
    }

    $settings = Get-Settings
    if ($settings.ContainsKey("qmkRoot") -and $settings.qmkRoot) {
        return $settings.qmkRoot
    }

    return ""
}

function Save-QmkRoot([string]$Root) {
    $resolved = (Resolve-Path $Root).Path
    $settings = Get-Settings
    $settings.qmkRoot = $resolved
    Save-Settings $settings
    return $resolved
}

function Prompt-For-QmkRoot {
    $current = Resolve-QmkRoot $QmkRoot
    if ($current) {
        Write-Host "Current QMK root: $current"
    }

    $entered = Read-Host "Enter the real QMK repo path"
    if (-not $entered) {
        throw "No QMK path was provided."
    }

    return (Save-QmkRoot $entered)
}

function Require-QmkRoot {
    $root = Resolve-QmkRoot $QmkRoot
    if (-not $root) {
        $root = Prompt-For-QmkRoot
    }

    if (-not (Test-Path $root)) {
        throw "QMK root does not exist: $root"
    }

    return $root
}

function Invoke-Sync([string]$Root) {
    & $syncScript -QmkRoot $Root
}

function Invoke-Build([string]$Root) {
    & $buildScript -QmkRoot $Root -Keymap $Keymap
}

function Invoke-App([string]$Root) {
    & $appScript $Root
}

function Show-Menu {
    while ($true) {
        $currentRoot = Resolve-QmkRoot $QmkRoot
        $displayRoot = if ([string]::IsNullOrWhiteSpace($currentRoot)) { "<not set>" } else { $currentRoot }
        Write-Host ""
        Write-Host "Kick75 Manager"
        Write-Host "--------------"
        Write-Host "QMK root: $displayRoot"
        Write-Host "1. Set QMK root"
        Write-Host "2. Sync patched Kick75 files"
        Write-Host "3. Build firmware"
        Write-Host "4. Sync + Build"
        Write-Host "5. Start local app"
        Write-Host "6. Show saved QMK root"
        Write-Host "0. Exit"
        $choice = Read-Host "Choose an action"

        switch ($choice) {
            "1" {
                try {
                    $savedRoot = Prompt-For-QmkRoot
                    Write-Host "Saved QMK root: $savedRoot"
                } catch {
                    Write-Host $_.Exception.Message -ForegroundColor Red
                }
            }
            "2" {
                try {
                    Invoke-Sync (Require-QmkRoot)
                } catch {
                    Write-Host $_.Exception.Message -ForegroundColor Red
                }
            }
            "3" {
                try {
                    Invoke-Build (Require-QmkRoot)
                } catch {
                    Write-Host $_.Exception.Message -ForegroundColor Red
                }
            }
            "4" {
                try {
                    $root = Require-QmkRoot
                    Invoke-Sync $root
                    Invoke-Build $root
                } catch {
                    Write-Host $_.Exception.Message -ForegroundColor Red
                }
            }
            "5" {
                try {
                    Invoke-App (Require-QmkRoot)
                } catch {
                    Write-Host $_.Exception.Message -ForegroundColor Red
                }
            }
            "6" {
                $saved = Resolve-QmkRoot $QmkRoot
                if ($saved) {
                    Write-Host "Saved QMK root: $saved"
                } else {
                    Write-Host "QMK root is not set yet."
                }
            }
            "0" { return }
            default {
                Write-Host "Unknown action." -ForegroundColor Yellow
            }
        }
    }
}

switch ($Action) {
    "menu" { Show-Menu }
    "show-root" {
        $root = Resolve-QmkRoot $QmkRoot
        if ($root) {
            Write-Host $root
        } else {
            Write-Host "QMK root is not set."
        }
    }
    "set-root" {
        $rootToSave = if ($QmkRoot) { $QmkRoot } else { Read-Host "Enter the real QMK repo path" }
        if (-not $rootToSave) {
            throw "No QMK path was provided."
        }
        Write-Host "Saved QMK root: $(Save-QmkRoot $rootToSave)"
    }
    "sync" { Invoke-Sync (Require-QmkRoot) }
    "build" { Invoke-Build (Require-QmkRoot) }
    "sync-build" {
        $root = Require-QmkRoot
        Invoke-Sync $root
        Invoke-Build $root
    }
    "app" { Invoke-App (Require-QmkRoot) }
}
