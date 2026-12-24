# Five-bar Cell Pro

[![CI](https://github.com/sergiudanstan/fivebar-cell-pro/actions/workflows/ci.yml/badge.svg)](https://github.com/sergiudanstan/fivebar-cell-pro/actions/workflows/ci.yml)

**[Open the browser model](https://sergiudanstan.github.io/fivebar-cell-pro/)** · [Releases](https://github.com/sergiudanstan/fivebar-cell-pro/releases)

Browser digital twin of a five-bar (2R–2R) pick-and-place cell, in the style of
[praline-cell-pro](https://github.com/sergiudanstan/praline-cell-pro): one generated
`index.html`, three.js from a CDN, pure testable logic, `node tests/run.mjs` checks.

The robot uses FabKit components from <https://fabkit.dev/components>
(catalog `data/catalog.json`, 244 components): two `nema_stepper_motor` N17 with
`kit_planetary_gearbox` f42, `kit_extrude_profile` 40×40 frame (300 mm legs, 120×120
feet), `kit_pneumatic_gripper_parallel` size16 with a `kit_vacuum_cup` d30,
`kit_plate_profile` links, `kit_pin` joints, `kit_plc_rack` and inductive /
photoelectric sensors. Geometry follows the reference assembly: base 400×240×12,
A₁/A₂ = ∓80 mm, L₁ = 160 mm, L₂ = 220 mm, home E = (0, 235) mm.

## Scope

This is an educational browser simulation of a pick-and-place mechanism. The generated view and software kinematics tests do not establish physical clearance, drive sizing, manufacturing accuracy or safety. No robot controller or hardware integration is provided.

## Workflow

```mermaid
flowchart LR
  A[Infeed parts] --> B[Virtual five-bar pick and place]
  B --> C[Tray placement]
  B --> D[Model logic checks]
```

## Quick start

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` in a WebGL-capable browser. The generated page loads pinned Three.js modules from a CDN, so network access is required.

## Checks

```sh
node tools/build.mjs   # concatenate src/ into index.html
node tests/run.mjs     # IK reachability, FK(IK) error, schedule, nests, home pose
```

`src/page.html` is the shell; `src/js/*.js` are concatenated in lexical order into one
module by `tools/build.mjs`. `index.html` is generated — do not edit it by hand.

CI checks reproducible generation and the model logic. The releases are review snapshots; no physical validation is implied.

## Attribution and licensing

FabKit component references are credited above. No repository-wide source license is declared; third-party components remain subject to their own terms.
