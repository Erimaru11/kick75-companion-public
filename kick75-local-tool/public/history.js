function renderPeriods(report) {
  const info = document.querySelector("#diagInfo");
  if (!report || report.byteLength !== 32) {
    info.append(" D2 breakdown unavailable.");
    return;
  }
  const data = new DataView(report.buffer, report.byteOffset, 32);
  if (data.getUint32(0) !== 0x080015d2) {
    info.append(" Unexpected D2 report.");
    return;
  }
  for (const [offset, label] of [[4, "Awake"], [16, "Sleep flag"]]) {
    const ms = data.getUint32(offset, true);
    const drop = data.getInt32(offset + 4, true);
    const samples = data.getUint32(offset + 8, true);
    const row = document.createElement("div");
    const time = Math.floor(ms / 3600000) + "h " + Math.floor(ms / 60000) % 60 + "m";
    const change = drop > 0 ? "−" + drop : drop < 0 ? "+" + -drop : "0";
    row.textContent = label + " · " + (ms
      ? time + " · " + change + " pp · " + (samples * 1000 / ms).toFixed(2) + " readings/s"
      : "No samples");
    info.append(row);
  }
  info.append("Battery only · skipped intervals " + data.getUint16(28, true));
}

const deviceHistory = (() => {
  const key = "kick75.d1.history.v1";
  const battery = document.querySelector("#batteryHistory");
  const log = document.querySelector("#diagnosticLog");
  const clear = document.querySelector("#clearHistory");
  const download = document.querySelector("#exportHistory");
  const review = document.querySelector("#sessionReview");
  const names = ["Sleep", "Wake attempts", "RF resets", "Sync losses", "Sleep polls"];
  let rows = [];
  let signature;

  function warn() {
    document.querySelector("#storageNote").textContent =
      "Browser storage unavailable. Changes may not survive a reload.";
  }

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(rows));
    } catch { warn(); }
  }

  function entry(parent, at, text) {
    const row = document.createElement("div");
    const stamp = document.createElement("time");
    stamp.textContent = new Date(at).toLocaleString();
    row.append(stamp, text);
    parent.append(row);
    return row;
  }

  function startsSession(row, prev) {
    return !prev || row.seconds < prev.seconds || (prev.first <= 100 && row.first !== prev.first) ||
      row.counts.some((n, j) => n < prev.counts[j]);
  }

  function renderReview() {
    const last = rows.at(-1);
    review.hidden = !last;
    if (!last) return;
    let start = rows.length - 1;
    while (start && !startsSession(rows[start], rows[start - 1])) start--;
    const base = rows[start];
    const compare = base !== last;
    const counts = last.counts.map((n, i) => compare ? n - base.counts[i] : n);
    const [sleep, wake, resets, losses, polls] = counts;
    const issues = [];
    if (resets || losses) issues.push("RF interruptions recorded. Check whether typing stopped.");
    if (sleep > wake) issues.push("More sleep entries than wake attempts. D1 cannot confirm reconnection.");
    if (polls) issues.push("Sleep polls show radio activity, not power consumption.");
    review.dataset.alert = String(Boolean(resets || losses || sleep > wake));
    document.querySelector("#reviewTitle").textContent = compare
      ? "Changes since " + new Date(base.at).toLocaleString()
      : "First report · totals since boot";
    document.querySelector("#reviewDetails").textContent = counts
      .map((n, i) => names[i] + " " + n.toLocaleString("en-US")).join(" · ");
    document.querySelector("#reviewNote").textContent = issues.join(" ") ||
      (compare ? "No RF resets or sync losses recorded in this interval." : "Reconnect after wireless use to compare.");
  }

  download.addEventListener("click", () => {
    const lines = ["received_utc,session,first_pct,last_pct,wireless_span_seconds,sleep_entries,wake_attempts,rf_resets,sync_losses,sleep_polls"];
    let session = 0;
    rows.forEach((row, i) => {
      if (startsSession(row, rows[i - 1])) session++;
      const valid = row.first <= 100 && row.last <= 100;
      lines.push([new Date(row.at).toISOString(), session, valid ? row.first : "",
        valid ? row.last : "", valid ? row.seconds : "", ...row.counts].join(","));
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    link.download = "kick75-d1-" + new Date().toISOString().slice(0, 10) + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  function drawChart() {
    const data = rows.filter(r => r.last >= 0 && r.last <= 100);
    const chart = document.querySelector("#levels");
    const control = document.querySelector("#sample");
    const output = document.querySelector("#reading");
    document.querySelector("#plot").hidden = !data.length;
    chart.replaceChildren();
    if (!data.length) return;
    function shape(tag, attrs, label = "") {
      const el = document.createElementNS(chart.namespaceURI, tag);
      for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      el.textContent = label;
      chart.append(el);
      return el;
    }
    const span = data.at(-1).at - data[0].at;
    const x = r => span > 0 ? 48 + 342 * (r.at - data[0].at) / span : 219;
    const y = r => 115 - r.last;
    for (const level of [0,50,100]) {
      shape("line", { x1:48, x2:390, y1:115-level, y2:115-level, stroke:"var(--line)" });
      shape("text", { x:1, y:120-level, fill:"var(--muted)", "font-size":13 }, level + "%");
    }
    for (const r of data) {
      shape("line", { x1:x(r), x2:x(r), y1:115, y2:y(r), stroke:"var(--blue)", opacity:0.35, "stroke-width":4 });
      shape("circle", { cx:x(r), cy:y(r), r:3, fill:"var(--blue)" });
    }
    const mark = shape("circle", { r:6, fill:"var(--blue)", stroke:"var(--ink)", "stroke-width":2 });
    function select(i) {
      control.value = i;
      const r = data[i];
      mark.setAttribute("cx", x(r));
      mark.setAttribute("cy", y(r));
      output.textContent = r.last + "% · " + new Date(r.at).toLocaleString();
      control.setAttribute("aria-valuetext", output.textContent);
    }
    control.max = data.length - 1;
    control.hidden = data.length < 2;
    control.oninput = () => select(control.valueAsNumber);
    chart.onpointermove = chart.onclick = event => {
      const box = chart.getBoundingClientRect();
      const pos = (event.clientX - box.left) * 400 / box.width;
      select(data.reduce((best,r,i) => Math.abs(x(r)-pos) < Math.abs(x(data[best])-pos) ? i : best, 0));
    };
    select(data.length - 1);
  }

  function render() {
    drawChart();
    renderReview();
    download.disabled = !rows.length;
    battery.replaceChildren();
    log.replaceChildren();
    clear.disabled = !rows.length;
    for (let i = rows.length - 1; i >= 0; i--) {
      const current = rows[i];
      const prev = rows[i - 1];
      const { at, counts, first, last, seconds } = current;
      const reset = prev && startsSession(current, prev);
      if (first <= 100 && last <= 100 && (!prev || reset ||
          last !== prev.last || seconds !== prev.seconds)) {
        const duration = Math.floor(seconds / 3600) + "h " + Math.floor(seconds / 60) % 60 + "m";
        const row = entry(battery, at, first + "% → " + last + "% · " + duration);
        const meter = document.createElement("meter");
        meter.max = 100;
        meter.value = last;
        meter.setAttribute("aria-label", "Last wireless level");
        row.append(meter);
      }
      const baseline = !prev || reset;
      const changes = counts.map((n, j) => {
        const change = baseline ? n : n - prev.counts[j];
        return change ? names[j] + (baseline ? " " : " +") + change.toLocaleString("en-US") : "";
      }).filter(Boolean);
      if (changes.length || baseline) {
        const label = reset ? "New baseline · " : !prev ? "Initial totals · " : "";
        entry(log, at, label + (changes.join(" · ") || "All counters zero"));
      }
    }
    if (!battery.childElementCount) battery.textContent = "Reconnect via USB after wireless use.";
    if (!log.childElementCount) log.textContent = "Waiting for a D1 report.";
  }

  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    rows = saved.slice(-500).filter(row => row?.counts?.length === 5 &&
      Array.isArray(row.counts) && [...row.counts, row.first, row.last, row.seconds, row.at].every(Number.isFinite));
  } catch { warn(); }
  render();
  clear.addEventListener("click", () => {
    if (!confirm("Clear battery history and diagnostics in this browser?")) return;
    rows = [];
    save();
    render();
  });

  return {
    record(sample) {
      const next = JSON.stringify(sample);
      if (signature === next) return;
      signature = next;
      const prev = rows.at(-1);
      if (prev && prev.first === sample.first && prev.last === sample.last &&
          prev.seconds === sample.seconds && sample.counts.every((n, j) => n === prev.counts[j])) return;
      rows.push({ ...sample, at: Date.now() });
      if (rows.length > 500) rows.shift();
      save();
      render();
    }
  };
})();
