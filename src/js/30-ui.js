const FK = [
  ["nema_stepper_motor", "Stepper motor NEMA 17 (small)", "×2, A₁/A₂"], ["kit_planetary_gearbox", "Planetary gearbox f42 (small)", "×2"],
  ["kit_extrude_profile", "Extruded profile 40×40, L=300", "frame ×4"], ["kit_levelling_foot", "Levelling foot, pad Ø60", "×4"],
  ["kit_pneumatic_gripper_parallel", "Parallel gripper size16 (small)", "×1"], ["kit_vacuum_cup", "Vacuum cup d30 (small)", "×1"],
  ["kit_plate_profile", "Plate profile t=8", "proximal/distal links"], ["kit_pin", "Pin r=4 (default)", "×5 joints"],
  ["kit_plc_rack", "PLC rack, 8 slots (default)", "×1"], ["kit_inductive_proximity_sensor", "Proximity sensor M12", "HOME/LIM ×2"],
  ["kit_photoelectric_sensor_limit_switch", "Photoelectric sensor", "belt pick ×1"], ["kit_socket_cap_screw", "Socket cap screw M6", "fasteners"]];
$("fk").innerHTML = FK.map((r) => `<tr><td><code>${r[0]}</code></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("");
let M = rebuild(0.7), playing = false, elapsed = 0;
function render() { const w = $("stage").clientWidth, h = $("stage").clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.render(scene, camera); }
function tick() { requestAnimationFrame(tick); if (playing) { elapsed = (elapsed + 1 / 60) % (M.DURATION + 1); } const s = [...M.samples].reverse().find((x) => elapsed >= x.t) || M.samples.at(-1); if (s?.q) pose(s.q, elapsed); $("t").textContent = elapsed.toFixed(2) + " s"; render(); }
$("play").onclick = () => { playing = !playing; $("play").textContent = playing ? "⏸ Pause" : "▶ Run cycle"; };
$("reset").onclick = () => { elapsed = 0; playing = false; $("play").textContent = "▶ Run cycle"; };
$("index").oninput = (e) => { const v = +e.target.value; $("indexVal").textContent = v.toFixed(2); const f = cycleFor(v); $("forecast").textContent = f.DURATION.toFixed(2) + " s · " + f.parts.length + " parts · IK fails: " + f.ikFail; M = f; elapsed = 0; };
$("index").dispatchEvent(new Event("input"));
$("status").innerHTML = `<div class="kv"><span>Duration</span><b id="stDur"></b></div><div class="kv"><span>IK fails / samples</span><b id="stIk"></b></div><div class="kv"><span>Max FK(IK) error</span><b id="stErr"></b></div><div class="kv"><span>Home q₁/q₂</span><b>${(qHome[0] * 180 / Math.PI).toFixed(1)}° / ${(qHome[1] * 180 / Math.PI).toFixed(1)}°</b></div>`;
setInterval(() => { $("stDur").textContent = M.DURATION.toFixed(2) + " s"; $("stIk").textContent = M.ikFail + " / " + M.samples.length; $("stErr").textContent = M.maxErr.toExponential(2) + " mm"; }, 200);
tick();
