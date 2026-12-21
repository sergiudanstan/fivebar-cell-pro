const mat = (color, roughness = 0.5, metalness = 0.1, extra = {}) => {
  const physical = extra.clearcoat > 0 || extra.transmission > 0 || extra.sheen > 0;
  return new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color, roughness, metalness, ...extra });
};
const phys = (color, roughness, metalness, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });

const M = {
  aluClear: mat(0xc9ccd0, 0.4, 1),
  steel: mat(0xd2d6db, 0.18, 1),
  blackPlastic: mat(0x151515, 0.65, 0),
  whitePOM: mat(0xf2f1ec, 0.5, 0),
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function procTex(w, h, seed, paint, { color = false, repeat = [1, 1] } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h);
  paint(img.data, w, h, mulberry32(seed));
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}
function put(data, i, r, g, b, a = 255) { data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a; }

const brushRough = procTex(512, 512, 7, (data, w, h, rnd) => {
  for (let y = 0; y < h; y++) {
    const line = 225 + Math.floor(rnd() * 30);
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(255, line + Math.floor((rnd() - 0.5) * 28)));
      put(data, (y * w + x) * 4, v, v, v);
    }
  }
}, { repeat: [4, 4] });
const beltFabric = procTex(256, 256, 21, (data, w, h, rnd) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const warp = (x % 4) < 2, weft = (y % 4) < 2;
    const base = warp === weft ? 236 : 214;
    const v = Math.max(0, Math.min(255, base + Math.floor((rnd() - 0.5) * 12)));
    put(data, (y * w + x) * 4, v, v, v - 1);
  }
}, { color: true, repeat: [8, 2] });
const epoxyMap = procTex(256, 256, 31, (data, w, h, rnd) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = rnd();
    const speck = n > 0.92 ? 40 : n < 0.04 ? -30 : Math.floor((rnd() - 0.5) * 16);
    const v = Math.max(0, Math.min(255, 232 + speck));
    put(data, (y * w + x) * 4, v, v, v);
  }
}, { color: true, repeat: [8, 8] });
const tapeMap = procTex(128, 128, 41, (data, w, h) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ((Math.floor((x + y) / 16) & 1) === 0) put(data, (y * w + x) * 4, 240, 196, 0);
    else put(data, (y * w + x) * 4, 18, 18, 18);
  }
}, { color: true, repeat: [2, 2] });
const ductRings = procTex(128, 32, 51, (data, w, h) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = (x % 10) < 2 ? 245 : 110;
    put(data, (y * w + x) * 4, v, v, v);
  }
}, { repeat: [8, 1] });

function floorIsDark() {
  const t = document.documentElement.dataset.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  return matchMedia("(prefers-color-scheme: dark)").matches;
}

Object.assign(M, {
  aluBlasted: phys(0xbfc3c7, 0.55, 1),
  aluDark: phys(0x1c1d1f, 0.45, 0.4),
  chrome: phys(0xeceef0, 0.08, 1),
  zinc: phys(0xa5a8a6, 0.5, 0.8),
  blackRubber: phys(0x151515, 0.85, 0),
  stainlessBrushed: phys(0xc8c6c2, 0.30, 1, { roughnessMap: brushRough }),
  deck: phys(0xc8c6c2, 0.30, 1, { roughnessMap: brushRough }),
  motorBlack: phys(0x18191b, 0.5, 0.25),
  gearboxSilver: phys(0xb8bcc0, 0.35, 0.9),
  linkBlue: phys(0x2f6fd0, 0.45, 0.15, { clearcoat: 0.3, clearcoatRoughness: 0.35 }),
  linkGreen: phys(0x2e9e6b, 0.45, 0.15, { clearcoat: 0.3, clearcoatRoughness: 0.35 }),
  partOrange: phys(0xe07a1f, 0.5, 0.05, { clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  trayWood: phys(0x7a6a55, 0.8, 0),
  beltPU: phys(0xf4f4f2, 0.8, 0, { map: beltFabric }),
  beltFrame: phys(0x555b61, 0.6, 0.6),
  pcClear: phys(0xffffff, 0.05, 0, {
    transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide,
    clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
  }),
  sealBlack: phys(0x111111, 0.8, 0),
  duct: phys(0x3a3d42, 0.6, 0.05, { bumpMap: ductRings, bumpScale: 0.45 }),
  floor: phys(floorIsDark() ? 0x2a2b2c : 0xb9bcbd, 0.55, 0, { map: epoxyMap }),
  tape: phys(0xffffff, 0.6, 0, { map: tapeMap }),
  cabinet: phys(0xc8c6c2, 0.32, 1, { roughnessMap: brushRough }),
  nestPOM: phys(0xf2f1ec, 0.45, 0),
  sensor: phys(0x22303c, 0.4, 0.3),
  lampRed: phys(0x5a1010, 0.4, 0, { emissive: 0xff2a2a, emissiveIntensity: 0 }),
  lampAmber: phys(0x5a3a08, 0.4, 0, { emissive: 0xffb020, emissiveIntensity: 0 }),
  lampGreen: phys(0x0d4a1a, 0.4, 0, { emissive: 0x3dff6a, emissiveIntensity: 0 }),
  estopRed: phys(0xc0201a, 0.4, 0),
  estopYellow: phys(0xf2c400, 0.5, 0),
  screen: phys(0x0b0d10, 0.3, 0, { emissive: 0xffffff, emissiveIntensity: 0 }),
  gripperBlue: phys(0x2f6fd0, 0.4, 0.1, { clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  gripperDark: phys(0x222222, 0.7, 0.2),
  ring: phys(0xffb020, 0.4, 0, { emissive: 0xffb020, emissiveIntensity: 0 }),
});
function applyFloorTheme() { M.floor.color.set(floorIsDark() ? 0x2a2b2c : 0xb9bcbd); }
window.addEventListener("themechange", applyFloorTheme);
