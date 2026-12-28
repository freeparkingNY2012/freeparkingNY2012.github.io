# Drive America — Current State (verified, no fabrications)

## Verified in this Node sandbox (no browser available here)
- `npm test` ✅ **161/161 pass** across shipped-line core tests and the
  retained pure-core suites (determinism, physics, saves/progress, traffic,
  cockpit helpers, and fixed-step soak coverage).
- `npm run build` ✅ (~885 KiB single file; no WASM or external runtime refs)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm run measure:bundle -- --json` ✅ HTML **906,289 bytes** (gzip
  **244,012**), inline JS **888,315 bytes** (gzip **238,526**); `index.html`
  matches `dist/drive-america.html` (ADR-010 measurement method).
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.2.27 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 8 driveable entries (7 estimated archetypes + one field-scoped Ford Mustang GT record, #38), pure-model physics with
surfaces/ABS/TCS/manual+auto gears and longitudinal load transfer, including
pickup, classic-muscle, and wagon body variants (v0.2.18, estimated), **driver cockpit with live instruments (hood camera, v0.1.8), six configurable HUD presets (v0.1.9, keys 1-6), **graph-routed traffic with district density gating and signal stop/go
behaviour in urban districts **with synced visual signal heads**,
police pursuit/bust,
geometry lane markings on straight roads and ramps, roadside highway barriers,
and deterministic speed/warning signs with chunk/distance culling (#270), day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble, calibrated)/touch input, procedural WebAudio with
smoothed interior/exterior camera transitions (v0.2.19),
versioned
localStorage save with lifetime progress, quality tiers + measured-FPS
auto mode + real-render benchmark, and an opt-in post-processing prototype
(vignette/grain + optional FXAA; default off, v0.2.17).
Retained alongside the shipped game: the parallel branch's tested pure-core
library `src/js/{rng,math3d,vehicles,world,physics,traffic,save}.js`, the
generated 1,669-row `REQUIREMENT_TRACEABILITY_FULL.md`, and CI workflow
(from PR #66 reconciliation on main). The shipped renderer/game remains the
three.js line in `src/*.js`; consolidating the two pure cores is future work.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Real-browser/device play pass (#1–#6, #14): visuals, console errors,
  gamepad, touch, chunk-crossing feel, low-end performance.
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).
- WebGPU adapter/limits/triangle/go-no-go evidence remains pending (#25);
  ADR-009 records the dev-only probe and WebGL2 fallback without inventing
  browser measurements.
- WebHID torque FFB is a sourced no-go for the shipped game (#45); the
  read-only probe and ADR-011 are included, but hardware evidence is pending.
  Standard Gamepad vibration remains rumble only.
- Manufacturer provenance #38 is shipped only for the documented Mustang GT
  fields (ADR-012); unsupported handling fields and the other seven entries
  remain explicitly estimated. Garage browser verification is still owed.
- Police outcomes #36 are implemented with tested one-shot warning/ticket,
  cooldown/re-arm, HUD, and save-counter behavior (ADR-013). The manual
  speeding/stop/drive-off/R scenario remains owed.
- Traffic LOD #294 is implemented with tested distance cadence, transform
  detail scaling, and quality/density population budgets (ADR-014). Browser
  pop-in and FPS validation remain owed.
- Known limitations #335 now have a cross-checked `LIMITATIONS.md` registry
  linked from traceability; deferred features and validation-owed items are
  kept distinct.
- Road details #270 are implemented in the shipped `src/roadDetails.js` line:
  geometry markings for straight roads and ramps, deterministic speed/warning
  signs, and roadside highway barriers use shared ribbon heights, chunk
  ownership, and distance culling. Browser placement/orientation/seam/culling
  and FPS validation remain owed; the unshipped `src/render/` schema is not
  claimed as wired.

## Known limitations
WebGL2 required · cockpit is one coherent shell (not per-model interiors) ·
turning conflicts use a dominant-axis priority approximation · the post
chain is an opt-in prototype (vignette/grain/FXAA), not bloom/SMAA/TAA;
real-browser visual/FPS validation remains owed (#1/#6) · seven vehicle
entries are labelled gameplay archetypes; the Mustang record is sourced only
for its documented fields, with adaptations and estimates explicitly labelled.

## Branch / repo coordination
- Main merged PR #66 (parallel bootstrap reconciliation, v0.1.3) at
  `60db74a` while this routing increment was in flight; this branch merges
  that reconciliation and ships routing as v0.1.4. Work branch:
  `arena/52e20a82-freeparkingny2012-github-io`. Pages deliverable: root
  `index.html`. Source: `src/`, build: `tools/`.
- Duplicate backlog issues #19–#95 from the parallel session must be
  reconciled against TASKS.md before claiming work from them (several map
  to the same leaves as #1–#16). Canonical: #1–#14 validation/features;
  #16 closed by v0.1.1; #33 completed by v0.1.4; #35 signal leaves by
  v0.1.5/v0.1.6 (lane changes/right-of-way remainder in 6.1.2.2 backlog);
  #13 calibration by v0.1.7; #9 cockpit visuals by v0.1.8 (helper via #336).
  Next: NEXT_TASK.md.

## Module inventory — shipped vs parallel (v0.2.27)
- **Shipped bundle** (transitive imports of `src/main.js`, what `index.html`
  actually runs; guarded by the module-boundary test in tests/core.test.js):
  - `src/audio.js`
  - `src/benchmarkProfiles.js`
  - `src/bridges.js`
  - `src/cockpit.js`
  - `src/damage.js`
  - `src/dirtVisuals.js`
  - `src/hudPresets.js`
  - `src/input.js`
  - `src/inputProfiles.js`
  - `src/interchanges.js`
  - `src/main.js`
  - `src/physics.js`
  - `src/policeOutcomes.js`
  - `src/postfx.js`
  - `src/rng.js`
  - `src/roadDetails.js`
  - `src/save.js`
  - `src/thermalVisuals.js`
  - `src/traffic.js`
  - `src/trafficLod.js`
  - `src/unlocks.js`
  - `src/vehicles.js`
- **Unshipped parallel line** (reference implementations from parallel
  agent branches; exercised by tests/rng|world|physics|save|vehicles.test.mjs
  and core.test.js's fixed-loop tests, but NOT in the bundle; each file
  carries an UNSHIPPED header banner):
  - `src/audio/engine.js`
  - `src/core/benchmark.js`
  - `src/core/capability.js`
  - `src/core/fixedLoop.js`
  - `src/core/rng.js`
  - `src/core/storage.js`
  - `src/input/manager.js`
  - `src/js/math3d.js`
  - `src/js/physics.js`
  - `src/js/rng.js`
  - `src/js/save.js`
  - `src/js/traffic.js`
  - `src/js/vehicles.js`
  - `src/js/world.js`
  - `src/render/renderer.js`
  - `src/render/trafficMesh.js`
  - `src/render/vehicleMesh.js`
  - `src/render/worldMesh.js`
  - `src/ui/app.js`
  - `src/ui/minimap.js`
  - `src/vehicle/physics.js`
  - `src/vehicle/state.js`
  - `src/world/chunks.js`
  - `src/world/roadGraph.js`
  - `src/world/terrain.js`
  - `src/world/traffic.js`
- Count: 22 shipped files including `src/main.js` (21 imported
  feature/helper modules plus the entrypoint). The parallel line remains
  unshipped; merging either physics model into the other is its own future
  leaf. Decision rule: new shipped features land in the shipped line only.
