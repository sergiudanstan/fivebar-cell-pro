// Infeed belt along x at y = -110 mm (metres, z up). Rollers are turned hardware with 0.5 mm edge breaks.
const B = LAYOUT.belt;
const beltLen = B.x1 - B.x0;
function beltCylinder(r, length, material, parent = scene) {
  const b = Math.min(0.0005, length / 4, r / 4);
  return lathe([[0, -length / 2], [r - b, -length / 2], [r, -length / 2 + b],
    [r, length / 2 - b], [r - b, length / 2], [0, length / 2]], material, parent);
}
const beltGroup = new THREE.Group(); scene.add(beltGroup);
for (const sg of [-1, 1]) {
  rbox(beltLen + 0.036, 0.012, 0.05, 0.002, M.stainlessBrushed, (B.x0 + B.x1) / 2, B.y + sg * (B.w / 2 + 0.008), B.top - 0.025, beltGroup);
  rbox(beltLen - 0.02, 0.008, 0.012, 0.002, M.stainlessBrushed, (B.x0 + B.x1) / 2, B.y + sg * 0.038, B.top + 0.012, beltGroup);
  rbox(beltLen - 0.02, 0.004, 0.008, 0.0015, M.whitePOM, (B.x0 + B.x1) / 2, B.y + sg * 0.035, B.top + 0.013, beltGroup);
}
const beltTex = stripeTexture("#f4f5f2", "#b7c2bc", beltLen / 0.12);
const beltSurfaceMat = M.beltPU.clone();
beltSurfaceMat.map = beltTex;
const beltSurface = rbox(beltLen, B.w, 0.004, 0.001, beltSurfaceMat, (B.x0 + B.x1) / 2, B.y, B.top - 0.002, beltGroup);
beltSurface.castShadow = false;
// Rollers every 60 mm, axis along y.
for (let x = B.x0 + 0.03; x <= B.x1 - 0.01; x += 0.06) {
  const r = beltCylinder(0.009, B.w + 0.004, M.steel, beltGroup);
  r.rotation.x = Math.PI / 2; // lathe axis is z; turn it to y
  r.position.set(x, B.y, B.top - 0.011);
}
// Support legs (40x40, on the floor in front of the deck) under both ends of the frame.
for (const x of [-0.30, 0.08]) {
  rbox(LAYOUT.foot, LAYOUT.foot, 0.012, 0.003, M.aluDark, x, B.y, 0.006, beltGroup);
  profileBeam(V(x, B.y, 0.012), V(x, B.y, B.top - 0.025), beltGroup);
}
// End pulleys + sensor post at the pick point.
for (const x of [B.x0 + 0.015, B.x1 - 0.015]) {
  const p = beltCylinder(0.016, B.w + 0.012, M.blackRubber, beltGroup);
  p.rotation.x = Math.PI / 2; p.position.set(x, B.y, B.top - 0.012);
}
{
  // Sensor post stands on the front rail, head pointing at the pick point.
  const px = PICK[0] * MM - 0.035, py = B.y - B.w / 2 - 0.008;
  const post = beltCylinder(0.006, 0.05, M.steel, beltGroup);
  post.position.set(px, py, B.top + 0.025);
  const tip = beltCylinder(0.004, 0.016, M.sensor, beltGroup);
  tip.rotation.x = Math.PI / 2; // axis along y, toward the belt
  tip.position.set(px, B.y - B.w / 2 - 0.002, B.top + 0.045);
}
