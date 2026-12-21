// Effector path (ghost + live prefix), camera views, theme painting.
function pathLine(points, colorVar) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points.flat()), 3));
  const ghost = new THREE.Line(g, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.22 }));
  const live = new THREE.Line(g.clone(), new THREE.LineBasicMaterial({}));
  scene.add(ghost, live);
  return { ghost, live, colorVar };
}
let path = null;
function buildPath(samples) {
  if (path) { scene.remove(path.ghost, path.live); path.ghost.geometry.dispose(); path.live.geometry.dispose(); }
  const pts = samples.filter((s) => s.E).map((s) => [s.E[0] * MM, s.E[1] * MM, LAYOUT.robot.zDist]);
  path = pathLine(pts, "--robot");
  path.live.geometry.setDrawRange(0, 0);
}
function setPathProgress(sampleIndex) {
  if (path) path.live.geometry.setDrawRange(0, Math.max(0, sampleIndex + 1));
}
function applyTheme() {
  const top = new THREE.Color(css("--scene-top")), bottom = new THREE.Color(css("--scene-bottom"));
  const c = document.createElement("canvas"); c.width = 2; c.height = 256;
  const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#" + top.getHexString()); gr.addColorStop(1, "#" + bottom.getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
  if (path) { const col = new THREE.Color(css(path.colorVar)); path.ghost.material.color.copy(col); path.live.material.color.copy(col); }
  toneFloor(); drawLanes(); renderGantt();
}
window.addEventListener("themechange", applyTheme);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

// Camera views (metres, z up; front is -y).
const views = {
  iso: { pos: V(0.86, -1.06, 0.92), target: V(0, 0, 0.26) },
  front: { pos: V(0, -1.75, 0.60), target: V(0, 0, 0.32) },
  side: { pos: V(1.75, 0, 0.60), target: V(0, 0, 0.32) },
  top: { pos: V(0, 0, 1.7), target: V(0, 0, 0.1) },
  robot: { pos: V(0.55, -0.48, 0.62), target: V(0, 0.02, 0.38) },
  pick: { pos: V(-0.16, -0.70, 0.55), target: V(-0.14, -0.15, 0.37) },
  tray: { pos: V(0.72, 0.22, 0.55), target: V(0.17, 0.05, 0.35) },
};
window.fbpViews = views;
let flight = null;
function setView(name) {
  const v = views[name]; if (!v) return;
  flight = { t: 0, fromP: camera.position.clone(), fromT: controls.target.clone(), toP: v.pos.clone(), toT: v.target.clone() };
  document.querySelectorAll(".views button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === name)));
}
camera.position.copy(views.iso.pos); controls.target.copy(views.iso.target);
document.querySelectorAll(".views button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
controls.addEventListener("start", () => { flight = null; document.querySelectorAll(".views button").forEach((b) => b.setAttribute("aria-pressed", "false")); });
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); drawLanes();
}
new ResizeObserver(resize).observe(viewport);
