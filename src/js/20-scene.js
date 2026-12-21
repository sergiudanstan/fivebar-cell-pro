import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const $ = (id) => document.getElementById(id);
const mm = 0.001; // model units are mm, scene in metres
const mat = (c, r = 0.6, m = 0.2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w * mm, h * mm, d * mm), m); o.position.set(x * mm, y * mm, z * mm); return o; };
const cyl = (dia, h, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(dia / 2 * mm, dia / 2 * mm, h * mm, 24), m); o.position.set(x * mm, y * mm, z * mm); return o; };
const renderer = new THREE.WebGLRenderer({ canvas: $("view"), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xece8e4);
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 10); camera.position.set(680 * mm, -830 * mm, 720 * mm);
new OrbitControls(camera, renderer.domElement).target.set(0, 0, 170 * mm);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6e, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(300, -200, 600); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), mat(0xcfc8c0, 0.95, 0)); scene.add(floor); // PlaneGeometry already lies in XY, facing +Z (our up axis)
// Frame (kit_extrude_profile 40x40, legs 300 mm) + feet (kit_levelling_foot pads 120x120)
const alu = mat(0xb9c0c6, 0.4, 0.7), dark = mat(0x3a3f44, 0.6, 0.4), orange = mat(0xe07a1f, 0.5, 0.3), green = mat(0x2e9e6b, 0.5, 0.3), blue = mat(0x2f6fd0, 0.5, 0.3);
for (const [x, y] of [[-170, -90], [170, -90], [-170, 90], [170, 90]]) { scene.add(box(120, 120, 12, dark, x, y, 6)); scene.add(box(40, 40, 300, alu, x, y, 162)); }
scene.add(box(400, 240, 12, alu, 0, 0, 318)); // base plate P01, top z=324
// Belt (infeed, y=-110) and tray
const belt = box(420, 60, 18, mat(0x555b61, 0.8, 0.1), -40, -110, 333); scene.add(belt);
scene.add(box(190, 130, 16, mat(0x7a6a55, 0.8, 0.1), TRAY.cx, TRAY.cy, 332));
for (let r = 0; r < TRAY.rows; r++) for (let c = 0; c < TRAY.cols; c++) scene.add(cyl(34, 8, mat(0xd8cfc2), TRAY.cx + (c - 1) * TRAY.dx, TRAY.cy + (r - 0.5) * TRAY.dy, 344));
// Drives: nema_stepper_motor n17 + kit_planetary_gearbox f42 at A1/A2
const motors = RB.A.map(([x]) => { const g = new THREE.Group(); g.add(cyl(42, 34, dark, 0, 0, 341)); g.add(cyl(60, 20, alu, 0, 0, 368)); g.position.set(x * mm, 0, 0); scene.add(g); return g; });
// Links (kit_plate_profile plates), rebuilt as cylinders between joint points each frame
function link(a, b, dia, m, z) { const o = cyl(dia, 1, m); const A = new THREE.Vector3(a[0] * mm, a[1] * mm, z * mm), B = new THREE.Vector3(b[0] * mm, b[1] * mm, z * mm); o.scale.set(1, A.distanceTo(B) / mm, 1); o.position.copy(A).lerp(B, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); scene.add(o); return o; }
const links = []; const pins = [];
const parts3d = []; for (let k = 0; k < 6; k++) { const p = cyl(28, 14, orange, -230, PICK[1], 350); p.visible = false; scene.add(p); parts3d.push(p); }
const gripper = new THREE.Group(); gripper.add(box(30, 16, 26, blue, 0, 0, 0)); gripper.add(cyl(30, 14, mat(0x222222, 0.9, 0), 0, 0, -20)); scene.add(gripper);
scene.add(box(50, 30, 30, dark, 210, 110, 339)); // kit_plc_rack (side cabinet on plate)
function pose(q, t) {
  const { B, E } = fkE(q); if (!E) return;
  links.forEach((o) => scene.remove(o)); links.length = 0;
  pins.forEach((o) => scene.remove(o)); pins.length = 0;
  links.push(link(RB.A[0], B[0], 12, blue, 340), link(RB.A[1], B[1], 12, blue, 340), link(B[0], E, 10, green, 352), link(B[1], E, 10, green, 352));
  for (const p of [...RB.A, ...B, E]) pins.push(cyl(8, 40, mat(0xdddddd, 0.3, 0.9), p[0], p[1], 352));
  gripper.position.set(E[0] * mm, E[1] * mm, (RB.zTop - RB.stroke + 0) * mm);
  parts3d.forEach((p, k) => { const s = M.parts[k]; if (!s) return; const placed = t >= s.track.at(-1).t1; const held = t >= s.track[1].t0 && t <= s.track[4].t1; p.visible = true; p.position.set((held ? E[0] : placed ? s.nest[0] : -230 + ((t * 30) % 90)) * mm, (held ? E[1] : placed ? s.nest[1] : PICK[1]) * mm, 350 * mm); });
  $("q1").textContent = (q[0] * 180 / Math.PI).toFixed(1) + "°"; $("q2").textContent = (q[1] * 180 / Math.PI).toFixed(1) + "°";
  $("grip").textContent = M.segs.some((s) => t >= s.t0 && t <= s.t1 && (s.act === "grip" || s.act === "place")) ? "closed" : "open";
}
