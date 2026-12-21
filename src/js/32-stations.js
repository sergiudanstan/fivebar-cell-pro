// Tray with six nests (3 x 2), highlighted by the current destination ring.
// The tray overhangs the deck on the +x side, so a pair of 40x40 legs on the floor carries it at deck height.
const trayGroup = new THREE.Group(); scene.add(trayGroup);
for (const y of [LAYOUT.tray.y - 0.045, LAYOUT.tray.y + 0.045]) {
  rbox(LAYOUT.foot, LAYOUT.foot, 0.012, 0.003, M.aluDark, 0.26, y, 0.006, trayGroup);
  profileBeam(V(0.26, y, 0.012), V(0.26, y, LAYOUT.tray.top - 0.016), trayGroup);
}
rbox(LAYOUT.tray.w, LAYOUT.tray.d, 0.016, 0.003, M.trayWood, LAYOUT.tray.x, LAYOUT.tray.y, LAYOUT.tray.top - 0.008, trayGroup);
const nestSeat = (x, y) => {
  // 3 mm conical locating rim above the seating plane; total block height 12 mm.
  const seat = lathe([[0, -0.009], [0.029, -0.009], [0.03, -0.008], [0.03, 0.002], [0.029, 0.003], [0.019, 0.003], [0.015, 0], [0, 0]], M.nestPOM, trayGroup);
  seat.position.set(x, y, LAYOUT.tray.top);
  const post = cylZ(0.005, 0.012, M.stainlessBrushed, x - 0.045, y, LAYOUT.tray.top + 0.004, 20, trayGroup);
  const sensor = cylZ(0.004, 0.01, M.sensor, x - 0.04, y, LAYOUT.tray.top + 0.006, 16, trayGroup);
  sensor.rotation.x = 0; // axis stays z; sensor faces down from the post
  return seat;
};
const nestRings = [];
for (let r = 0; r < TRAY.rows; r++) for (let c = 0; c < TRAY.cols; c++) {
  const x = (TRAY.cx + (c - 1) * TRAY.dx) * MM, y = (TRAY.cy + (r - 0.5) * TRAY.dy) * MM;
  nestSeat(x, y);
  const ringMat = M.ring.clone();
  const ring = mesh(new THREE.TorusGeometry(0.022, 0.0025, 10, 32), ringMat, trayGroup);
  ring.position.set(x, y, LAYOUT.tray.top + 0.004); // torus lies in XY: horizontal on the deck
  ring.castShadow = false;
  nestRings.push(ringMat);
}
