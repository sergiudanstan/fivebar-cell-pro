// ================================================================ playback
const playIcon = $("play-icon");
function setPlaying(p) {
  playing = p;
  playIcon.innerHTML = p ? '<path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z"/>' : '<path d="M7 4.5v15l13-7.5z"/>';
  $("play").setAttribute("aria-label", p ? "Pause" : "Play");
}
function seek(t) { time = clamp(t, 0, SCH.DURATION); if (mode !== "program") setMode("program"); }
$("play").addEventListener("click", () => { if (mode !== "program") setMode("program"); if (!playing && time >= SCH.DURATION) time = 0; setPlaying(!playing); });
$("restart").addEventListener("click", () => { time = 0; });
document.querySelectorAll(".chips button").forEach((b) => b.addEventListener("click", () => {
  speed = Number(b.dataset.speed);
  document.querySelectorAll(".chips button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
}));
$("trail").addEventListener("change", (e) => { if (path) path.ghost.visible = path.live.visible = e.target.checked && mode === "program"; });
const tl = $("timeline");
let scrubbing = false;
const scrubTo = (e) => { const r = tl.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * SCH.DURATION); };
tl.addEventListener("pointerdown", (e) => { scrubbing = true; tl.setPointerCapture(e.pointerId); scrubTo(e); });
tl.addEventListener("pointermove", (e) => { if (scrubbing) scrubTo(e); });
tl.addEventListener("pointerup", () => { scrubbing = false; });
tl.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") seek(time + 0.5); if (e.key === "ArrowLeft") seek(time - 0.5); });
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); $("play").click(); }
});
function setMode(m) {
  mode = m;
  document.querySelectorAll(".mode-switch button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
  if (m === "manual") { setPlaying(false); $("jog-copy").click(); }
  if (path) path.ghost.visible = path.live.visible = $("trail").checked && m === "program";
  syncPanels();
}
document.querySelectorAll(".mode-switch button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

// ================================================================ per-frame state
function currentSeg(t) { return SCH.segs.find((s) => t >= s.t0 && t <= s.t1) || null; }
function showNow(s) {
  if (lastSeg === s) return; lastSeg = s;
  $("now-robot").textContent = s ? s.label : "Home";
  $("cmd-robot").textContent = s ? s.cmd || "" : "";
  $("now-belt").textContent = time < SCH.segs[0].t0 ? "Indexing part" : "Idle";
  $("cmd-belt").textContent = `index ${SCH.beltIndex.toFixed(2)} s`;
}
function placeParts(t, sample) {
  for (let k = 0; k < SCH.parts.length; k++) {
    const g = partMeshes[k];
    if (mode === "manual") { g.visible = false; continue; }
    const p = SCH.parts[k], grip = p.track.find((s) => s.act === "grip"), rel = p.track.find((s) => s.act === "release");
    g.visible = true; g.rotation.set(0, 0, 0);
    if (t < grip.t0) { // waiting on the belt upstream of the pick point
      g.position.set(B.x0 + 0.05 + k * 0.075, B.y, B.top);
    } else if (t < rel.t1) { // carried by the gripper
      g.position.set(sample.E[0] * MM, sample.E[1] * MM, LAYOUT.robot.zGrip - 0.038);
    } else { // placed in its nest
      g.position.set(p.nest[0] * MM, p.nest[1] * MM, LAYOUT.tray.top);
    }
  }
  partMeshes.slice(SCH.parts.length).forEach((g, i) => { g.visible = mode === "program"; g.position.set(B.x0 + 0.05 + i * 0.075, B.y, B.top); });
}
let lastStackState = "";
function setStack(state) {
  if (state === lastStackState) return;
  lastStackState = state;
  stackLamps.green.emissiveIntensity = state === "run" ? 1.5 : 0;
  stackLamps.amber.emissiveIntensity = state === "hold" ? 1.5 : 0;
  stackLamps.red.emissiveIntensity = state === "alarm" ? 1.5 : 0;
}
function update(dt) {
  if (mode === "program") {
    if (playing) {
      time += dt * speed;
      if (time >= SCH.DURATION) { if ($("loop").checked) time %= SCH.DURATION; else { time = SCH.DURATION; setPlaying(false); } }
    }
    const idx = clamp(Math.round(time * 10), 0, SCH.samples.length - 1);
    const sample = SCH.samples[idx];
    const seg = currentSeg(time);
    showNow(seg);
    if (sample.q) poseRobot(sample.q, gripAt(time));
    setPathProgress(idx);
    beltTex.offset.x = -time * 0.02;
    placeParts(time, sample);
    // highlight the nest the robot is about to fill
    const next = SCH.parts.find((p) => time < p.track.at(-1).t1);
    nestRings.forEach((m, n) => m.emissive.set(next && SCH.parts.indexOf(next) === n ? 0xffb020 : 0x000000));
    // program list highlight
    let firstActive = null;
    programRows.forEach((li, n) => {
      const it = programItems[n], active = time >= it.t0 && time < it.t1;
      if (active && !firstActive && !li.hidden) firstActive = li;
      li.classList.toggle("active", active); li.classList.toggle("done", time >= it.t1);
      li.querySelector(".fill").style.width = active ? `${((time - it.t0) / (it.t1 - it.t0)) * 100}%` : "0";
    });
    if (firstActive && playing) { const list = $("program"); list.scrollTop = firstActive.offsetTop - 40; }
    $("playhead").style.left = `${(time / SCH.DURATION) * 100}%`;
    $("clock-now").textContent = time.toFixed(1);
    $("live-sub").textContent = `${time.toFixed(1)} s`;
    $("s-clear").textContent = SCH.minClear.m.toFixed(0);
    $("s-clear-pair").textContent = `min. at ${SCH.minClear.at.toFixed(1)} s`;
    $("s-eff-x").textContent = sample.E ? sample.E[0].toFixed(0) : "–";
    $("s-eff-y").textContent = sample.E ? sample.E[1].toFixed(0) : "–";
    $("s-grip").textContent = gripAt(time) > 0.5 ? "Closed" : "Open";
    $("s-grip-mm").textContent = `${(14 + (1 - gripAt(time)) * 8).toFixed(0)} mm gap`;
    showJoints(sample.q);
    drawTrayMap(time);
    setStack(playing ? "run" : "hold");
    paintHmi(dt);
  } else {
    $("now-robot").textContent = "Jogging"; $("cmd-robot").textContent = `q1 ${jog.q[0].toFixed(1)}° · q2 ${jog.q[1].toFixed(1)}°`;
    $("now-belt").textContent = "Stopped"; $("cmd-belt").textContent = "";
    $("live-sub").textContent = "manual";
    poseRobot(jog.q, jog.grip ? 1 : 0);
    const e = fkE(jog.q);
    if (e.E) { $("s-eff-x").textContent = e.E[0].toFixed(0); $("s-eff-y").textContent = e.E[1].toFixed(0); }
    $("s-grip").textContent = jog.grip ? "Closed" : "Open";
    $("s-grip-mm").textContent = `${jog.grip ? 14 : 22} mm gap`;
    showJoints(jog.q);
    setStack("hold");
    paintHmi(dt);
  }
}
// ================================================================ HMI
let hmiAcc = 0.5;
function paintHmi(dt) {
  hmiAcc += dt;
  if (hmiAcc < 0.5) return;
  hmiAcc = 0;
  const c = hmiScreen.canvas, g = c.getContext("2d");
  g.fillStyle = "#14181e"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#8fd0c8"; g.font = "600 36px sans-serif"; g.fillText("FIVE-BAR CELL", 28, 58);
  const hold = !(mode === "program" && playing);
  g.fillStyle = hold ? "#e0b15a" : "#7ddea0"; g.font = "700 54px sans-serif"; g.fillText(hold ? "HOLD" : "RUN", 28, 130);
  g.fillStyle = "#d7dee6"; g.font = "500 28px sans-serif";
  const filled = SCH.parts.filter((p) => time >= p.track.at(-1).t1).length;
  [
    `Cycle   ${time.toFixed(1)} / ${SCH.DURATION.toFixed(1)} s`,
    `Tray    ${filled} / ${SCH.parts.length} nests`,
    `Index   ${SCH.beltIndex.toFixed(2)} s`,
    `Reach   L1 ${RB.L1} + L2 ${RB.L2} mm`,
  ].forEach((line, i) => g.fillText(line, 28, 190 + i * 44));
  hmiScreen.texture.needsUpdate = true;
}
// ================================================================ loop
const timer = new THREE.Timer();
timer.connect(document);
function frame() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.1);
  if (flight) {
    flight.t = Math.min(1, flight.t + dt / 0.8); const e = ease(flight.t);
    camera.position.lerpVectors(flight.fromP, flight.toP, e); controls.target.lerpVectors(flight.fromT, flight.toT, e);
    if (flight.t >= 1) flight = null;
  }
  update(dt);
  controls.update();
  renderFrame();
  requestAnimationFrame(frame);
}
buildProgram(); renderGantt(); renderReport(); buildPath(SCH.samples); buildPartMeshes(); drawLanes();
syncPanels(); resize(); applyTheme(); setPlaying(true);
window.pc = {
  get segs() { return SCH.segs; },
  get parts() { return SCH.parts; },
  get DURATION() { return SCH.DURATION; },
  get minClear() { return SCH.minClear; },
  get ikFail() { return SCH.ikFail; },
  get S() { return SCH.samples; },
  seek, pause: () => setPlaying(false), play: () => setPlaying(true), setView, setBelt: refreshModel,
  setCamera: (pos, target) => {
    flight = null;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
  },
};
window.pcReady = true;
requestAnimationFrame(frame);
