// ================================================================ shared 3D layout (metres, z up, floor z = 0, deck top z = 0.324).
// Robot plan coordinates from the logic block (mm) map to x/y directly; the robot plane sits above the drives at z = 0.390.
const MM = 0.001;
const LAYOUT = {
  floor: 0,
  deck: { x: 0.40, y: 0.24, t: 0.012, z0: 0.312 },          // base plate, top at z = 0.324
  legs: { x: [-0.17, 0.17], y: [-0.09, 0.09], z0: 0.012, z1: 0.312 }, // 40x40 profile, 300 mm
  foot: 0.12,                                                // levelling foot pads
  guard: { x0: -0.18, x1: 0.18, y0: -0.10, y1: 0.10, z0: 0.324, z1: 0.58, panelT: 0.006 },
  robot: { zProx: 0.390, zDist: 0.402, zGrip: 0.390 },     // link planes, above motor/gearbox tops
  belt: { x0: -0.32, x1: 0.12, y: -0.15, w: 0.06, top: 0.340 }, // in front of the deck (inner rail 2 mm clear of its edge)
  tray: { x: 0.180, y: 0.060, w: 0.19, d: 0.13, top: 0.340 },
};
const ZTOP = 0.324; // deck top
