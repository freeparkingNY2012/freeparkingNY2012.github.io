# Drive America — Decision Records

## ADR-001 — Godot evaluated first, rejected for the shipped game
- **Constraints (SPEC §2):** one self-contained HTML, *no WASM*, no remote deps.
- Godot's browser export is a WASM build (Godot 3 HTML5/4 web export both ship
  wasm + JS glue), so any Godot export violates the hard no-WASM constraint.
- **Decision:** reject Godot for the deliverable; keep it citable as evaluated.
  Non-WASM path proceeds with prototypes + measurements (SPEC §18).
- Status: Accepted. Revisit only if a non-WASM Godot web export ever exists.

## ADR-002 — three.js bundled inline (no CDN)
- CDN would violate "no required network/external runtime dependency".
- esbuild bundles three r188 into `src/main.js` output; build injects it into
  the single HTML. Licence (MIT) recorded in `ASSET_MANIFEST.md`.
- Trade-off: measured v0.2.21 HTML is 886,734 bytes (866 KiB; 236,808 bytes gzip); see ADR-010. Accepted for offline/GitHub Pages robustness.

## ADR-003 — Deterministic infinite grid world (v1)
- Grid roads every 180 m with wider interstate lines every 720 m, district
  rings (city/suburb/rural/desert/forest/mountain), chunk-streamed 3×3.
- Gives connected roads, lane traffic and collision consistency from one
  height/surface function family. Real-map replication (SPEC §3.2 optional
  mode) is deferred, never displacing procedural generation.

## ADR-004 — Pure physics core, no renderer imports
- `src/physics.js` + `src/rng.js` + `src/save.js` import nothing from three/DOM,
  so dynamics, determinism and save migration are unit-testable in Node.
- Model: torque curve, ratio gearbox (auto/manual/reverse), ABS-capped brakes
  with heat fade, aero+rolling resistance, bicycle yaw, surface grip with
  wheelspin loss, TCS intervention. Same model across sim-depth profiles.

## ADR-005 — Vehicle archetypes, not claimed real specs
- SPEC §4.1 forbids presenting invented data as verified. Catalogue entries
  are stylised archetypes with `confidence: 0.35`, labelled in-game
  ("Stylised archetype — not verified factory data").

## ADR-006 — localStorage v2 save with migration
- Versioned schema, tested migration, garbage-safe clamping. No cookies/backend.

## ADR-007 — Measured auto-quality, honest benchmark
- Auto mode adapts tiers from rolling measured frame times vs target FPS.
- Benchmark renders the *live scene* N times and reports real ms/FPS/calls.
  No fabricated numbers anywhere (MASTER_PROMPT §7).

## ADR-008 — Rumble ≠ force feedback
- Browser Gamepad API offers vibration actuators only. We expose rumble and
  document that torque-based FFB is platform-limited (SPEC §8), not faked.

## ADR-009 — WebGPU is a dev probe; WebGL2 remains the game baseline
- Issue #25 / task 1.2.1.3.1 (distinct from the canvas-texture leaf) adds
  `tools/webgpu-probe.html` and `tools/webgpu-probe.js`. The probe is served
  by the dev server and is not imported by `src/main.js` or the single-file
  game. It runs only with the explicit `?run=1` flag.
- The probe requests an adapter/device, reports adapter info and selected
  limits, queries the preferred canvas format, and submits a one-triangle
  render. Unsupported browsers and probe errors are reported cleanly.
- **Evidence status:** Node helper/shader tests pass (124/124 total suite)
  and the dev server returns the probe page with HTTP 200. No real browser
  or GPU adapter was available in this sandbox, so adapter details, limits,
  canvas format, triangle completion, and a WebGPU go/no-go decision are
  **pending real-browser evidence**. No measurement is invented here.
- **Decision:** keep the existing three.js/WebGL2 renderer as the shipped
  baseline. A future WebGPU renderer prototype requires the measured ADR
  evidence above; detection alone is not validation. Revert the probe/ADR
  commit if it ever affects the shipped artifact or offline gate.

## ADR-010 — Inline three.js bundle feasibility (Issue #27)
- **Measured artifact (v0.2.21):** `npm run measure:bundle -- --json`
  reported `dist/drive-america.html` = **886,734 bytes** (gzip **236,808**),
  inline JavaScript = **868,835 bytes** (gzip **231,338**), and
  `index.html` byte-identical to `dist/drive-america.html`.
- The measurement tool extracts the actual inline script and computes
  UTF-8/gzip sizes; it does not hard-code these values. The historical
  `4053a29` renderer was inspected and also imports `three`, so it is not a
  valid custom-WebGL2 baseline. No custom-renderer size is claimed.
- Feature fit: the shipped game uses instancing, PCF shadows, custom
  materials/shaders, and the optional post chain; the inline bundle supplies
  these without a runtime CDN. Browser load cost remains unmeasured and is
  owed in a real browser (#1/#7).
- **Decision:** keep ADR-002's inline three.js approach for this feature
  set. Revisit only with a real custom-renderer prototype and comparable
  size/load/feature measurements; this task does not replace the renderer.

## Parallel-branch reconciliation (v0.1.3)
Two sessions built from `5a19739` concurrently. Decision: ship the
chunk-streamed three.js line already on `main` (v0.1.2) as the game; keep the
parallel branch's generated full traceability inventory and its tested pure
core (`src/js/`) as library+tests for future migration; drop the duplicate
custom-WebGL2 shell. Rationale: streaming world + districts shipped > finite
world duplicate; nothing tested was deleted (both test suites run in CI).
Consolidation/migration of `src/js` core into the shipped modules is future
work, tracked in TASKS.md (parallel backlog section).
