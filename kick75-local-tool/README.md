# Kick75 Local Tool

Local companion app for the NuPhy Kick75 QMK fork.

## Features

- edits safe firmware defaults in `kick75_local_config.h`
- saves local profiles
- reads live battery and wireless status over USB
- toggles sleep on the live device over USB
- previews live RGB over USB without reflashing
- saves live RGB to keyboard EEPROM over USB

## Requirements

- Node.js
- Chrome or Edge for WebHID
- USB connection for live device features
- patched Kick75 firmware from this repository flashed at least once

## Start The App

From this folder:

```powershell
npm start
```

or on Windows:

```powershell
.\start-app.cmd
```

The app listens on:

- `http://127.0.0.1:41775`

## Build Helpers

Windows helper entry points:

- `kick75-manager.cmd`
- `sync.cmd`
- `build.cmd`
- `start-app.cmd`

These are convenience wrappers for a local Windows setup with QMK MSYS.

## Live Device Notes

The app uses WebHID and VIA custom values over USB.

That means:

- live battery/status works only when the keyboard is connected over USB
- live RGB preview/save works only when the keyboard is connected over USB
- Bluetooth battery is not queried directly by the app
- VIA and the companion app can both talk to the keyboard, but it is better not to edit live RGB in both at the same time
