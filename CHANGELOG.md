# NuPhy Companion changes

## v0.1.0-beta

[Open NuPhy Companion](https://erimaru11.github.io/kick75-companion-public/) in desktop Chrome or Edge. Use wired USB and compatible QMK/VIA firmware. Start with **Quick guide** and download a keymap backup before editing.

### First public web beta

- Preview seven ANSI layouts and detect a connected keyboard over WebHID.
- Read assignments by layer, save basic keys with readback and undo the last change.
- Test browser key events and export or restore Companion keymaps.
- Adjust supported RGB settings and keep browser-local profiles.
- Download technical details for an optional [bug report](https://github.com/Erimaru11/kick75-companion-public/issues/new/choose).

### Fixes included

- Kick75 diagnostic builds now open the layer selected by the Mac or Windows switch. Inherited actions are shaded on Fn layers.
- Key reads match the requested layer, row and column and retry once on timeout.
- On external power, Kick75 diagnostics distinguish the last wireless reading from the charging indicator.

### Known limits and next checks

- Kick75 has hardware coverage. The six other ANSI profiles are experimental. Please report layout mismatches before editing.
- Full keymap restore has only been simulated. Interrupting a restore can leave partial changes. Firmware-specific keys are protected.
- The browser can miss Fn and system shortcuts. Standard lighting support depends on firmware.

### Kick75 D3 · testing only

No firmware is included in this release. D3 adds side-light controls and retains D2 measurements. We’re investigating intermittent Bluetooth wake failures and battery drain. We’ll compare awake and sleep-flag readings, check radio polling and verify whether saved lighting survives power cycles. No sleep or battery fix is claimed. Confirmed changes will be listed in future release notes.
