# Kick75 Workflow

## What Is Patched

- `RF_DISCONNECT` no longer sends the keyboard to sleep after about 5 seconds
- the timeout comes from `keyboards/nuphy/kick75/ansi/kick75_local_config.h`
- modern QMK compatibility fixes are included for the Kick75 keyboard folder
- live battery/status over USB is exposed through VIA custom values
- live RGB preview/save over USB is exposed through VIA custom values

## Files You Will Touch Most Often

- `firmware-patch/keyboards/nuphy/kick75/ansi/`
- `kick75-local-tool/`

## Daily Workflow

### For firmware defaults

Use this when you want to change:

- disconnect sleep timeout
- idle sleep timeout
- link timeout
- startup RGB defaults

Steps:

1. change values in the local app
2. click `Apply to Firmware`
3. sync the patched `firmware-patch/keyboards/nuphy/kick75/ansi/` folder into your real QMK repo
4. build
5. flash

### For live RGB over USB

Use this when you want immediate RGB changes without reflashing every time.

Steps:

1. flash the patched firmware once
2. connect the keyboard over USB
3. open the app in Chrome or Edge
4. click `Connect Keyboard`
5. use:
   - `Read from Keyboard`
   - `Preview Live RGB`
   - `Save to Keyboard`

`Preview Live RGB` updates the current session immediately.

`Save to Keyboard` writes the same RGB state into keyboard EEPROM.

## Windows

### Manager

Double-click:

- `kick75-local-tool/kick75-manager.cmd`

It gives you a menu for:

- set QMK root
- sync patched files
- build firmware
- sync + build
- start the local app

### App

You can also run:

```powershell
cd .\kick75-local-tool
npm start
```

or:

```powershell
.\kick75-local-tool\start-app.cmd
```

The app starts on:

- `http://127.0.0.1:41775`

## Build The Firmware

### Windows

Before the first build:

1. open `QMK MSYS`
2. run `qmk setup`
3. let it finish installing `python3`, `qmk`, and the toolchain

Then either use the manager or run directly:

```powershell
.\kick75-local-tool\sync.cmd -QmkRoot "C:\path\to\your\qmk_firmware"
.\kick75-local-tool\build.cmd -QmkRoot "C:\path\to\your\qmk_firmware"
```

### macOS

Use a normal QMK install and build from your real QMK clone:

```bash
qmk compile -kb nuphy/kick75/ansi -km default
```

## Flash The Firmware

The board declares `stm32-dfu` in `keyboard.json`.

### Windows

1. put the keyboard into DFU mode
2. run:

```sh
qmk flash -kb nuphy/kick75/ansi -km default
```

or use QMK Toolbox with the built `.bin`

### macOS

```bash
qmk flash -kb nuphy/kick75/ansi -km default
```

## Notes

- live battery/status and live RGB work only over USB
- Bluetooth battery is not queried directly by the app
- VIA remains the better tool for keymaps
- avoid changing live RGB in VIA and in the companion app at the same time
