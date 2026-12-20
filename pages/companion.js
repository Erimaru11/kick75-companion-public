const models = Object.values(keyboards);
const identify = d => models.find(m => matchesKeyboard(d, m));
const el = id => document.getElementById(id);
let device;
let busy = false;

function status(label, message) {
  el("deviceBadge").textContent = label;
  el("connectionHint").textContent = message;
  el("connectButton").disabled = busy || !!device || !navigator.hid;
  el("disconnectButton").disabled = !device;
  el("refresh").disabled = busy || !device;
}

function reset() {
  device = null;
  el("model").textContent = "Keyboard information";
  el("lighting").hidden = true;
  for (const id of ["usbId", "protocol", "layers", "uptime"]) el(id).textContent = "—";
  status("Disconnected", "Connect your keyboard in wired mode.");
}

// VIA v3 channel 3 is QMK RGB Matrix. No vendor writes or EEPROM save.
async function exchange(target, command, value = 0, ...args) {
  if (target !== device || !target.opened) throw new Error("USB disconnected");
  const packet = new Uint8Array(32);
  packet.set([command, value, ...args]);
  let timer, listener;
  try {
    return await new Promise((resolve, reject) => {
      listener = event => {
        const data = event.data;
        if (data.byteLength !== 32) return;
        if (data.getUint8(0) === 255) return reject(new Error("Unsupported VIA command"));
        if (data.getUint8(0) !== command) return;
        if ((command === 7 || command === 8) &&
            (data.getUint8(1) !== value || data.getUint8(2) !== args[0])) return;
        if (command === 2 && data.getUint8(1) !== value) return;
        resolve(data);
      };
      target.addEventListener("inputreport", listener);
      timer = setTimeout(() => reject(new Error("No matching VIA reply")), 1500);
      target.sendReport(0, packet).catch(reject);
    });
  } finally {
    clearTimeout(timer);
    target.removeEventListener("inputreport", listener);
  }
}

const slider = el("brightness");
slider.oninput = () => { el("percent").textContent = Math.round(slider.value / 255 * 100) + "%"; };
el("supported").textContent = models.map(m => m.name).join(" · ");

async function refresh(write = false) {
  const target = device;
  if (!target || busy) return;
  busy = true;
  el("lighting").hidden = true;
  status("Reading", "Checking VIA…");
  try {
    if (write === true) await exchange(target, 7, 3, 1, Number(slider.value));
    const version = (await exchange(target, 1)).getUint16(1);
    if (!version || version === 65535) throw new Error("Invalid VIA version");
    el("protocol").textContent = version;
    const layers = await exchange(target, 17).catch(() => null);
    el("layers").textContent = layers?.getUint8(1) || "—";
    const time = await exchange(target, 2, 1).catch(() => null);
    const minutes = Math.floor(time?.getUint32(2) / 60000);
    el("uptime").textContent = time ? Math.floor(minutes / 60) + "h " + minutes % 60 + "m" : "—";
    if (version >= 13) {
      // A zero-initialized echo must not be mistaken for supported brightness.
      const a = await exchange(target, 8, 3, 1, 0).catch(() => null);
      const b = a && await exchange(target, 8, 3, 1, 255).catch(() => null);
      if (b && a.getUint8(3) === b.getUint8(3) && device === target) {
        slider.value = b.getUint8(3);
        slider.oninput();
        el("lighting").hidden = false;
      }
    }
    status("USB connected", el("lighting").hidden ? "VIA detected. Brightness control unavailable." : "VIA and RGB Matrix detected.");
  } catch (error) {
    status("USB connected", error.message + ". Check wired mode and refresh.");
  } finally {
    busy = false;
    if (!device) reset();
    else el("refresh").disabled = false;
  }
}

async function connect(automatic = false) {
  if (busy || device) return;
  busy = true;
  status("Connecting", "Select your NuPhy keyboard.");
  try {
    const choices = automatic ? await navigator.hid.getDevices() :
      await navigator.hid.requestDevice({ filters: models.map(viaFilter) });
    const matches = choices.filter(identify);
    if (matches.length !== 1) {
      reset();
      if (matches.length > 1) status("Choose keyboard", "Click Connect and choose one keyboard.");
      return;
    }
    const selected = matches[0];
    if (!selected.opened) await selected.open();
    device = selected;
    el("model").textContent = "NuPhy " + identify(device).name;
    el("usbId").textContent = "19F5:" + device.productId.toString(16).toUpperCase();
    busy = false;
    await refresh();
  } catch (error) {
    status("Connection failed", error.message);
  } finally {
    busy = false;
    el("connectButton").disabled = !!device;
  }
}

el("connectButton").onclick = () => connect();
el("apply").onclick = () => {
  if (!el("lighting").hidden) refresh(true);
};
el("refresh").onclick = () => refresh();
el("disconnectButton").onclick = async () => {
  const target = device;
  reset();
  await target.close().catch(() => {});
};
navigator.hid?.addEventListener("disconnect", event => {
  if (event.device === device) reset();
});
if (!navigator.hid) status("WebHID unavailable", "Open in Chrome or Edge.");
else connect(true);
