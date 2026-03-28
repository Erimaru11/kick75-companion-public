# NuPhy Kick75 Companion

<p align="center">
  <img src="./assets/kick_site.png" alt="Kick75 Companion" width="1000">
</p>

Local companion app and firmware patch set for the NuPhy Kick75.

This repository contains:

- a patched `Kick75` keyboard folder that builds on a modern QMK checkout
- safer wireless sleep defaults for Bluetooth stability
- a local browser-based companion app for:
  - firmware safety settings
  - local profile save/load
  - live battery and wireless status over USB
  - live RGB preview and save over USB
  - sleep toggle over USB

## What Works

- modern QMK build compatibility for `nuphy/kick75/ansi`
- safer disconnect sleep behavior
- VIA still works for keymap edits
- live battery/status in the companion app over USB via WebHID
- live RGB preview/save in the companion app over USB via WebHID

## Current Limits

- the companion app does not read battery directly over Bluetooth
- build helper scripts are Windows-first
- macOS users can still build and flash with the standard QMK CLI, but the helper scripts are not written for macOS
- the app needs a firmware build from this repo to enable live status and live RGB

## Repo Layout

`firmware-patch/`
    public source of truth for the Kick75 firmware patch
    sync this into keyboards/nuphy/kick75/ansi/ inside a real QMK repo

`kick75-local-tool/`
    local companion app, launcher scripts, and build/sync helpers

`KICK75_WORKFLOW.md`
    build, flash, and daily workflow notes


## Quick Start

### 1. Prepare a real QMK clone

Use a normal git-based QMK checkout for building and flashing. Do not build from an extracted archive with missing submodules.

On Windows with QMK MSYS:

```sh
qmk setup
```

### 2. Sync the patched Kick75 files

Run the manager:

- `kick75-local-tool/kick75-manager.cmd`

Then:

1. set your real QMK repo path
2. sync patched files
3. build firmware

### 3. Flash once for live features

Live status and live RGB require the patched firmware. After that first flash, RGB changes from the app no longer require rebuild/flash.

### 4. Run the local app

From `kick75-local-tool/`:

```powershell
npm start
```

or use:

- `kick75-local-tool/start-app.cmd`

Then open:

- `http://127.0.0.1:41775`

Use Chrome or Edge for WebHID support.

## Public Release Notes

Before publishing or tagging a release:

- test build on a clean real QMK clone
- test flash on hardware
- confirm:
  - VIA works
  - battery status works over USB
  - live RGB preview works over USB
  - sleep toggle works
- do not include any user-specific `qmk_firmware_real` clone
- do not include the local `qmk_firmware-20260111` snapshot unless you intentionally want to publish a full working tree
- do not commit `kick75-local-tool/settings.json`

## License

This project includes and modifies QMK-derived firmware source. Use the GPL-2.0-or-later terms in `LICENSE`.
