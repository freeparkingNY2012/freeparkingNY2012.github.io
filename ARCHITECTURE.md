# Drive America — Architecture

## Deliverable shape
One self-contained HTML file (`index.html`, built from `index.template.html` +
esbuild bundle of `src/main.js`). No WASM, no network, no backend, no external
assets. Three.js (MIT) is bundled inline at build time; the shipped file has
zero runtime dependencies (enforced by `tools/check-standalone.mjs`).

## Module boundaries (source of truth in `src/`)
| Module | Responsibility | Depends on |
|---|---|---|
| `src/rng.js` | Seeded RNG, value-noise terrain, district classification, chunk math | nothing (pure) |
| `src/vehicles.js` | Vehicle archetype catalogue (labelled, unverified gameplay data) | nothing |
| `src/physics.js` | Pure vehicle dynamics: torque curve, gearbox, brakes/ABS, aero+rolling drag, bicycle yaw, surface grip, slip/TCS, brake fade | vehicle spec only |
| `src/save.js` | Versioned settings persistence + migration, sim-depth profiles | localStorage adapter (injected) |
| `src/input.js` | Keyboard/gamepad/touch normalisation; rumble adapter (explicitly *not* torque FFB) | DOM events |
| `src/audio.js` | Procedural WebAudio engine/tyre/rain/collision synthesis | WebAudio |
| `src/main.js` | Three.js scene, chunk streaming, traffic/police AI, cameras, HUD/menus, quality adaptation, environment | all above |
| `src/world/interchanges.js` | Deterministic data-only interchange templates, bridge/tunnel elevation profiles, and topology validation | seeded RNG; optional road-graph elevation input; no DOM/three |
| `src/world/streaming.js` | DOM-free 2D radius loading, distant release, and directional predictive chunk policy | caller-provided pose and load/unload callbacks; no scene management |
| `src/vehicle/telemetry.js` | DOM-free telemetry snapshots, physical invariant checks, stream validation, and fixed-step scenario recording | caller-provided vehicle state/step functions; no UI or rendering |
| `src/world/districts.js` | Deterministic settlement zoning and building footprint/placement data | seeded per-district RNG; pure world/roadGraph/terrain inputs; no building rendering |
| `src/render/terrain_mesh.js` | DOM-free heightfield positions, normals, indices, and distance-based LOD | plain arrays and height sampler/2D heightfield input; no three.js, DOM, materials, or shaders |
| `src/world/weather.js` | Seeded clear/rain/fog/snow state transitions, bounded intensity parameters, and wrapping day/night clock | pure state updates and counters; no weather rendering or physics side effects |

PNG-free: every texture is a canvas texture generated at runtime
(`src/main.js`): asphalt w/ markings, grass, sand, building windows, houses.

## World model
- Infinite deterministic grid: roads every 180 m, every 4th line is a wider
  "interstate" (SPEC §3.1–3.2, simplified v1). Terrain from seeded value noise,
  flattened toward road centrelines so road strips, ground, physics surface
  classification and collisions all derive from the same functions
  (`groundHeight`, `districtAt`, `roadHalfWidthAt` in `src/main.js`/`rng.js`).
- Chunk streaming: 360 m chunks in a 3×3 window around the player are built,
  disposed and rebuilt on crossing. Per-chunk: ground mesh, road strips with
  following terrain, `InstancedMesh` for buildings/houses/trees/poles/lamps/
  rocks/barriers (shared geometry/materials), collider circles for solids.
  The pure `src/world/chunks.js` policy manager also supports seeded
  `regenerate`/`regenerateAll` and `clearCache`; its loader receives seed and
  chunk bounds so deterministic factories can reproduce byte-identical data.
  `src/world/streaming.js` separately computes 2D radius and directional
  predictive neighborhoods for callers that own their scene/chunk handles.
- Districts by radius+noise: city → suburban/smalltown → rural/desert/forest/
  mountain. Same seed ⇒ identical world (verified by tests on the pure core).
- `src/world/interchanges.js` is a separate data-only generator for grade-separated
  interchange topology and bridge/tunnel elevation profiles. It does not replace
  the infinite grid, render structures, or alter the shipped surface function.
- The finite elliptical ring/arterial connectors in `src/js/world.js` and
  `src/js/connectors.js` remain pure library geometry. They are **not** the
  shipped infinite grid's road network. ADR-011 records why direct import,
  replacement, or overlay is unsafe: terrain, road layout, chunk ownership,
  surfaces, and grid-adjacent traffic routing differ. Issue #32 therefore
  remains open for shipped rendering/driving; the existing at-grade ramps are
  a separate feature and are not a substitute for its elliptical ring/arterial
  acceptance.

## Simulation loop
Fixed-substep physics (4 substeps/frame from a clamped frame dt, model runs
identically at 120 Hz in tests) → mesh sync (wheel spin/steer, lean) →
traffic/police steps → environment (sun cycle, weather, rain points) →
camera (chase/hood/cinematic) → render → measured-FPS auto-quality.

## Quality system
Tiers high/medium/low (pixel ratio, shadow size/on-off, fog far, vegetation &
building density). `auto` starts high/medium by DPR and steps tiers from
*measured* rolling frame times against a user target FPS. Benchmark button
times real renders of the live scene (see `runBenchmark` in `src/main.js`).

## Persistence
`localStorage` key `drive-america-save`, schema v2 (`src/save.js`): vehicle,
seed, quality, profile/assists, camera, time, weather, units, audio, traffic,
perf overlay, minimap. Migration v1 (qualityPreset) → v2 is unit-tested;
garbage input safely resets to defaults. Works (degrades to in-memory) where
storage is unavailable (private mode, some `file://` contexts) — try/catch.

## Known architectural limits (honest)
- WebGL2 required (three r188). No WebGL1 fallback path yet; WebGL absence
  shows an explanatory screen instead of a blank page.
- No post-processing chain beyond ACES tone mapping; no SSAO/GI/reflections
  probes yet (catalogued in SPEC §5, deferred in traceability).
- Traffic uses grid-lane following, not full routing/intersection right-of-way.
- Vehicle interiors are not modelled; hood camera is the first-person view.

## Appendix: src/js pure core (parallel branch, retained)
`src/js/{rng,math3d,vehicles,world,connectors,physics,traffic,save}.js` are the
tested pure modules from the concurrent bootstrap branch; `npm test` runs their
suites (`tests/*.test.mjs` and `tests/connectors.test.js`). They are library
code today (not bundled into `index.html`); migrating shipped modules onto them
is future work gated by ADR-011. In particular, importing `createWorld` would
not integrate its curved connectors into the shipped infinite-grid scene or
traffic system.
Full generated requirement inventory: `REQUIREMENT_TRACEABILITY_FULL.md`.
