// Five-bar robot: stepper + planetary gearbox at A1/A2, proximal plates (L1), distal plates (L2), gripper.
const robotGroup = new THREE.Group(); scene.add(robotGroup);
const L1 = RB.L1 * MM, L2 = RB.L2 * MM;
const zProx = LAYOUT.robot.zProx, zDist = LAYOUT.robot.zDist;

// Drives: nema_stepper_motor N17 under kit_planetary_gearbox f42, rotary encoder disc on top.
for (const [ax, ay] of RB.A) {
  const x = ax * MM, y = ay * MM;
  const motor = cylZ(0.021, 0.034, M.motorBlack, x, y, ZTOP + 0.017, 32, robotGroup);
  motor.castShadow = true;
  const gear = cylZ(0.03, 0.02, M.gearboxSilver, x, y, ZTOP + 0.034 + 0.01, 32, robotGroup);
  gear.castShadow = true;
  const encoder = cylZ(0.016, 0.004, M.aluBlasted, x, y, ZTOP + 0.056, 32, robotGroup);
  encoder.castShadow = true;
  cylZ(0.004, 0.03, M.steel, x, y, ZTOP + 0.06, 16, robotGroup);
  // home / limit sensor posts beside each base
  const post = cylZ(0.005, 0.05, M.steel, x + 0.045, y + 0.03, ZTOP + 0.025, 16, robotGroup);
  const tip = cylZ(0.004, 0.008, M.sensor, x + 0.045, y + 0.03, ZTOP + 0.052, 16, robotGroup);
}

// Proximal links: stadium plates pivoting about A1/A2.
function makeLink(len, halfW, thick, material) {
  const g = new THREE.Group(); robotGroup.add(g);
  const plate = stadiumPlate(len, halfW, -thick / 2, thick / 2, material, g);
  plate.castShadow = true;
  cylZ(halfW * 0.75, thick + 0.006, M.steel, 0, 0, 0, 24, g);
  cylZ(halfW * 0.75, thick + 0.006, M.steel, len, 0, 0, 24, g);
  cylZ(0.005, thick + 0.012, M.chrome, 0, 0, 0, 16, g);
  cylZ(0.005, thick + 0.012, M.chrome, len, 0, 0, 16, g);
  return g;
}
const prox = [makeLink(L1, 0.012, 0.010, M.linkBlue), makeLink(L1, 0.012, 0.010, M.linkBlue)];
const dist = [makeLink(L2, 0.009, 0.008, M.linkGreen), makeLink(L2, 0.009, 0.008, M.linkGreen)];
prox.forEach((g, i) => { g.position.set(RB.A[i][0] * MM, RB.A[i][1] * MM, zProx); });
dist.forEach((g) => { g.position.z = zDist; });

// Gripper: mount, stem, two fingers and a vacuum cup; fingers open/close with `grip` (0..1).
const gripper = new THREE.Group(); robotGroup.add(gripper);
{
  rbox(0.03, 0.018, 0.012, 0.002, M.gripperBlue, 0, 0, 0.012, gripper);
  cylZ(0.008, 0.03, M.steel, 0, 0, -0.012, 20, gripper);
  cylZ(0.016, 0.01, M.gripperDark, 0, 0, -0.03, 24, gripper); // vacuum cup
}
const fingers = [];
for (const sg of [-1, 1]) {
  const f = new THREE.Group(); gripper.add(f);
  rbox(0.006, 0.008, 0.028, 0.0015, M.gripperDark, 0, 0, -0.016, f);
  f.position.set(0, sg * 0.014, 0);
  fingers.push(f);
}
function setGrip(grip) {
  const gap = 0.014 + (1 - grip) * 0.008; // closed 14 mm, open 22 mm
  fingers.forEach((f, i) => { f.position.y = (i ? 1 : -1) * gap; });
}

function poseRobot(q, grip = 0) {
  const { B, E } = fkE(q);
  if (!E) return false;
  prox.forEach((g, i) => { g.rotation.z = q[i]; });
  dist.forEach((g, i) => {
    g.position.x = B[i][0] * MM;
    g.position.y = B[i][1] * MM;
    g.rotation.z = Math.atan2(E[1] - B[i][1], E[0] - B[i][0]);
  });
  gripper.position.set(E[0] * MM, E[1] * MM, LAYOUT.robot.zGrip);
  setGrip(clamp(grip, 0, 1));
  return true;
}
poseRobot(qHome, 0);
