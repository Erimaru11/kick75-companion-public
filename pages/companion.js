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
  el("detailsToggle").setAttribute("aria-expanded","false");
  device = null;
  el("previewTitle").hidden=false;
  picker.onchange();
  clearPanels();
  show("intro",true);
  el("model").textContent = "NuPhy Companion";
  status("Disconnected", "Connect your keyboard in wired mode.");
}

// Writes are invoked only from explicit controls after probing the device.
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
        if ((command === 4 || command === 5) &&
            [1,2,3].some(i => data.getUint8(i) !== packet[i])) return;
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

const effects = ["Solid Color","Breathing","Cycle All","Cycle Left / Right","Cycle Up / Down","Rainbow Moving Chevron","Cycle Out / In","Cycle Out / In Dual","Cycle Pinwheel","Cycle Spiral","Rainbow Beacon","Rainbow Pinwheels","Raindrops","Jellybean Raindrops","Hue Breathing","Hue Pendulum","Hue Wave","Typing Heatmap","Digital Rain","Reactive Simple","Reactive","Reactive Wide","Reactive Multiwide","Reactive Cross","Reactive MultiCross","Reactive Nexus","Reactive MultiNexus","Splash","MultiSplash","Solid Splash","Solid MultiSplash"];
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

function renderDiagnostics(buffer) {
  const version = document.querySelector("#firmwareVersion");
  version.textContent = "Firmware unknown";
  version.removeAttribute("title");
  const info = document.querySelector("#diagInfo");
  const stats = document.querySelector("#diagStats");
  stats.replaceChildren();
  if (buffer.length < 32 || ![0xd1,0xd2,0xd3].includes(buffer[15])) {
    info.textContent = "Install the diagnostic firmware to see counters.";
    return;
  }
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.length);
  const read24 = offset => view.getUint16(offset, true) + buffer[offset + 2] * 65536;
  const seconds = read24(29);
  version.textContent = "Firmware " + buffer[15].toString(16).toUpperCase();
  version.title = "Diagnostic format. Exact build unavailable.";
  const counts = [16, 18, 20, 22].map(offset => view.getUint16(offset, true));
  counts.push(read24(24));
  deviceHistory.record({ first: buffer[27], last: buffer[28], seconds, counts });
  info.textContent = buffer[27] <= 100 && buffer[28] <= 100
    ? `On battery ${buffer[27]}% → ${buffer[28]}% over ${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m. `
    : "No wireless readings yet.";
  ["Times asleep", "Wake attempts", "Radio resets", "Lost connections to radio", "Status checks in sleep"].forEach((label, i) => {
    const token = document.createElement("span");
    token.className = "summary-token";
    const count = counts[i];
    const value = document.createElement("strong");
    value.textContent = count.toLocaleString("en-US") + (count === (i === 4 ? 0xffffff : 65535) ? "+" : "");
    token.append(label, value);
    stats.append(token);
  });
}

const sliderIds = {1:"Brightness",3:"Speed",4:"Hue",5:"Saturation"};
const board = el("board");
const picker = el("layoutPreview");
function miniature(pid) {
  const keys=layouts[pid];
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  const w=Math.max(...keys.map(k=>k[0]+k[2]))*10+8;
  const h=Math.max(...keys.map(k=>k[1]+k[3]))*10+8;
  svg.setAttribute("viewBox","0 0 "+w+" "+h);
  svg.setAttribute("aria-hidden","true");
  svg.innerHTML='<rect width="'+w+'" height="'+h+'" rx="6" fill="currentColor"/>';
  for(const [x,y,width,height,key] of keys) {
    const cap=document.createElementNS(svg.namespaceURI,"rect");
    const fill=key==="Space"?"#ffc448":key==="Enter"?"#649aff":key==="Mute"||key==="Esc"?"#ff7357":"var(--surface)";
    for(const [name,value] of Object.entries({x:x*10+5,y:y*10+5,width:width*10-2,height:height*10-2,rx:key==="Mute"?4:1.6,fill})) cap.setAttribute(name,value);
    svg.append(cap);
  }
  return svg;
}
for (const model of models) {
  picker.add(new Option(model.name,model.productId));
  const btn=document.createElement("button");
  btn.className="ghost";
  btn.dataset.pid=model.productId;
  btn.append(miniature(model.productId),model.name);
  btn.onclick=()=>{if(!device){picker.value=model.productId;picker.onchange();}};
  el("supported").append(btn);
}
function drawBoard(pid) {
  const keys = layouts[pid];
  document.querySelector(".device-mark").replaceChildren(miniature(pid));
  el("previewName").textContent=models.find(m=>m.productId===pid).name;
  for(const b of el("supported").children) b.setAttribute("aria-pressed",String(Number(b.dataset.pid)===pid));
  const width = Math.max(...keys.map(k=>k[0]+k[2]));
  const height = Math.max(...keys.map(k=>k[1]+k[3]));
  board.replaceChildren();
  board.setAttribute("aria-label", models.find(m=>m.productId===pid).name+" ANSI layout preview");
  board.style.aspectRatio = width + "/" + height;
  for (const [x,y,w,h,label] of keys) {
    const cap = document.createElement("i");
    cap.style.cssText = "left:"+100*x/width+"%;top:"+100*y/height+"%;width:"+100*w/width+"%;height:"+100*h/height+"%";
    cap.title = label;
    if (label==="Mute") cap.className="knob";
    const compact={Mute:"",Backsp:"⌫",PageUp:"PgUp",PageUP:"PgUp",PageDn:"PgDn",Print:"Prt",Pause:"Pau",Space:"",":":";",'"':"'"};
    cap.textContent=compact[label] ?? (label.length===2 && !/^F\d$|^Fn$/.test(label) ? label[1] : label);
    board.append(cap);
  }
}
picker.onchange = () => drawBoard(Number(picker.value));
picker.onchange();

const icons = {
  battery:"M2 6h17v12H2z M22 10v4 M6 10v4 M10 10v4",
  events:"M2 12h5l3-8 4 16 3-8h5",
  exportHistory:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  clearHistory:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  refresh:"M20 11a8 8 0 1 0-2 7M20 4v7h-7"
};
for (const [key,path] of Object.entries(icons)) {
  const btn = el(key) || document.querySelector("[data-view="+key+"]");
  btn.insertAdjacentHTML("afterbegin", '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>');
}
for (const button of document.querySelectorAll("[data-view]")) {
  button.onclick = () => {
    for (const b of document.querySelectorAll("[data-view]")) {
      b.setAttribute("aria-pressed",String(b===button));
      el(b.dataset.view+"View").hidden = b!==button;
    }
  };
}
let d1 = false;
let customRgb = false;
let values = {};
let profileKey;
let timer;
function show(id, visible) { el(id).hidden = !visible; }
function message(text) { el("connectionHint").textContent = text; }
function describe(label, value) {
  const dt = document.createElement("dt");
  const dd = document.createElement("dd");
  dt.textContent = label;
  dd.textContent = value;
  el("specs").append(dt,dd);
}
function clearPanels() {
  releaseInfo.show();
  sideLightsUI.reset();
  keyTools.reset();
  d1 = customRgb = false;
  values = {};
  clearInterval(timer);
  for (const id of ["lighting","diagnostics","specs","sleepRow"]) show(id,false);
  el("specs").replaceChildren();
  board.style.removeProperty("--glow");
  el("presetName").value = "";
}
async function displayD1(report) {
  const bytes = new Uint8Array(report.buffer, report.byteOffset, report.byteLength);
  if (bytes[3] !== 1 || ![0xd1,0xd2,0xd3].includes(bytes[15])) throw new Error("Diagnostic status unavailable");
  renderDiagnostics(bytes);
  keyTools.system(bytes[14]);
  const owner=device;
  if (bytes[15] >= 0xd2) renderPeriods(await exchange(owner,8,0,21).catch(()=>null));
  if (bytes[15] === 0xd3 && device===owner && owner) {
    await sideLightsUI.connect(owner,(cmd,id,data)=>exchange(owner,cmd,0,id,...data),
      action=>busy ? Promise.reject(Error("Keyboard busy. Try again.")) : run(action));
  }
  const powered = bytes[5] & 1;
  const level = powered ? bytes[28] : bytes[4];
  el("power").textContent = (powered ? (bytes[5] === 3 ? "Charging" : "USB power") : "Battery") +
    (level <= 100 ? (powered ? " · Last wireless " : " ") + level + "%" : "");
  el("sleep").textContent = bytes[8] ? "Disable sleep" : "Enable sleep";
  el("sleep").dataset.next = bytes[8] ? "0" : "1";
  show("sleepRow",true);
  show("diagnostics",true);
}
async function probe(target,id) {
  const a = await exchange(target,8,3,id,0,0);
  const b = await exchange(target,8,3,id,255,255);
  if (a.getUint8(3) !== b.getUint8(3) || (id === 4 && a.getUint8(4) !== b.getUint8(4))) return;
  values[id] = b.getUint8(3);
  if (id === 4) values[5] = b.getUint8(4);
}
async function readLighting(target, version) {
  values = {};
  customRgb = false;
  if (d1) {
    const rgb = await exchange(target,8,0,18).catch(()=>null);
    if (rgb && rgb.getUint8(9) === effects.length && rgb.getUint8(4) < effects.length) {
      customRgb = true;
      values = {1:rgb.getUint8(8),2:rgb.getUint8(4),3:rgb.getUint8(5),4:rgb.getUint8(6),5:rgb.getUint8(7)};
      el("apply").textContent = rgb.getUint8(3) ? "Preview" : "Turn on & preview";
    }
  }
  if (!customRgb && version >= 13) {
    for (const id of [1,2,3,4]) await probe(target,id).catch(()=>{});
    el("apply").textContent = "Apply temporarily";
  }
  if (device !== target) return;
  show("lighting",Object.keys(values).length > 0);
  show("save",customRgb);
  show("effectRow",2 in values);
  el("effect").replaceChildren();
  if (2 in values) {
    // A standard VIA reply identifies the active effect, not the available list.
    const labels = customRgb ? effects : [];
    labels.forEach((name,i)=>el("effect").add(new Option(name,i)));
    if (!customRgb) el("effect").add(new Option((values[2] ? "Effect "+values[2] : "Off")+" · Change in VIA",values[2]));
    el("effect").disabled = !customRgb;
    el("effect").value = values[2];
    el("effect").onchange = () => { values[2] = Number(el("effect").value); preview(); };
  }
  el("ranges").replaceChildren();
  for (const [id,label] of Object.entries(sliderIds)) {
    if (!(id in values)) continue;
    const field = document.createElement("label");
    field.textContent = label;
    const input = document.createElement("input");
    input.type = "range";
    input.className = "slider slider-" + (id === "5" ? "sat" : label.toLowerCase());
    input.max = 255;
    input.value = values[id];
    input.dataset.key = id;
    const output = document.createElement("output");
    output.textContent = input.value;
    input.oninput = () => { values[id] = input.valueAsNumber; output.textContent = input.value; preview(); };
    field.append(input,output);
    el("ranges").append(field);
  }
  original = {...values};
  profileKey = "nuphy.web." + target.productId + "." + (customRgb ? "d1" : "via") + "." + Object.keys(values).join("");
  preview();
  profiles();
}
function preview() {
  const color = hsvToHex(values[4] ?? 0, values[5] ?? 0, values[1] ?? 255);
  el("hex").textContent = 4 in values ? color : "";
  el("hex").style.setProperty("--sample",color);
  board.style.setProperty("--glow", color);
  el("lighting").style.setProperty("--hue", hsvToHex(values[4] ?? 0,255,255));
}
function profiles(change) {
  try {
    const items = new Map(JSON.parse(localStorage.getItem(profileKey) || "[]"));
    if (change) {
      change(items);
      localStorage.setItem(profileKey, JSON.stringify([...items]));
    }
    el("presetList").replaceChildren();
    for (const [name,preset] of items) {
      const row = document.createElement("div");
      const load = document.createElement("button");
      load.className = "ghost";
      load.textContent = name;
      load.style.setProperty("--color",hsvToHex(preset[4] ?? 0,preset[5] ?? 0,preset[1] ?? 255));
      load.onclick = () => {
        if (customRgb && !el("effect").options[preset[2]]) return message("This effect is unavailable.");
        for (const input of el("ranges").querySelectorAll("input")) {
          input.value = preset[input.dataset.key];
          input.oninput();
        }
        if (customRgb) { el("effect").value = preset[2]; el("effect").onchange(); }
        message("Profile loaded into editor. Apply to test it.");
      };
      const remove = document.createElement("button");
      remove.className = "ghost";
      remove.textContent = "Delete";
      remove.onclick = () => { if (confirm("Delete " + name + "?")) profiles(map=>map.delete(name)); };
      row.append(load,remove);
      el("presetList").append(row);
    }
  } catch { message("Browser storage unavailable."); }
}
el("presetForm").onsubmit = e => {
  e.preventDefault();
  const name = el("presetName").value.trim();
  if (name) profiles(map=>{ if (!map.has(name) || confirm("Replace " + name + "?")) map.set(name,values); });
  el("presetName").value = "";
};
async function run(action, background = false) {
  if (!device || busy) return;
  const target = device;
  busy = true;
  el("refresh").disabled = true;
  el("lighting").inert = el("sleepRow").inert = !background;
  try { await action(target); }
  catch (error) { message(error.message + ". Refresh to retry."); }
  finally {
    busy = false;
    el("lighting").inert = el("sleepRow").inert = false;
    if (!device) reset();
    else el("refresh").disabled = false;
  }
}
async function refresh() {
  await run(async target => {
    clearPanels();
    status("USB connected","Reading keyboard…");
    show("intro",false);
    const version = (await exchange(target,1)).getUint16(1);
    if (!version || version === 65535) throw new Error("Invalid VIA version");
    const layers = await exchange(target,17).catch(()=>null);
    const time = await exchange(target,2,1).catch(()=>null);
    const model = identify(target);
    let diagnosticFormat=null;
    if (model === keyboards.kick75) {
      const report = await exchange(target,8,0,16).catch(()=>null);
      if (report && [209,210,211].includes(report.getUint8(15)) && report.getUint8(3) === 1) {
        await displayD1(report);
        diagnosticFormat=report.getUint8(15).toString(16).toUpperCase();
        d1 = true;
      }
    }
    describe("USB ID","19F5:" + target.productId.toString(16).toUpperCase());
    describe("Firmware",d1 ? el("firmwareVersion").textContent.replace("Firmware ","") : "VIA · version unknown");
    describe("VIA protocol",version);
    if (layers?.getUint8(1)) describe("Layers",layers.getUint8(1));
    if (time) {
      const m = Math.floor(time.getUint32(2)/60000);
      describe("Uptime",Math.floor(m/60)+"h "+m%60+"m");
    }
    if (d1) describe("Wireless", "Bluetooth + 2.4 GHz");
    show("specs",true);
    await readLighting(target,version);
    if (device===target) releaseInfo.show(model,version,layers?.getUint8(1),diagnosticFormat);
    if (device === target) await keyTools.open(target,version,layers?.getUint8(1));
    message(el("lighting").hidden ? "Lighting unavailable on this firmware." : d1 ? el("firmwareVersion").textContent : "VIA keyboard");
    if (d1 && device === target) timer = setInterval(()=>run(async t=>displayD1(await exchange(t,8,0,16)),true),5000);
  });
}
function apply(save) {
  run(async target=>{
    if (el("lighting").hidden || (save && !customRgb)) return;
    if (customRgb) {
      await exchange(target,7,0,save ? 20 : 19,1,values[2],values[3],values[4],values[5],values[1]);
    } else {
      for (const id of [2,3,4,1]) {
        if (id in values && values[id] !== original[id]) await exchange(target,7,3,id,values[id],...(id===4?[values[5]]:[]));
        else if (id===4 && 5 in values && values[5]!==original[5]) await exchange(target,7,3,4,values[4],values[5]);
      }
    }
    await readLighting(target,13);
    message(save ? "Lighting saved to keyboard." : "Lighting read back from keyboard.");
  });
}
el("sleep").onclick = () => run(async target=>{
  if (!d1) return;
  await exchange(target,7,0,17,Number(el("sleep").dataset.next));
  await displayD1(await exchange(target,8,0,16));
});
el("save").onclick = ()=>apply(true);
el("apply").onclick = ()=>apply(false);
el("read").onclick = refresh;
let original = {};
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
    el("previewTitle").hidden=true;
    picker.value = selected.productId;
    drawBoard(selected.productId);
    el("model").textContent = "NuPhy " + identify(device).name;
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

el("refresh").onclick = () => refresh();
el("detailsToggle").onclick = event => {
  const btn=event.currentTarget;
  btn.setAttribute("aria-expanded",String(btn.getAttribute("aria-expanded")!=="true"));
};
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
