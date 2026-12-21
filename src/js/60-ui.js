// ================================================================ UI
let SCH = current(); // active schedule (rebuild() on belt-index change)
let time = 0, playing = true, speed = 1, lastSeg = null;
function gripAt(t) { // gripper closure 0..1 at time t, from the grip/release segments
  let grip = 0;
  for (const s of SCH.segs) {
    if (t < s.t0) break;
    if (t >= s.t1) { if (s.act === "grip") grip = 1; else if (s.act === "release") grip = 0; }
    else if (s.act === "grip") grip = ease(clamp((t - s.t0) / (s.t1 - s.t0), 0, 1));
    else if (s.act === "release") grip = 1 - ease(clamp((t - s.t0) / (s.t1 - s.t0), 0, 1));
  }
  return grip;
}
let mode = "program";
const openPanels = { program: new Set(["live-card", "program-card"]), manual: new Set(["live-card", "jog-card"]) };
function syncPanels() {
  document.querySelectorAll(".rail-item[data-panel]").forEach((b) => {
    const allowed = b.dataset.modes.split(" ").includes(mode);
    b.hidden = !allowed;
    b.setAttribute("aria-pressed", String(allowed && openPanels[mode].has(b.dataset.panel)));
  });
  document.querySelectorAll(".drawer .card").forEach((c) => { c.hidden = !openPanels[mode].has(c.id); });
  $("drawer").hidden = openPanels[mode].size === 0;
  if (openPanels[mode].has("whatif-card")) drawWhatIf();
  requestAnimationFrame(resize);
}
document.querySelectorAll(".rail-item[data-panel]").forEach((b) => b.addEventListener("click", () => {
  const s = openPanels[mode]; s.has(b.dataset.panel) ? s.delete(b.dataset.panel) : s.add(b.dataset.panel); syncPanels();
}));
document.querySelectorAll(".card .close").forEach((b) => b.addEventListener("click", () => { openPanels[mode].delete(b.closest(".card").id); syncPanels(); }));
if (matchMedia("(max-width: 900px)").matches) { openPanels.program = new Set(); openPanels.manual = new Set(); }

// Parts: 6 pickable cylinders. Decorative queue parts wait on the belt upstream.
function makePart() {
  const g = new THREE.Group();
  cylZ(0.014, 0.014, M.partOrange, 0, 0, 0.007, 28, g);
  cylZ(0.011, 0.004, M.whitePOM, 0, 0, 0.016, 28, g);
  return g;
}
const partMeshes = [];
function buildPartMeshes() {
  while (partMeshes.length) { const p = partMeshes.pop(); scene.remove(p); }
  for (let k = 0; k < SCH.parts.length; k++) { const p = makePart(); scene.add(p); partMeshes.push(p); }
  for (let i = 0; i < 3; i++) { const p = makePart(); p.position.set(B.x0 + 0.05 + i * 0.075, B.y, B.top); p.userData.queue = true; scene.add(p); partMeshes.push(p); }
}
const queueCount = () => 3;

// Program list (rebuilt when the belt index changes).
let programItems = [], programRows = [];
function buildProgram() {
  $("program").replaceChildren();
  programItems = SCH.segs;
  $("program-total").textContent = `${programItems.length} steps · ${SCH.DURATION.toFixed(1)} s`;
  programRows = programItems.map((it) => {
    const li = document.createElement("li"); li.dataset.act = it.act;
    li.innerHTML = `<i class="fill"></i><span class="chip robot">ROBOT</span><span class="label"></span><span class="dur">${(it.t1 - it.t0).toFixed(2)} s</span><code></code>`;
    li.querySelector(".label").textContent = `${it.k + 1}. ${it.label}`;
    li.querySelector(".label").insertAdjacentHTML("beforeend", `<small>${it.t0.toFixed(1)}</small>`);
    li.querySelector("code").textContent = it.cmd;
    li.addEventListener("click", () => seek(it.t0 + 1e-3));
    $("program").append(li); return li;
  });
  const active = document.querySelector(".filter button[aria-pressed='true']");
  if (active) programRows.forEach((li) => { li.hidden = active.dataset.act !== "all" && li.dataset.act !== active.dataset.act; });
}
document.querySelectorAll(".filter button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".filter button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  programRows.forEach((li) => { li.hidden = b.dataset.act !== "all" && li.dataset.act !== b.dataset.act; });
}));

// Timing: robot busy vs waiting (the cycle starts only after the first belt index).
function renderGantt() {
  const W = 330, rowH = 22, top = 8, left = 46, H = top + rowH * 2 + 24;
  const x = (t) => left + (t / SCH.DURATION) * (W - left - 6);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Busy and waiting time">`;
  const rows = [
    ["ROBOT", SCH.segs.filter((s) => s.act !== "grip" && s.act !== "release")],
    ["GRIP", SCH.segs.filter((s) => s.act === "grip" || s.act === "release")],
  ];
  rows.forEach(([name, list], r) => {
    const y = top + r * rowH;
    svg += `<text x="0" y="${y + 14}">${name}</text>`;
    svg += `<rect x="${left}" y="${y + 3}" width="${W - left - 6}" height="${rowH - 8}" rx="3" fill="${css("--panel-2")}"/>`;
    for (const s of list) svg += `<rect x="${x(s.t0).toFixed(1)}" y="${y + 3}" width="${Math.max(0.6, x(s.t1) - x(s.t0)).toFixed(1)}" height="${rowH - 8}" fill="${css("--robot")}" opacity="${s.act === "grip" || s.act === "release" ? 0.55 : 0.9}"/>`;
  });
  for (let t = 0; t <= SCH.DURATION; t += 10) svg += `<text x="${x(t).toFixed(1)}" y="${H - 6}" text-anchor="middle">${t}</text>`;
  svg += `</svg>`;
  const busy = SCH.segs.reduce((n, s) => n + s.t1 - s.t0, 0);
  const picks = SCH.parts.length;
  $("gantt").innerHTML = svg + `<div class="legend"><i style="background:${css("--robot")}"></i><span>Robot busy</span><span class="n">${busy.toFixed(1)} s</span><span class="n">${(busy / SCH.DURATION * 100).toFixed(0)} %</span></div><div class="note"><b>One part per cycle of the belt index.</b> Per part: <b>${(SCH.DURATION / picks).toFixed(2)} s</b>. The first ${SCH.beltIndex.toFixed(2)} s are belt indexing only.</div>`;
}

// Joints q1 / q2 against [0, 180] deg limits.
const jointDefs = [
  { label: "q₁ (A₁)", lo: RB.lim[0], hi: RB.lim[1] },
  { label: "q₂ (A₂)", lo: RB.lim[0], hi: RB.lim[1] },
];
const jointRows = jointDefs.map((j) => {
  const row = document.createElement("div"); row.className = "joint";
  row.innerHTML = `<span>${j.label}</span><div class="track robot"><i></i></div><span class="v">0</span>`;
  $("joints").append(row);
  return { ...j, dot: row.querySelector("i"), track: row.querySelector(".track"), v: row.querySelector(".v") };
});
function showJoints(q) {
  if (!q) return;
  jointRows.forEach((r, i) => {
    const v = q[i] * DEG, f = (v - r.lo) / (r.hi - r.lo);
    r.dot.style.left = `${clamp(f, 0, 1) * 100}%`;
    r.v.textContent = `${v.toFixed(1)}°`;
    r.track.classList.toggle("near", f < 0.04 || f > 0.96);
  });
}

// Tray map (3 x 2 nests, filled as parts are released).
const trayCells = [];
for (let r = 0; r < TRAY.rows; r++) for (let c = 0; c < TRAY.cols; c++) {
  const d = document.createElement("div");
  $(r ? "tray-row1" : "tray-row0").append(d);
  trayCells.push(d);
}
let lastTraySig = "";
function drawTrayMap(t) {
  const filled = SCH.parts.filter((p) => t >= p.track.at(-1).t1).length;
  const sig = String(filled);
  if (sig === lastTraySig) return;
  lastTraySig = sig;
  trayCells.forEach((d, n) => d.classList.toggle("full", n < filled));
  $("tray-n").textContent = `${filled} / ${SCH.parts.length}`;
  $("tray-note").textContent = filled === SCH.parts.length ? "Tray full — cycle complete." : `${filled} of ${SCH.parts.length} nests filled.`;
}

// Report.
function renderReport() {
  const rows = [
    ["Cycle time", `${SCH.DURATION.toFixed(1)} s`],
    ["Parts placed", `${SCH.parts.length} in ${TRAY.cols} × ${TRAY.rows} tray`],
    ["Throughput", `${(60 * SCH.parts.length / SCH.DURATION).toFixed(1)} /min`],
    ["Reach (L₁ + L₂)", `${RB.L1 + RB.L2} mm · dead zone |L₁ − L₂| = ${Math.abs(RB.L1 - RB.L2)} mm`],
    ["Base A₁ ↔ A₂", `${RB.A[1][0] - RB.A[0][0]} mm`],
    ["Home pose", `${(qHome[0] * DEG).toFixed(1)}° / ${(qHome[1] * DEG).toFixed(1)}° → E(${RB.home[0]}, ${RB.home[1]}) mm`],
    ["IK over the cycle", SCH.ikFail ? `<span class="warn">${SCH.ikFail} unreachable samples</span>` : `<span class="ok">all ${SCH.samples.length} samples reachable</span>`],
    ["Max FK(IK) error", `${SCH.maxErr.toExponential(2)} mm`],
    ["Min. distance to A₁/A₂", `${SCH.minClear.m.toFixed(1)} mm at ${SCH.minClear.at.toFixed(1)} s`],
    ["Deck / robot plane", `324 / ${LAYOUT.robot.zProx * 1000} mm`],
    ["Belt top / tray top", `${LAYOUT.belt.top * 1000} / ${LAYOUT.tray.top * 1000} mm`],
  ];
  $("report").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
}
$("copy-csv").addEventListener("click", () => {
  const head = ["t_s", "q1_deg", "q2_deg", "E_x_mm", "E_y_mm", "fk_err_mm"].join(",");
  const rows = SCH.samples.map((s) => [s.t.toFixed(2), s.q ? (s.q[0] * DEG).toFixed(2) : "", s.q ? (s.q[1] * DEG).toFixed(2) : "", s.E ? s.E[0].toFixed(1) : "", s.E ? s.E[1].toFixed(1) : "", s.err === Infinity ? "" : s.err.toExponential(2)].join(","));
  const text = [head, ...rows].join("\n");
  const done = (ok) => { $("copy-note").textContent = ok ? `Copied ${rows.length} rows. Paste into a spreadsheet.` : "The browser refused the clipboard. The CSV was printed to the console instead."; };
  navigator.clipboard.writeText(text).then(() => done(true), () => { console.log(text); done(false); });
});

// Timeline lanes: robot segments, colour by action.
const lanes = $("lanes");
function drawLanes() {
  const w = lanes.clientWidth, h = lanes.clientHeight; if (!w) return;
  const dpr = Math.min(devicePixelRatio, 2); lanes.width = w * dpr; lanes.height = h * dpr;
  const g = lanes.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
  const y = 8, hh = 20;
  g.fillStyle = css("--line"); g.fillRect(0, y, w, hh);
  for (const s of SCH.segs) {
    g.fillStyle = css(s.act === "grip" || s.act === "release" ? "--accent" : "--robot");
    g.globalAlpha = s.act === "lift" ? 0.6 : 0.9;
    g.fillRect((s.t0 / SCH.DURATION) * w, y, Math.max(1, ((s.t1 - s.t0) / SCH.DURATION) * w), hh);
  }
  g.globalAlpha = 1;
}
$("clock-total").textContent = SCH.DURATION.toFixed(1);
$("timeline").setAttribute("aria-valuemax", SCH.DURATION.toFixed(1));

// Jog (manual mode): q1/q2 sliders + grip toggle, IK-checked live.
const jog = { q: [...qHome], grip: false };
const jogDefs = [0, 1].map((i) => ({
  id: `q${i + 1}`, label: `q${i + 1}`, min: RB.lim[0], max: RB.lim[1], step: 0.1, unit: "°",
  get: () => jog.q[i] * DEG, set: (v) => { jog.q[i] = v * RAD; },
}));
const jogRows = jogDefs.map((d) => {
  const row = document.createElement("div"); row.className = "jog-row robot";
  row.innerHTML = `<label for="jog-${d.id}">${d.label}</label><input type="range" id="jog-${d.id}" min="${d.min}" max="${d.max}" step="${d.step}"><input type="number" id="jog-${d.id}-n" min="${d.min}" max="${d.max}" step="${d.step}" aria-label="${d.label} ${d.unit}">`;
  $("jog").append(row);
  const range = row.querySelector('input[type="range"]'), num = row.querySelector('input[type="number"]');
  const apply = (v) => { d.set(clamp(Number(v), d.min, d.max)); syncJog(); };
  range.addEventListener("input", () => apply(range.value));
  num.addEventListener("change", () => apply(num.value));
  return { d, range, num };
});
$("jog").insertAdjacentHTML("beforeend", `<div class="jog-check"><label><input type="checkbox" id="jog-grip"> Gripper closed</label></div>`);
$("jog-grip").addEventListener("change", (e) => { jog.grip = e.target.checked; });
function syncJog() {
  for (const r of jogRows) { const v = r.d.get(); r.range.value = v; r.num.value = Number(v.toFixed(1)); }
  $("jog-grip").checked = jog.grip;
}
$("jog-home").addEventListener("click", () => { jog.q = [...qHome]; jog.grip = false; syncJog(); });
$("jog-copy").addEventListener("click", () => {
  const s = SCH.samples.find((x) => x.t <= time) || SCH.samples[0];
  if (s && s.q) { jog.q = [...s.q]; jog.grip = gripAt(time) > 0.5; syncJog(); }
});
syncJog();

// Belt what-if.
const baselineCycle = SCH.DURATION;
let beltCurve = null, beltTimer = 0;
function snapBelt(v) {
  const x = clamp(Number(v), BELT.min, BELT.max);
  if (!Number.isFinite(x)) return BELT.index0;
  return Math.round((BELT.min + Math.round((x - BELT.min) / BELT.step) * BELT.step) * 1000) / 1000;
}
function setBeltInputs(v) { $("belt-index").value = String(v); $("belt-index-n").value = Number(v).toFixed(2); }
function ensureBeltCurve() {
  if (beltCurve) return;
  beltCurve = [];
  const n = Math.round((BELT.max - BELT.min) / BELT.step);
  for (let i = 0; i <= n; i++) beltCurve.push(cycleFor(Math.round((BELT.min + i * BELT.step) * 1000) / 1000));
}
function drawWhatIf() {
  if ($("whatif-card").hidden && !beltCurve) return;
  ensureBeltCurve();
  const rows = [
    ["Index time", `${SCH.beltIndex.toFixed(2)} s`],
    ["Cycle", `${SCH.DURATION.toFixed(2)} s (${SCH.DURATION - baselineCycle >= 0 ? "+" : ""}${(SCH.DURATION - baselineCycle).toFixed(2)} s vs 0.70 s)`],
    ["Parts per hour", `${Math.round(3600 * SCH.parts.length / SCH.DURATION)}`],
    ["IK fails", `${SCH.ikFail} / ${SCH.samples.length}`],
    ["Min. distance to A₁/A₂", `${SCH.minClear.m.toFixed(1)} mm`],
  ];
  $("whatif-kv").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  const W = 330, H = 120, left = 38, right = 10, top = 10, bottom = 22;
  const ys = beltCurve.map((p) => p.DURATION);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const xOf = (t) => left + ((t - BELT.min) / (BELT.max - BELT.min)) * (W - left - right);
  const yOf = (d) => top + (1 - (d - y0) / (y1 - y0 || 1)) * (H - top - bottom);
  const line = beltCurve.map((p, i) => `${i ? "L" : "M"}${xOf(p.beltIndex).toFixed(1)},${yOf(p.DURATION).toFixed(1)}`).join(" ");
  const cx = xOf(SCH.beltIndex), cy = yOf(SCH.DURATION);
  $("whatif-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cycle time against belt index time">
    <line x1="${left}" y1="${top}" x2="${left}" y2="${H - bottom}" stroke="${css("--line")}"/>
    <line x1="${left}" y1="${H - bottom}" x2="${W - right}" y2="${H - bottom}" stroke="${css("--line")}"/>
    <path d="${line}" fill="none" stroke="${css("--accent")}" stroke-width="2"/>
    <line x1="${cx.toFixed(1)}" y1="${top}" x2="${cx.toFixed(1)}" y2="${H - bottom}" stroke="${css("--ink")}" stroke-dasharray="3 3"/>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.5" fill="${css("--accent")}"/>
    <text x="${left}" y="${top + 9}">${y1.toFixed(0)} s</text>
    <text x="${left}" y="${H - bottom - 3}">${y0.toFixed(0)} s</text>
    <text x="${left}" y="${H - 6}">${BELT.min.toFixed(2)}</text>
    <text x="${W - right}" y="${H - 6}" text-anchor="end">${BELT.max.toFixed(2)} s</text>
  </svg>`;
}
function refreshModel(v) {
  SCH = cycleFor(snapBelt(v));
  buildProgram(); renderGantt(); drawLanes(); renderReport(); buildPath(SCH.samples);
  $("clock-total").textContent = SCH.DURATION.toFixed(1);
  $("timeline").setAttribute("aria-valuemax", SCH.DURATION.toFixed(1));
  buildPartMeshes();
  time = 0; lastSeg = null; lastTraySig = "";
  setBeltInputs(SCH.beltIndex);
  drawWhatIf();
}
function queueBelt(raw) {
  const v = snapBelt(raw);
  setBeltInputs(v);
  clearTimeout(beltTimer);
  beltTimer = setTimeout(() => refreshModel(v), 150);
}
$("belt-index").addEventListener("input", () => queueBelt($("belt-index").value));
$("belt-index-n").addEventListener("change", () => queueBelt($("belt-index-n").value));
$("belt-reset").addEventListener("click", () => { clearTimeout(beltTimer); refreshModel(BELT.index0); });
$("guards").addEventListener("change", (e) => { guardPanels.visible = e.target.checked; });

// FabKit components table.
const FK = [
  ["nema_stepper_motor", "Stepper motor NEMA 17 (small)", "×2, A₁/A₂"],
  ["kit_planetary_gearbox", "Planetary gearbox f42 (small)", "×2"],
  ["kit_extrude_profile", "Extruded profile 40×40, L=300", "frame ×4"],
  ["kit_levelling_foot", "Levelling foot, pad Ø60", "×4"],
  ["kit_pneumatic_gripper_parallel", "Parallel gripper size16 (small)", "×1"],
  ["kit_vacuum_cup", "Vacuum cup d30 (small)", "×1"],
  ["kit_plate_profile", "Plate profile t=8", "proximal/distal links"],
  ["kit_pin", "Pin r=4 (default)", "×5 joints"],
  ["kit_plc_rack", "PLC rack, 8 slots (default)", "×1"],
  ["kit_inductive_proximity_sensor", "Proximity sensor M12", "HOME/LIM ×2"],
  ["kit_photoelectric_sensor_limit_switch", "Photoelectric sensor", "belt pick ×1"],
  ["kit_socket_cap_screw", "Socket cap screw M6", "fasteners"],
];
$("fk").innerHTML = FK.map((r) => `<tr><td><code>${r[0]}</code></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("");
