// Floor, base plate, 40x40 legs, guard frame, stack light, HMI and PLC cabinet. Metres, z up.
// Polycarbonate sits >= 2 mm off the rails; seals stop 1 mm short of the metal (no coplanar faces).
const G = LAYOUT.guard;
const floorMat = M.floor;
const floor = mesh(new THREE.PlaneGeometry(14, 14), floorMat);
floor.position.z = LAYOUT.floor;
floor.castShadow = false;
floor.receiveShadow = true;
function toneFloor() {
  const dark = themeIsDark();
  floorMat.color.set(dark ? 0x2a2b2c : 0xb9bcbd);
  floorMat.roughness = 0.55;
  floorMat.metalness = 0;
}
window.addEventListener("themechange", toneFloor);
toneFloor();

// Feet + 40x40 profile legs (300 mm) + base plate 400x240x12.
for (const x of LAYOUT.legs.x) for (const y of LAYOUT.legs.y) {
  rbox(LAYOUT.foot, LAYOUT.foot, 0.012, 0.003, M.aluDark, x, y, 0.006);
  cylZ(0.008, 0.012, M.steel, x, y, 0.018);
  profileBeam(V(x, y, LAYOUT.legs.z0), V(x, y, LAYOUT.legs.z1));
  // corner end caps on the deck face
  box(0.04, 0.04, 0.004, M.aluBlasted, x, y, ZTOP + 0.002);
}
const deck = rbox(LAYOUT.deck.x, LAYOUT.deck.y, LAYOUT.deck.t, 0.002, M.deck, 0, 0, LAYOUT.deck.z0 + LAYOUT.deck.t / 2);
deck.castShadow = true;
for (const x of LAYOUT.legs.x) for (const y of LAYOUT.legs.y) {
  addBolt(V(x, y, ZTOP), V(0, 0, 1));
  addBolt(V(x + 0.03, y, ZTOP), V(0, 0, 1));
}

// Guard: posts on the deck edges, polycarbonate on the back and both sides (front stays open).
const guardPanels = new THREE.Group(); scene.add(guardPanels);
for (const x of [G.x0, G.x1]) for (const y of [G.y0, G.y1]) {
  profileBeam(V(x, y, G.z0), V(x, y, G.z1), guardPanels);
}
// top rails
profileBeam(V(G.x0, G.y1, G.z1), V(G.x1, G.y1, G.z1), guardPanels);
profileBeam(V(G.x0, G.y0, G.z1), V(G.x1, G.y0, G.z1), guardPanels);
profileBeam(V(G.x0, G.y0, G.z1), V(G.x0, G.y1, G.z1), guardPanels);
profileBeam(V(G.x1, G.y0, G.z1), V(G.x1, G.y1, G.z1), guardPanels);
// panels (2 mm inside the posts)
const panelBack = mesh(new THREE.PlaneGeometry(G.x1 - G.x0 - 0.004, G.z1 - G.z0 - 0.04), M.pcClear, guardPanels);
panelBack.rotation.x = Math.PI / 2; // XY plane -> XZ plane, facing -y (front)
panelBack.position.set(0, G.y1 - 0.002, (G.z0 + G.z1) / 2);
const sealBack = rbox(G.x1 - G.x0 - 0.004, 0.002, 0.03, 0.001, M.sealBlack, 0, G.y1 - 0.002, G.z0 + 0.016, guardPanels);
sealBack.castShadow = false;
const tapeStripe = mesh(new THREE.PlaneGeometry(G.x1 - G.x0 - 0.004, 0.018), M.tape, guardPanels);
tapeStripe.rotation.x = Math.PI / 2;
tapeStripe.position.set(0, G.y1 - 0.003, G.z0 + 0.045);
for (const sx of [-1, 1]) {
  const panel = mesh(new THREE.PlaneGeometry(G.y1 - G.y0 - 0.004, G.z1 - G.z0 - 0.04), M.pcClear, guardPanels);
  panel.rotation.y = sx * Math.PI / 2;
  panel.position.set(sx * (G.x1 - 0.002), 0, (G.z0 + G.z1) / 2);
}
const guardLabel = labelPlane("FIVE-BAR CELL", 0.16, 0.03, { bg: "#f2c400", fg: "#151515" });
guardLabel.position.set(0, G.y1 - 0.004, G.z1 - 0.05);
guardLabel.rotation.x = Math.PI / 2; // normal -y (front), text up = +z, right = +x
guardPanels.add(guardLabel);

// Stack light on a pole at the back-right corner.
const stackLamps = {};
{
  const pole = cylZ(0.008, 0.26, M.steel, G.x1 - 0.02, G.y1 - 0.02, G.z1 + 0.13, 20);
  pole.castShadow = true;
  const defs = [["red", 0.20], ["amber", 0.15], ["green", 0.10]];
  for (const [name, dy] of defs) {
    const lamp = cylZ(0.02, 0.05, M[`lamp${name[0].toUpperCase() + name.slice(1)}`], G.x1 - 0.02, G.y1 - 0.02, G.z1 + 0.16 + dy, 24);
    stackLamps[name] = lamp.material;
  }
  const cap = cylZ(0.022, 0.012, M.blackPlastic, G.x1 - 0.02, G.y1 - 0.02, G.z1 + 0.16 + 0.235, 24);
  cap.castShadow = true;
}

// HMI on an articulated post at the front-left, screen painted every 0.5 s from the loop.
const hmiCanvas = document.createElement("canvas");
hmiCanvas.width = 512; hmiCanvas.height = 320;
const hmiScreen = {
  canvas: hmiCanvas,
  texture: new THREE.CanvasTexture(hmiCanvas),
};
hmiScreen.texture.colorSpace = THREE.SRGBColorSpace;
{
  rbox(LAYOUT.foot, LAYOUT.foot, 0.012, 0.003, M.aluDark, -0.32, -0.24, 0.006); // HMI pedestal stands on the floor, clear of the pick camera line
  const post = rod(0.012, M.aluDark); placeRod(post, V(-0.32, -0.24, 0.012), V(-0.30, -0.24, 0.52));
  const arm = rod(0.01, M.aluDark); placeRod(arm, V(-0.30, -0.24, 0.52), V(-0.26, -0.24, 0.56));
  const screenMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: 0.3, emissive: 0xffffff, emissiveMap: hmiScreen.texture, emissiveIntensity: 1 });
  const screen = rbox(0.18, 0.11, 0.012, 0.004, screenMat, -0.26, -0.24, 0.56);
  screen.rotation.x = Math.PI / 2 - 0.35; // face the front (-y)
  rbox(0.20, 0.13, 0.008, 0.004, M.blackPlastic, -0.26, -0.24, 0.548).rotation.x = Math.PI / 2 - 0.35;
  const estop = cylZ(0.014, 0.012, M.estopRed, -0.30, -0.24, 0.53, 20);
  cylZ(0.02, 0.008, M.estopYellow, -0.30, -0.24, 0.522, 20);
}

// PLC rack (kit_plc_rack, 8 slots) mounted on the deck at the back-left.
{
  const cab = rbox(0.09, 0.05, 0.035, 0.003, M.cabinet, -0.16, 0.085, ZTOP + 0.0175);
  const door = rbox(0.082, 0.002, 0.03, 0.002, M.aluBlasted, -0.16, 0.111, ZTOP + 0.0175);
  for (let i = 0; i < 8; i++) rbox(0.008, 0.002, 0.026, 0.001, M.blackPlastic, -0.195 + i * 0.01, 0.112, ZTOP + 0.0175);
  const duct = tubeAlong([[-0.16, 0.09, ZTOP + 0.035], [-0.14, 0.12, 0.45], [-0.10, 0.12, G.z1]], 0.008, M.duct, scene);
  duct.castShadow = true;
}
