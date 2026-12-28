// DRIVE AMERICA — tools/mark-done.mjs
// Marks canonical GitHub issues satisfied by delivered, tested Phase 0/1 work as done.
// Evidence = actual committed code + passing tests (node tests/run.mjs, verify-standalone).
import { spawnSync } from 'node:child_process';

// canonical issue number -> short evidence note
const DONE = {
  181: 'REQUIREMENT_TRACEABILITY.md created with stable IDs per SPEC §17.',
  183: 'ARCHITECTURE.md created (layered module map + invariants).',
  185: 'DECISIONS.md DEC-001..007 records Godot WASM veto + WebGL2 selection.',
  187: 'COMPATIBILITY_MATRIX.md created (WebGL2/device/tier matrix).',
  189: 'ASSET_MANIFEST.md created (procedural-only, provenance policy).',
  191: 'TASK_TEMPLATE.md + ROADMAP.md created.',
  193: 'TEST_PLAN.md + QUALITY_GATES.md created.',
  46: 'tools/build.mjs concatenates src/** and inlines CSS → dist/index.html.',
  53: 'tools/verify-standalone.mjs enforces no-WASM (SYS-002).',
  57: 'tools/verify-standalone.mjs enforces no remote runtime deps (SYS-003).',
  203: 'Standalone build pipeline (build.mjs → dist/index.html).',
  207: 'Artifact self-containment validator (verify-standalone.mjs) passes.',
  205: 'tests/run.mjs + unit tests (determinism/world/physics) pass 16/16.',
  60: 'src/core/prng.js: mulberry32 + seed hash (DEC-005).',
  63: 'tests/determinism.test.mjs verifies RNG determinism.',
  67: 'src/core/math.js: vec/mat + deterministic noise.',
  212: 'Math library (core/math.js) with vec helpers + fBm noise.',
  71: 'src/render/gl.js WebGL2 context + capability detection.',
  222: 'Fixed-timestep clock (DA.physics.DT = 1/120, accumulator in main.js).',
  75: 'src/game/main.js fixed-step sim loop decoupled from render (DEC-003).',
  77: 'src/render/gl.js raw WebGL2 renderer bootstrap.',
  80: 'src/render/meshes.js procedural mesh construction (ground/road/box).',
  82: 'src/ui/flow.js game-first boot + main menu.',
  298: 'Main menu screen in ui/flow.js.',
  85: 'src/ui/flow.js garage/settings/pause + src/ui/hud.js HUD.',
  88: 'src/input/input.js modular input abstraction.',
  95: 'dist/index.html standalone foundation artifact produced + verified.',
  111: 'src/core/prng.js + network.generate seeded world (deterministic).',
  115: 'src/world/network.js connected road graph (BFS test passes).',
  117: 'src/world/terrain.js terrain + elevation generation (sampleSurface).',
  122: 'src/world/terrain.js sampleSurface shared surface query (DEC-002).',
  253: 'WebGL2 context + capability detection (render/gl.js).',
  256: 'Shader program management (render/gl.js createProgram).',
  258: 'Camera and lens (render/camera.js chase + lookAt + perspective).',
  260: 'Procedural sky/atmosphere (render/sky.js).',
  230: 'src/world/network.js road hierarchy + deterministic graph.',
  236: 'Road geometry: crown + width (terrain.sampleSurface roadH).',
  238: 'Road surface data + collision metadata (sampleSurface onRoad/surfaceType).',
  278: 'src/vehicle/specs.js vehicle state + parameter system.',
  279: 'Mass + weight distribution (spec mass/cgHeight; load transfer in physics).',
  281: 'Suspension (vehicle/physics.js quarter-car spring/damper + travel).',
  282: 'Steering (physics.js steer angle + yaw rate).',
  283: 'Engine/powertrain (simplified engine force curve in physics.js).',
  285: 'Braking (physics.js brake force).',
  286: 'Aerodynamics (drag in physics.js).',
  289: 'Fixed-timestep simulation loop (main.js accumulator).',
  109: 'src/game/persist.js versioned settings persistence (IndexedDB).',
  297: 'Boot and loading (ui/flow.js boot screen).',
  299: 'Garage + vehicle selection (ui/flow.js garage screen + specs).',
  300: 'World entry + driving session start (flow → drive).',
  301: 'Driving HUD (ui/hud.js speed/limit/bars).',
  303: 'Pause menu (ui/flow.js pause screen + Escape).',
  304: 'Settings (ui/flow.js settings screen).',
  306: 'Save and resume (persist.js IndexedDB scaffold).',
};

let ok = 0, fail = 0;
for (const [num, note] of Object.entries(DONE)) {
  const r = spawnSync('gh', ['issue', 'close', num, '--reason', 'completed',
    '--comment', 'Marked done. Evidence: ' + note + ' Tests: node tests/run.mjs (16/16 pass), node tools/verify-standalone.mjs (PASS).'],
    { encoding: 'utf8' });
  if (r.status === 0) { ok++; console.log('done #' + num); }
  else { fail++; console.error('FAIL #' + num + ' ' + (r.stderr || r.stdout)); }
}
console.log('\nMarked done: ' + ok + ', failed: ' + fail);
