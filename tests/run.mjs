// Checks the cell logic in index.html without a browser. Usage: node tests/run.mjs [file.html]
import { readFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const file = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), "..", "index.html");
const html = readFileSync(file, "utf8");
const m = html.match(/\/\/ @@logic-start[^\n]*\n([\s\S]*?)\/\/ @@logic-end/);
if (!m) { console.error("logic block not found"); process.exit(2); }
const L = new Function("console", m[1] + "\nreturn { RB, PICK, TRAY, CELL, ik, fkE, qHome, rebuild, cycleFor, current };")({ log() {} });
let fails = 0; const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) fails++; };
for (const x of [0.35, 0.7, 1.8, 2.8]) {
  const M = L.rebuild(x);
  check(M.parts.length === 6, `index ${x}: 6 parts scheduled`);
  check(M.ikFail === 0, `index ${x}: IK reachable at all ${M.samples.length} samples`);
  check(M.maxErr < 1e-9, `index ${x}: FK(IK) error ${M.maxErr.toExponential(2)} mm`);
  check(M.parts.every((p) => p.track.at(-1).to[0] === L.RB.home[0] && p.track.at(-1).to[1] === L.RB.home[1]), `index ${x}: every part returns home`);
  const nests = M.parts.map((p) => p.nest.join(",")); check(new Set(nests).size === 6, `index ${x}: 6 distinct tray nests`);
  const gaps = M.segs.filter((s, n) => n && Math.abs(s.t0 - M.segs[n - 1].t1) > 1e-9).length;
  check(gaps === 0, `index ${x}: segments contiguous (${M.segs.length} segs, ${M.DURATION.toFixed(2)} s)`);
  check(M.segs.every((s) => L.ik(s.to) && L.ik(s.from)), `index ${x}: all segment endpoints reachable`);
}
check(L.qHome[0] > 0 && L.qHome[0] < Math.PI && L.qHome[1] > 0 && L.qHome[1] < Math.PI, `home pose q=${(L.qHome[0] * 180 / Math.PI).toFixed(2)}° / ${(L.qHome[1] * 180 / Math.PI).toFixed(2)}° (elbow-up branch; reference lists 131.94° / 48.06° from a different datum)`);
const e = L.fkE(L.qHome); check(e.E && Math.hypot(e.E[0] - 0, e.E[1] - 235) < 1e-9, "FK(home) = E(0, 235) mm");
const ds = [0.35, 0.7, 1.4, 1.8, 2.8].map((x) => L.cycleFor(x).DURATION);
check(ds.every((d, i) => i === 0 || d >= ds[i - 1] - 1e-9), "cycle duration nondecreasing with belt index");
check(L.ik([1000, 1000]) === null, "unreachable target rejected");
console.log(fails ? `${fails} check(s) failed` : "all checks passed"); process.exit(fails ? 1 : 0);
