const shell = document.querySelector("#shell");
const toastTray = document.querySelector("#toastTray");

const fields = {
  KICK75_DISCONNECT_SLEEP_SECONDS: document.querySelector("#disconnectSleep"),
  KICK75_IDLE_SLEEP_MINUTES: document.querySelector("#idleSleep"),
  KICK75_LINK_TIMEOUT_SECONDS: document.querySelector("#linkTimeout"),
  KICK75_DEFAULT_RGB_MATRIX_MODE: document.querySelector("#rgbMode"),
  KICK75_DEFAULT_RGB_SPEED: document.querySelector("#rgbSpeed"),
  KICK75_DEFAULT_RGB_HUE: document.querySelector("#rgbHue"),
  KICK75_DEFAULT_RGB_SAT: document.querySelector("#rgbSat"),
  KICK75_DEFAULT_RGB_BRIGHTNESS: document.querySelector("#rgbBrightness")
};

const outputs = {
  speed: document.querySelector("#rgbSpeedValue"),
  hue: document.querySelector("#rgbHueValue"),
  sat: document.querySelector("#rgbSatValue"),
  brightness: document.querySelector("#rgbBrightnessValue")
};

const summary = document.querySelector("#summary");
const statusText = document.querySelector("#statusText");
const firmwareRoot = document.querySelector("#firmwareRoot");
const configPath = document.querySelector("#configPath");
const disconnectSummary = document.querySelector("#disconnectSummary");
const idleSummary = document.querySelector("#idleSummary");
const linkSummary = document.querySelector("#linkSummary");
const rgbSummary = document.querySelector("#rgbSummary");
const rgbSwatch = document.querySelector("#rgbSwatch");

const connectionLead = document.querySelector("#connectionLead");
const connectionHint = document.querySelector("#connectionHint");
const batteryPercent = document.querySelector("#batteryPercent");
const batteryRing = document.querySelector(".battery-ring");
const batterySummary = document.querySelector("#batterySummary");
const batteryHint = document.querySelector("#batteryHint");
const chargeBadge = document.querySelector("#chargeBadge");
const deviceBadge = document.querySelector("#deviceBadge");
const wirelessEmpty = document.querySelector("#wirelessEmpty");
const wirelessMetrics = document.querySelector("#wirelessMetrics");
const linkModeValue = document.querySelector("#linkModeValue");
const rfStateValue = document.querySelector("#rfStateValue");
const btSlotValue = document.querySelector("#btSlotValue");
const sleepStateValue = document.querySelector("#sleepStateValue");

const connectButton = document.querySelector("#connectButton");
const disconnectButton = document.querySelector("#disconnectButton");
const refreshDeviceButton = document.querySelector("#refreshDeviceButton");
const toggleSleepButton = document.querySelector("#toggleSleepButton");
const reloadButton = document.querySelector("#reloadButton");
const saveProfileButton = document.querySelector("#saveProfileButton");
const applyButton = document.querySelector("#applyButton");
const viaLink = document.querySelector("#viaLink");

const liveRgbBadge = document.querySelector("#liveRgbBadge");
const liveRgbSummary = document.querySelector("#liveRgbSummary");
const liveRgbMode = document.querySelector("#liveRgbMode");
const liveRgbColor = document.querySelector("#liveRgbColor");
const readLiveRgbButton = document.querySelector("#readLiveRgbButton");
const previewLiveRgbButton = document.querySelector("#previewLiveRgbButton");
const saveLiveRgbButton = document.querySelector("#saveLiveRgbButton");

const VIA_COMMAND = {
  CUSTOM_SET: 0x07,
  CUSTOM_GET: 0x08,
  CUSTOM_CHANNEL: 0x00,
  STATUS_BUNDLE: 0x10,
  SLEEP_ENABLED: 0x11,
  RGB_RUNTIME_STATE: 0x12,
  RGB_RUNTIME_PREVIEW: 0x13,
  RGB_RUNTIME_SAVE: 0x14
};

const DEVICE_FILTERS = [{ vendorId: 0x19f5, productId: 0x32d5 }];
const LINK_MODE_LABELS = { 0: "2.4G", 1: "BT1", 2: "BT2", 3: "BT3", 4: "USB" };
const RF_STATE_LABELS = { 0: "Idle", 1: "Pairing", 2: "Linking", 3: "Connected", 4: "Disconnected", 5: "Sleep", 6: "Sniff" };
const POLL_INTERVAL_MS = 2000;
const MAX_POLL_FAILURES = 3;

let hidDevice = null;
let pendingReportResolver = null;
let pollInterval = null;
let latestDeviceStatus = null;
let latestModeOptions = [];
let latestLiveRgbState = null;
let viaRequestChain = Promise.resolve();
let reconnectPromise = null;
let reconnectScheduled = null;
let pollFailures = 0;
let manualDisconnect = false;
let firmwareHandshakeReady = false;

function setStatusText(message) {
  statusText.textContent = message;
}

function showToast(type, title, message = "", options = {}) {
  const { sticky = type === "error", duration = 4000 } = options;
  const toast = document.createElement("article");
  const heading = document.createElement("strong");
  const copy = document.createElement("p");

  toast.className = `toast ${type}`;
  heading.textContent = title;
  copy.textContent = message || title;

  toast.appendChild(heading);
  toast.appendChild(copy);
  toastTray.appendChild(toast);

  const removeToast = () => {
    if (toast.parentNode) {
      toast.parentNode.removeChild(toast);
    }
  };

  if (!sticky) {
    window.setTimeout(removeToast, duration);
  } else {
    toast.addEventListener("click", removeToast);
  }
}

function setShellState(state) {
  shell.classList.toggle("is-connected", state === "connected");
  shell.classList.toggle("is-detected", state === "detected");
  shell.classList.toggle("is-reconnecting", state === "reconnecting");
}

function setBadge(element, label, tone, options = {}) {
  const { pulse = false } = options;
  element.textContent = label;
  element.className = `badge ${tone}`;
  element.classList.toggle("is-pulsing", pulse);
}

function isKick75Device(device) {
  return device && device.vendorId === DEVICE_FILTERS[0].vendorId && device.productId === DEVICE_FILTERS[0].productId;
}

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(Number(value) || 0)));
}

function hsvToHex(h, s, v) {
  h = clampByte(h) / 255;
  s = clampByte(s) / 255;
  v = clampByte(v) / 255;

  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0;
  let g = 0;
  let b = 0;

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  const toHex = (channel) => Math.round(channel * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function currentModeLabel(value) {
  const found = latestModeOptions.find((option) => option.value === value);
  return found ? found.label : value;
}

function modeLabelFromIndex(index) {
  return latestModeOptions[index]?.label || `Mode ${index}`;
}

function updateRangeOutputs() {
  outputs.speed.textContent = String(Number(fields.KICK75_DEFAULT_RGB_SPEED.value) || 0);
  outputs.hue.textContent = String(Number(fields.KICK75_DEFAULT_RGB_HUE.value) || 0);
  outputs.sat.textContent = String(Number(fields.KICK75_DEFAULT_RGB_SAT.value) || 0);
  outputs.brightness.textContent = String(Number(fields.KICK75_DEFAULT_RGB_BRIGHTNESS.value) || 0);
}

function updateSwatch() {
  const hex = hsvToHex(
    fields.KICK75_DEFAULT_RGB_HUE.value,
    fields.KICK75_DEFAULT_RGB_SAT.value,
    fields.KICK75_DEFAULT_RGB_BRIGHTNESS.value
  );
  rgbSwatch.style.setProperty("--swatch-color", hex);
}

function readForm() {
  return {
    KICK75_DISCONNECT_SLEEP_SECONDS: Number(fields.KICK75_DISCONNECT_SLEEP_SECONDS.value),
    KICK75_IDLE_SLEEP_MINUTES: Number(fields.KICK75_IDLE_SLEEP_MINUTES.value),
    KICK75_LINK_TIMEOUT_SECONDS: Number(fields.KICK75_LINK_TIMEOUT_SECONDS.value),
    KICK75_DEFAULT_RGB_MATRIX_MODE: fields.KICK75_DEFAULT_RGB_MATRIX_MODE.value,
    KICK75_DEFAULT_RGB_SPEED: Number(fields.KICK75_DEFAULT_RGB_SPEED.value),
    KICK75_DEFAULT_RGB_HUE: Number(fields.KICK75_DEFAULT_RGB_HUE.value),
    KICK75_DEFAULT_RGB_SAT: Number(fields.KICK75_DEFAULT_RGB_SAT.value),
    KICK75_DEFAULT_RGB_BRIGHTNESS: Number(fields.KICK75_DEFAULT_RGB_BRIGHTNESS.value)
  };
}

function renderSummary(values) {
  disconnectSummary.textContent = `${values.KICK75_DISCONNECT_SLEEP_SECONDS}s`;
  idleSummary.textContent = `${values.KICK75_IDLE_SLEEP_MINUTES} min`;
  linkSummary.textContent = `${values.KICK75_LINK_TIMEOUT_SECONDS}s`;
  rgbSummary.textContent = currentModeLabel(values.KICK75_DEFAULT_RGB_MATRIX_MODE);
  summary.textContent =
    `Writes sleep defaults and saves the current RGB mode and HSV values as startup settings.`;
  liveRgbColor.textContent = hsvToHex(
    values.KICK75_DEFAULT_RGB_HUE,
    values.KICK75_DEFAULT_RGB_SAT,
    values.KICK75_DEFAULT_RGB_BRIGHTNESS
  );
  updateRangeOutputs();
  updateSwatch();
}

function writeForm(values) {
  Object.entries(values).forEach(([key, value]) => {
    if (fields[key]) {
      fields[key].value = value;
    }
  });
  renderSummary(values);
}

function resetBatteryDisconnected(summaryText = "USB not connected", hintText = "Battery and live RGB work here over USB. Bluetooth battery is not shown in this app.") {
  batteryPercent.textContent = "USB";
  batteryRing.classList.add("is-empty");
  batteryRing.style.setProperty("--battery-percent", "0");
  batterySummary.textContent = summaryText;
  batteryHint.textContent = hintText;
}

function resetWirelessEmpty(message = "Link mode, RF state, BT slot, and sleep status show up here after connection.") {
  wirelessEmpty.classList.remove("hidden");
  wirelessMetrics.classList.add("hidden");
  wirelessEmpty.querySelector("p").textContent = message;
  linkModeValue.textContent = "--";
  rfStateValue.textContent = "--";
  btSlotValue.textContent = "--";
  sleepStateValue.textContent = "--";
}

function resetLiveRgbEmpty(message = "Connect over USB to preview RGB live and save it to the keyboard.") {
  latestLiveRgbState = null;
  liveRgbMode.textContent = "--";
  liveRgbColor.textContent = "--";
  liveRgbSummary.textContent = message;
}

function setDisconnectedUi() {
  setShellState("disconnected");
  latestDeviceStatus = null;
  latestLiveRgbState = null;
  firmwareHandshakeReady = false;
  pollFailures = 0;

  connectionLead.textContent = "USB not connected";
  connectionHint.textContent = "Connect over USB, then allow access once in Chrome or Edge.";
  setBadge(deviceBadge, "Not connected", "muted");
  setBadge(chargeBadge, "USB only", "muted");
  resetBatteryDisconnected();
  resetWirelessEmpty();
  setBadge(liveRgbBadge, "USB required", "muted");
  resetLiveRgbEmpty();

  connectButton.disabled = false;
  disconnectButton.disabled = true;
  refreshDeviceButton.disabled = true;
  toggleSleepButton.disabled = true;
  readLiveRgbButton.disabled = true;
  previewLiveRgbButton.disabled = true;
  saveLiveRgbButton.disabled = true;
  refreshDeviceButtonStates();
}

function setUsbDetectedState(message = "USB found. Waiting for Kick75...") {
  setShellState("detected");
  firmwareHandshakeReady = false;
  latestDeviceStatus = null;

  connectionLead.textContent = "USB found";
  connectionHint.textContent = "USB is ready. Waiting for Kick75 to respond.";
  setBadge(deviceBadge, "USB found", "success");
  setBadge(chargeBadge, "USB found", "accent");
  resetBatteryDisconnected("USB connected", "USB is ready. Waiting for battery and status data.");
  resetWirelessEmpty("USB is connected, but Kick75 has not sent status yet.");
  setBadge(liveRgbBadge, "Waiting", "accent");
  resetLiveRgbEmpty("USB is connected, but live RGB is not ready yet.");

  connectButton.disabled = true;
  disconnectButton.disabled = false;
  refreshDeviceButton.disabled = false;
  toggleSleepButton.disabled = true;
  readLiveRgbButton.disabled = true;
  previewLiveRgbButton.disabled = true;
  saveLiveRgbButton.disabled = true;
  setStatusText(message);
  refreshDeviceButtonStates();
}

function setReconnectingState(label, message) {
  setShellState("reconnecting");
  setBadge(deviceBadge, label, "accent", { pulse: true });
  connectionLead.textContent = label;
  connectionHint.textContent = message;
  setStatusText(message);
}

function refreshDeviceButtonStates() {
  const hasDevice = Boolean(hidDevice);
  const hasLiveStatus = Boolean(latestDeviceStatus);

  connectButton.disabled = hasDevice;
  disconnectButton.disabled = !hasDevice;
  refreshDeviceButton.disabled = !hasDevice;
  toggleSleepButton.disabled = !hasLiveStatus;
  readLiveRgbButton.disabled = !hasLiveStatus;
  previewLiveRgbButton.disabled = !hasLiveStatus;
  saveLiveRgbButton.disabled = !hasLiveStatus;
}

function updateDeviceUi(status) {
  if (!status) {
    setDisconnectedUi();
    return;
  }

  setShellState("connected");
  latestDeviceStatus = status;
  firmwareHandshakeReady = true;
  pollFailures = 0;

  const chargeState = status.chargeState;
  const chargeLabel = chargeState === 0x03 ? "Charging" : (chargeState & 0x01) ? "Charged" : "Battery";
  const chargeTone = chargeState === 0x03 ? "warm" : (chargeState & 0x01) ? "success" : "muted";
  const btSlot = status.linkMode >= 1 && status.linkMode <= 3 ? `Slot ${status.linkMode}` : "Not active";

  connectionLead.textContent = "Keyboard connected";
  connectionHint.textContent = "Battery, wireless status, and live RGB are ready over USB.";
  setBadge(deviceBadge, "USB connected", "success");
  setBadge(chargeBadge, chargeLabel, chargeTone);

  batteryRing.classList.remove("is-empty");
  batteryPercent.textContent = `${status.battery}%`;
  batteryRing.style.setProperty("--battery-percent", String(status.battery));
  batterySummary.textContent = `${chargeLabel} | ${status.battery}%`;
  batteryHint.textContent = `RF ${status.rfChannel} | BLE ${status.bleChannel} | Timeout ${status.linkTimeoutSeconds}s`;

  wirelessEmpty.classList.add("hidden");
  wirelessMetrics.classList.remove("hidden");
  linkModeValue.textContent = LINK_MODE_LABELS[status.linkMode] || `Mode ${status.linkMode}`;
  rfStateValue.textContent = RF_STATE_LABELS[status.rfState] || `State ${status.rfState}`;
  btSlotValue.textContent = btSlot;
  sleepStateValue.textContent = status.sleepEnabled ? "Enabled" : "Disabled";

  connectButton.disabled = true;
  disconnectButton.disabled = false;
  refreshDeviceButton.disabled = false;
  toggleSleepButton.disabled = false;
  toggleSleepButton.textContent = status.sleepEnabled ? "Disable Sleep" : "Enable Sleep";
  readLiveRgbButton.disabled = false;
  previewLiveRgbButton.disabled = false;
  saveLiveRgbButton.disabled = false;
  refreshDeviceButtonStates();
}

function renderLiveRgb(state) {
  if (!state) {
    if (firmwareHandshakeReady) {
      setBadge(liveRgbBadge, "Status only", "accent");
      resetLiveRgbEmpty("Status is ready, but live RGB has not answered yet.");
    } else {
      setBadge(liveRgbBadge, "USB required", "muted");
      resetLiveRgbEmpty();
    }
    return;
  }

  latestLiveRgbState = state;
  setBadge(liveRgbBadge, state.enabled ? "Live" : "RGB off", state.enabled ? "success" : "muted");
  liveRgbMode.textContent = modeLabelFromIndex(state.modeIndex);
  liveRgbColor.textContent = hsvToHex(state.hue, state.sat, state.brightness);
  liveRgbSummary.textContent = state.enabled
    ? `Applies live right away. Speed ${state.speed}, brightness ${state.brightness}.`
    : "RGB is currently disabled on the device.";
}

function parseStatusReport(buffer) {
  return {
    protocolVersion: buffer[3],
    battery: buffer[4],
    chargeState: buffer[5],
    linkMode: buffer[6],
    rfState: buffer[7],
    sleepEnabled: buffer[8] === 1,
    disconnectSleepSeconds: buffer[9],
    idleSleepMinutes: buffer[10],
    linkTimeoutSeconds: buffer[11],
    rfChannel: buffer[12],
    bleChannel: buffer[13],
    sysSwitchState: buffer[14]
  };
}

function parseLiveRgbReport(buffer) {
  return {
    enabled: buffer[3] === 1,
    modeIndex: buffer[4],
    speed: buffer[5],
    hue: buffer[6],
    sat: buffer[7],
    brightness: buffer[8],
    modeCount: buffer[9]
  };
}

function handleInputReport(event) {
  const buffer = new Uint8Array(event.data.buffer);
  if (pendingReportResolver) {
    const resolve = pendingReportResolver;
    pendingReportResolver = null;
    resolve(buffer);
  }
}

function attachInputReportListener(device) {
  if (!device) return;
  device.removeEventListener("inputreport", handleInputReport);
  device.addEventListener("inputreport", handleInputReport);
}

function detachInputReportListener(device) {
  if (!device) return;
  device.removeEventListener("inputreport", handleInputReport);
}

function clearReconnectSchedule() {
  if (reconnectScheduled) {
    window.clearTimeout(reconnectScheduled);
    reconnectScheduled = null;
  }
}

async function ensureDeviceOpen() {
  if (!hidDevice) {
    throw new Error("Keyboard is not connected.");
  }

  if (!hidDevice.opened) {
    await hidDevice.open();
  }

  // A restored HID device can already be open after page reload.
  // Re-attach the listener every time so replies are not lost.
  attachInputReportListener(hidDevice);

  return hidDevice;
}

async function sendViaCustom(commandId, valueId, value = []) {
  const runRequest = async () => {
    await ensureDeviceOpen();

    const payload = new Uint8Array(32);
    payload[0] = commandId;
    payload[1] = VIA_COMMAND.CUSTOM_CHANNEL;
    payload[2] = valueId;

    if (Array.isArray(value) || value instanceof Uint8Array) {
      const bytes = Array.from(value);
      bytes.slice(0, payload.length - 3).forEach((entry, index) => {
        payload[3 + index] = clampByte(entry);
      });
    } else {
      payload[3] = clampByte(value);
    }

    const reportPromise = new Promise((resolve, reject) => {
      pendingReportResolver = resolve;
      window.setTimeout(() => {
        if (pendingReportResolver === resolve) {
          pendingReportResolver = null;
          reject(new Error("Timed out waiting for keyboard response."));
        }
      }, 1500);
    });

    await hidDevice.sendReport(0, payload);
    return reportPromise;
  };

  const queuedRequest = viaRequestChain.then(runRequest, runRequest);
  viaRequestChain = queuedRequest.catch(() => undefined);
  return queuedRequest;
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Request failed.");
  }

  return payload;
}

async function refreshDeviceStatus() {
  if (!hidDevice) throw new Error("Connect the keyboard over USB first.");
  const report = await sendViaCustom(VIA_COMMAND.CUSTOM_GET, VIA_COMMAND.STATUS_BUNDLE);
  const status = parseStatusReport(report);
  updateDeviceUi(status);
  return status;
}

async function refreshLiveRgbState() {
  if (!hidDevice) throw new Error("Connect the keyboard over USB first.");
  const report = await sendViaCustom(VIA_COMMAND.CUSTOM_GET, VIA_COMMAND.RGB_RUNTIME_STATE);
  const state = parseLiveRgbReport(report);
  renderLiveRgb(state);
  return state;
}

async function performHandshake(successMessage, options = {}) {
  const { silent = false, startPollingOnSuccess = false } = options;

  await ensureDeviceOpen();
  setUsbDetectedState(silent ? "USB found. Retrying..." : "USB found. Waiting for Kick75...");

  try {
    await refreshDeviceStatus();
  } catch (error) {
    firmwareHandshakeReady = false;
    setReconnectingState("Waiting for keyboard", "USB is connected, but Kick75 has not answered yet. Retrying...");
    scheduleReconnect();
    return false;
  }

  try {
    await refreshLiveRgbState();
  } catch (error) {
    renderLiveRgb(null);
  }

  clearReconnectSchedule();
  pollFailures = 0;
  if (startPollingOnSuccess) {
    startPolling();
  }
  if (successMessage) {
    setStatusText(successMessage);
  }
  return true;
}

async function connectKeyboard() {
  if (!("hid" in navigator)) {
    throw new Error("USB access is not available in this browser. Use Chrome or Edge.");
  }

  manualDisconnect = false;
  clearReconnectSchedule();

  const devices = await navigator.hid.requestDevice({ filters: DEVICE_FILTERS });
  if (!devices.length) {
    return false;
  }

  if (hidDevice && hidDevice !== devices[0]) {
    detachInputReportListener(hidDevice);
  }

  hidDevice = devices[0];
  await ensureDeviceOpen();
  return performHandshake("Keyboard connected.", { startPollingOnSuccess: true });
}

async function disconnectKeyboard(reason = "Keyboard disconnected.", options = {}) {
  const { preserveState = false, manual = true } = options;
  stopPolling();
  clearReconnectSchedule();
  manualDisconnect = manual;
  firmwareHandshakeReady = false;

  if (hidDevice) {
    try {
      detachInputReportListener(hidDevice);
      if (hidDevice.opened) {
        await hidDevice.close();
      }
    } catch (error) {
      console.error(error);
    }
  }

  hidDevice = null;

  if (!preserveState) {
    setDisconnectedUi();
  }

  setStatusText(reason);
}

function startPolling() {
  stopPolling();
  pollInterval = window.setInterval(async () => {
    try {
      await refreshDeviceStatus();
    } catch (error) {
      pollFailures += 1;

      if (pollFailures < MAX_POLL_FAILURES) {
        setReconnectingState("Reconnecting", `Device check failed (${pollFailures}/${MAX_POLL_FAILURES}). Retrying...`);
        try {
          await attemptReconnect({ silent: true });
          return;
        } catch (reconnectError) {
          console.error(reconnectError);
        }
        return;
      }

      stopPolling();
      if (hidDevice) {
        setReconnectingState("Retrying", "USB is still connected, but Kick75 stopped responding. Retrying...");
      } else {
        setReconnectingState("Waiting for USB", "USB disconnected. Waiting to reconnect...");
      }
      scheduleReconnect();
    }
  }, POLL_INTERVAL_MS);
}

function stopPolling() {
  if (pollInterval) {
    window.clearInterval(pollInterval);
    pollInterval = null;
  }
}

function scheduleReconnect() {
  if (manualDisconnect || reconnectScheduled) {
    return;
  }

  reconnectScheduled = window.setTimeout(() => {
    reconnectScheduled = null;
    attemptReconnect({ silent: true }).catch((error) => {
      console.error(error);
      scheduleReconnect();
    });
  }, 1800);
}

async function attemptReconnect(options = {}) {
  const { silent = false } = options;

  if (!("hid" in navigator)) {
    return null;
  }

  if (reconnectPromise) {
    return reconnectPromise;
  }

  reconnectPromise = (async () => {
    const devices = await navigator.hid.getDevices();
    const matched = devices.find((device) => isKick75Device(device));

    if (!matched) {
      if (!silent) {
        setDisconnectedUi();
      }
      return null;
    }

    if (hidDevice && hidDevice !== matched) {
      detachInputReportListener(hidDevice);
    }

    hidDevice = matched;
    await ensureDeviceOpen();
    const success = await performHandshake(
      silent ? "Kick75 reconnected." : "Keyboard reconnected.",
      { silent, startPollingOnSuccess: true }
    );
    return success ? matched : null;
  })();

  try {
    return await reconnectPromise;
  } finally {
    reconnectPromise = null;
  }
}

function buildLiveRgbPayload() {
  const modeIndex = Math.max(0, fields.KICK75_DEFAULT_RGB_MATRIX_MODE.selectedIndex);
  return [
    1,
    modeIndex,
    Number(fields.KICK75_DEFAULT_RGB_SPEED.value),
    Number(fields.KICK75_DEFAULT_RGB_HUE.value),
    Number(fields.KICK75_DEFAULT_RGB_SAT.value),
    Number(fields.KICK75_DEFAULT_RGB_BRIGHTNESS.value)
  ];
}

function loadLiveRgbIntoEditor(state) {
  if (!state) {
    return;
  }

  const nextMode = latestModeOptions[state.modeIndex];
  if (nextMode) {
    fields.KICK75_DEFAULT_RGB_MATRIX_MODE.value = nextMode.value;
  }
  fields.KICK75_DEFAULT_RGB_SPEED.value = state.speed;
  fields.KICK75_DEFAULT_RGB_HUE.value = state.hue;
  fields.KICK75_DEFAULT_RGB_SAT.value = state.sat;
  fields.KICK75_DEFAULT_RGB_BRIGHTNESS.value = state.brightness;
  renderSummary(readForm());
}

async function previewLiveRgb() {
  const report = await sendViaCustom(
    VIA_COMMAND.CUSTOM_SET,
    VIA_COMMAND.RGB_RUNTIME_PREVIEW,
    buildLiveRgbPayload()
  );
  const state = parseLiveRgbReport(report);
  renderLiveRgb(state);
  return state;
}

async function saveLiveRgb() {
  const report = await sendViaCustom(
    VIA_COMMAND.CUSTOM_SET,
    VIA_COMMAND.RGB_RUNTIME_SAVE,
    buildLiveRgbPayload()
  );
  const state = parseLiveRgbReport(report);
  renderLiveRgb(state);
  return state;
}

async function toggleSleep() {
  if (!latestDeviceStatus) {
    throw new Error("No live keyboard status available.");
  }

  const nextValue = latestDeviceStatus.sleepEnabled ? 0 : 1;
  await sendViaCustom(VIA_COMMAND.CUSTOM_SET, VIA_COMMAND.SLEEP_ENABLED, nextValue);
  await refreshDeviceStatus();
  return nextValue === 1;
}

async function loadState() {
  setStatusText("Loading config...");
  const state = await request("/api/state");
  latestModeOptions = state.modeOptions || [];

  const modeSelect = fields.KICK75_DEFAULT_RGB_MATRIX_MODE;
  modeSelect.innerHTML = "";
  latestModeOptions.forEach((mode) => {
    const option = document.createElement("option");
    option.value = mode.value;
    option.textContent = mode.label;
    modeSelect.appendChild(option);
  });

  writeForm(state.config);
  firmwareRoot.textContent = state.firmwareRoot || "Not found";
  configPath.textContent = state.configPath || "Not found";
  viaLink.href = "https://usevia.app/";
  setStatusText(state.profile ? "Profile loaded." : "Config ready.");
}

async function saveConfig(saveProfile) {
  const payload = await request("/api/config", {
    method: "POST",
    body: JSON.stringify({ values: readForm(), saveProfile })
  });
  writeForm(payload.config);
  return payload;
}

async function saveProfileOnly() {
  return request("/api/profile", {
    method: "POST",
    body: JSON.stringify({ values: readForm() })
  });
}

async function withBusyButton(button, busyLabel, action, options = {}) {
  const { deviceManaged = false } = options;
  if (!button.dataset.label) {
    button.dataset.label = button.innerHTML;
  }

  const wasDisabled = button.disabled;
  button.disabled = true;
  button.innerHTML = `<span class="button-label">${busyLabel}</span>`;

  try {
    return await action();
  } finally {
    button.innerHTML = button.dataset.label;
    if (deviceManaged) {
      refreshDeviceButtonStates();
    } else {
      button.disabled = wasDisabled;
    }
  }
}

Object.values(fields).forEach((field) => {
  field.addEventListener("input", () => renderSummary(readForm()));
});

reloadButton.addEventListener("click", async () => {
  try {
    await withBusyButton(reloadButton, "Reloading...", async () => {
      await loadState();
    });
    showToast("info", "Config reloaded", "Read the current firmware defaults from disk.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Reload failed", error.message);
  }
});

applyButton.addEventListener("click", async () => {
  try {
    const payload = await withBusyButton(applyButton, "Applying...", async () => saveConfig(true));
    setStatusText(payload.message);
    showToast("success", "Firmware updated", "Saved timing and startup RGB defaults to the firmware config.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Apply failed", error.message);
  }
});

saveProfileButton.addEventListener("click", async () => {
  try {
    const payload = await withBusyButton(saveProfileButton, "Saving...", async () => saveProfileOnly());
    setStatusText(payload.message);
    showToast("success", "Profile saved", "Saved the current defaults as a local profile.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Profile save failed", error.message);
  }
});

connectButton.addEventListener("click", async () => {
  try {
    const connected = await withBusyButton(connectButton, "Connecting...", async () => connectKeyboard(), { deviceManaged: true });
    if (connected) {
      showToast("success", "Keyboard connected", "Battery, wireless status, and live RGB are ready.");
    }
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Connection failed", error.message);
  }
});

disconnectButton.addEventListener("click", async () => {
  try {
    await withBusyButton(disconnectButton, "Disconnecting...", async () => {
      await disconnectKeyboard("Keyboard disconnected.", { manual: true });
    }, { deviceManaged: true });
    showToast("info", "Keyboard disconnected", "Auto reconnect is paused until you connect again.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Disconnect failed", error.message);
  }
});

refreshDeviceButton.addEventListener("click", async () => {
  try {
    const ok = await withBusyButton(refreshDeviceButton, "Refreshing...", async () => {
      return performHandshake("Status refreshed.");
    }, { deviceManaged: true });
    if (ok) {
      showToast("success", "Status refreshed", "USB and keyboard response are both working.");
    } else {
      showToast("warning", "USB found", "USB is ready, but Kick75 has not answered yet.");
    }
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Refresh failed", error.message);
  }
});

toggleSleepButton.addEventListener("click", async () => {
  try {
    const enabled = await withBusyButton(toggleSleepButton, "Updating...", async () => toggleSleep(), { deviceManaged: true });
    showToast("success", enabled ? "Sleep enabled" : "Sleep disabled", "Updated the sleep setting on the keyboard.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Sleep update failed", error.message);
  }
});

readLiveRgbButton.addEventListener("click", async () => {
  try {
    const state = await withBusyButton(readLiveRgbButton, "Reading...", async () => refreshLiveRgbState(), { deviceManaged: true });
    loadLiveRgbIntoEditor(state);
    showToast("info", "RGB loaded", "Loaded the current RGB state into the editor.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Read failed", error.message);
  }
});

previewLiveRgbButton.addEventListener("click", async () => {
  try {
    await withBusyButton(previewLiveRgbButton, "Previewing...", async () => previewLiveRgb(), { deviceManaged: true });
    showToast("info", "Preview applied", "Applied the current RGB values live. Save to keep them after reboot.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Preview failed", error.message);
  }
});

saveLiveRgbButton.addEventListener("click", async () => {
  try {
    await withBusyButton(saveLiveRgbButton, "Saving...", async () => saveLiveRgb(), { deviceManaged: true });
    showToast("success", "RGB saved", "Saved the current RGB state to keyboard memory.");
  } catch (error) {
    setStatusText(error.message);
    showToast("error", "Save failed", error.message);
  }
});

if ("hid" in navigator) {
  navigator.hid.addEventListener("disconnect", async (event) => {
    if (!isKick75Device(event.device)) {
      return;
    }

    if (hidDevice && event.device !== hidDevice) {
      return;
    }

    await disconnectKeyboard("USB disconnected. Waiting to reconnect...", { preserveState: true, manual: false });
    setReconnectingState("Waiting for USB", "USB disconnected. Waiting to reconnect...");
    scheduleReconnect();
  });

  navigator.hid.addEventListener("connect", (event) => {
    if (!isKick75Device(event.device) || manualDisconnect) {
      return;
    }

    setReconnectingState("USB found", "Kick75 detected. Finishing reconnect...");
    attemptReconnect({ silent: false }).catch((error) => {
      setStatusText(error.message);
    });
  });
}

window.addEventListener("focus", () => {
  if (!manualDisconnect) {
    attemptReconnect({ silent: true }).catch(() => undefined);
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !manualDisconnect) {
    attemptReconnect({ silent: true }).catch(() => undefined);
  }
});

setDisconnectedUi();
renderSummary(readForm());
loadState()
  .then(() => attemptReconnect({ silent: true }))
  .catch((error) => {
    setStatusText(error.message);
    showToast("error", "Startup failed", error.message);
  });
