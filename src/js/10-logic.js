// @@logic-start (pure, no DOM/three: tests/run.mjs extracts this block)
// Five-bar (2R-2R) planar pick-and-place. Geometry from the reference assembly:
// base A1/A2 = -/+80 mm, proximal L1 = 160 mm, distal L2 = 220 mm.
// Pose q1 = 131.94 deg, q2 = 48.06 deg places the effector at E = (0, 235) mm.
const RB = { A: [[-80, 0], [80, 0]], L1: 160, L2: 220, home: [0, 235], zTop: 327, stroke: 90 };
const PICK = [-140, -110];
const TRAY = { cx: 180, cy: 60, dx: 45, dy: 44, cols: 3, rows: 2 }; // nests >= 66 mm from A2 (|L1-L2| = 60)
const CELL = { name: "Five-bar cell pro", parts: 6, dwell: 0.25, move: 1.1, lift: 0.45, index: 0.70 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
function ik(P, sign = 1) { // elbow-up branch (home pose)
  const qs = [];
  for (let i = 0; i < 2; i++) {
    const dx = P[0] - RB.A[i][0], dy = P[1] - RB.A[i][1];
    const r = Math.hypot(dx, dy);
    if (r > RB.L1 + RB.L2 || r < Math.abs(RB.L1 - RB.L2) || r === 0) return null;
    qs.push(Math.atan2(dy, dx) + (i === 0 ? sign : -sign) * Math.acos(clamp((r * r + RB.L1 * RB.L1 - RB.L2 * RB.L2) / (2 * RB.L1 * r), -1, 1)));
  }
  return qs;
}
function fkE(q) { // elbows B, effector E = upper intersection of distal circles
  const B = q.map((a, i) => [RB.A[i][0] + RB.L1 * Math.cos(a), RB.A[i][1] + RB.L1 * Math.sin(a)]);
  const d = Math.hypot(B[1][0] - B[0][0], B[1][1] - B[0][1]);
  if (d > 2 * RB.L2 || d === 0) return { B, E: null };
  const h = Math.sqrt(Math.max(0, RB.L2 * RB.L2 - (d / 2) ** 2));
  const mx = (B[0][0] + B[1][0]) / 2, my = (B[0][1] + B[1][1]) / 2;
  const ux = (B[1][0] - B[0][0]) / d, uy = (B[1][1] - B[0][1]) / d;
  return { B, E: [mx - h * uy, my + h * ux] };
}
const qHome = ik(RB.home);
function rebuild(index) {
  const parts = [], segs = []; let t = 0.3 + index; // belt must index a part into the pick position first
  for (let k = 0; k < CELL.parts; k++) {
    const nest = [TRAY.cx + (k % TRAY.cols - 1) * TRAY.dx, TRAY.cy + (Math.floor(k / TRAY.cols) - 0.5) * TRAY.dy];
    let from = k === 0 ? RB.home : parts[k - 1].track.at(-1).to;
    // Via points keep the straight segments outside the |L1-L2| = 60 mm dead zones around A1/A2.
    for (const [to, act, dur] of [[[-140, 160], "pick", CELL.move], [PICK, "pick", CELL.move], [PICK, "grip", CELL.dwell], [[PICK[0], PICK[1] + 40], "lift", CELL.lift], [[-140, 160], "place", CELL.move], [[0, 160], "place", CELL.move], [nest, "place", CELL.move], [nest, "release", CELL.dwell], [[140, 170], "home", CELL.move], [RB.home, "home", CELL.move]]) {
      segs.push({ k, from, to, act, t0: t, t1: t + dur }); from = to; t += dur;
    }
    parts.push({ k, nest, track: segs.filter((s) => s.k === k) });
  }
  const DURATION = t + 0.3, samples = [];
  for (let s = 0; s <= Math.round(DURATION * 10); s++) {
    const tt = s / 10, seg = segs.find((v) => tt >= v.t0 && tt <= v.t1);
    const P = seg ? lerp(seg.from, seg.to, (tt - seg.t0) / (seg.t1 - seg.t0)) : RB.home;
    const q = ik(P); const e = q ? fkE(q) : { E: null };
    samples.push({ t: tt, q, E: e.E, err: e.E ? Math.hypot(e.E[0] - P[0], e.E[1] - P[1]) : Infinity });
  }
  return { index, parts, segs, samples, DURATION, ikFail: samples.filter((s) => !s.q).length, maxErr: Math.max(...samples.map((s) => s.err || 0)) };
}
const cycleFor = (index) => rebuild(index);
const current = () => rebuild(CELL.index);
// @@logic-end
