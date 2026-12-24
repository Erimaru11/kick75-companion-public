# NuPhy Companion

**[Open NuPhy Companion in your browser](https://erimaru11.github.io/kick75-companion-public/)** · Community web beta

Use desktop Chrome or Edge, connect in wired mode and select **Connect keyboard**.
No install or firmware change is required for compatible QMK/VIA devices.
The browser asks for permission first. A single authorized keyboard reconnects on page load.

Experimental ANSI USB profiles from [NuPhy](https://github.com/nuphy-src/qmk_firmware/tree/nuphy-keyboards/keyboards/nuphy):
Kick75, Air60 V2, Air75 V2, Air96 V2, Halo75 V2, Halo96 V2 and Gem80.
Tested with simulated reports. Hardware revisions may differ. No Bluetooth,
wireless receivers or NuPhyIO support.

The web app probes VIA version, layers, uptime and RGB Matrix controls. Standard
VIA exposes no reliable effect list, so use VIA to select other effects.
Kick75 D1 adds battery readings, sleep control, diagnostic counters, charge
history, CSV export and full RGB profiles with optional device save.
D2 adds battery changes and sampling rates for awake and sleep-flag intervals.
D3 retains D2 diagnostics and adds Side lights for Kick75 ANSI. Preview changes
the running effect. Save to keyboard persists it. Revert to saved reapplies
the saved values. Press Read after using Fn + M shortcuts. Status indicators
can temporarily override the selected effect.

On VIA 9–13, select a layer and an ANSI key to read its assignment. Save key
writes immediately and checks the result. Undo covers the last edit until refresh.
Backups export all displayed positions on every layer as Companion JSON.
Restore checks the model, matrix, protocol and layer count, downloads the current
map and verifies each change. Keep USB connected. An interruption may leave
a partial restore. Custom and layer-switch assignments are protected.
Lighting, sleep settings, macros and encoder rotation are outside the keymap file.
Tester shows browser events at US positions. Remaps, Fn and OS shortcuts can
affect what the browser sees. Press Escape to stop.
Profiles and reports stay in this browser, separate from localhost.
No settings are written on connect.
For maintainers, run `node build-pages.js` to build the static site in `.build/pages`.

## Local Kick75 edition

The following tools and firmware are for Kick75 only. Never flash this image on another model.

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
