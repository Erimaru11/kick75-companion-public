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

**Optional, unofficial firmware for NuPhy Kick75 ANSI QMK only.** The web editor works without D3. Do not flash NuPhyIO, ISO, other models or an unverified hardware revision.

D3 adds separate side lighting with wave, spectrum, static, breathing and off modes. Adjust speed, brightness and colour where supported. Preview before saving or revert to the saved settings. Status indicators may temporarily override the effect.

D3 retains D2’s awake and sleep-flag battery readings and radio diagnostics. Bluetooth wake failures and battery drain are still under investigation. D3 does not change the sleep polling interval. We welcome reports about overnight drain, wake failures and whether lighting survives a power cycle.

### Installing D3

1. Verify the Kick75 ANSI QMK hardware, USB ID 19F5:32D5 and STM32F072 with STM32 DFU. If unsure, stop. Obtain the correct original firmware and recovery instructions first. Flashing can reset settings or leave the keyboard unusable until recovery.
2. Export your keymap and diagnostics. Close other keyboard tools. Download **kick75-ansi-diag-d3.bin** from Assets and verify its SHA-256 against **SHA256SUMS.txt**.
3. Use a USB data cable in wired mode. Open the BIN in [QMK Toolbox](https://github.com/qmk/qmk_toolbox/releases). Enter DFU using the method for your board. Only press Flash when Toolbox detects STM32 DFU. Keep the keyboard connected until Flash complete.
4. Reconnect in wired mode. Open Companion and check for Firmware D3 and Side lights. If you need to roll back, use the same DFU procedure with the original firmware for your exact revision.

**Build from source** · Extract **kick75-d3-source.tar.gz** into an empty folder. It includes QMK 8c04f471f6ddb0aefb06230c090d297ef00cfdda, the required submodules and the Kick75 patch. In a QMK build environment run `make nuphy/kick75/ansi:default` there. The release build used Arm GCC 15.2.0. GitHub’s automatic source archives contain the Companion repository and patch only.
