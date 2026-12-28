# DRIVE AMERICA — ARCHITECTURE

Status: living document. Pairs with `SPEC.md` (requirements), `DECISIONS.md` (rationale), `TASKS.md` (backlog).

## 1. Principles

- **One shipped artifact:** a single self-contained HTML file (`index.html` at repo root for GitHub Pages;
  identical release copy at `dist/drive-america.html`). No backend, no network, no WASM, no external assets.
- **Modular source, bundled output:** ES modules in `src/js/`, bundled with esbuild (`tools/build.mjs`)
  into one inline script. Development uses Node tooling; the shipped file must stand alone.
- **Deterministic by default:** world generation and traffic use seeded RNG; physics uses a fixed timestep.
  Same seed + same inputs ⇒ same world and same simulation outcome (within floating-point determinism of JS).
- **Honest capability handling:** every graphics/input feature is capability-detected with a fallback.
  Nothing is claimed because a toggle exists (SPEC §19).

## 2. System map

```
src/js/
  rng.js       Seeded hashing, mulberry32 PRNG, value noise + fBm. Pure, Node-testable.
  math3d.js    Vec3/Mat4 minimal helpers. Pure, Node-testable.
  vehicles.js  Vehicle data schema + initial roster with provenance/confidence fields. Pure.
  world.js     Terrain height sampler, road graph (arterials, highway ring, rural connectors,
               town grid), surface lookup, prop placement, traffic route loops. Pure, Node-testable.
  physics.js   Fixed-step vehicle simulation: mass/chassis loads, engine/gearbox, Pacejka-inspired
               tire model with combined slip, per-wheel suspension loads, aero, assists
               (ABS/TC/ESC), thermal/wear state. Pure, Node-testable.
  traffic.js   Traffic agents on route loops (gap keeping, lane offset), police pursuit agent.
  save.js      Versioned save schema, defaults merge, migration. Pure core + injectable storage.
  renderer.js  WebGL2 renderer: terrain/road/prop instancing, vehicle meshes, sky, shadows,
               rain, headlight spotlights, ACES-style tonemap. Browser-only.
  input.js     Keyboard (remappable), gamepad polling, touch controls, rumble adapter. Browser-only.
  audio.js     Procedural WebAudio: engine, tire, wind, siren. Browser-only.
  ui.js        Game screens (boot, menu, garage, world setup, HUD presets, pause, settings,
               benchmark/performance setup). Browser-only.
  main.js      Glue: game loop (fixed-step accumulator), camera modes, benchmark runner,
               capability detection, boot sequence.

tools/
  build.mjs                    Bundle src/ → dist/drive-america.html + root index.html (inlined).
  check-standalone.mjs         Fail if artifact references external URLs/WASM/modules.
  gen_traceability.py          Regenerate REQUIREMENT_TRACEABILITY.md from SPEC.md.
tests/                         Node test suites (node --test).
.github/workflows/ci.yml       Tests + build + standalone check on push/PR.
```

## 3. Simulation core

- Fixed physics step `dt = 1/120 s` with an accumulator; rendering interpolates logically by stepping
  the accumulator (no render interpolation in v0.x; step count is clamped to avoid spiral of death).
- Planar bicycle-model dynamics in the vehicle frame (forward/lateral velocity, yaw rate), with
  per-wheel vertical loads from suspension compression sampled against the world surface height.
  Body pitch/roll are derived from per-wheel suspension deflection for visuals and load transfer.
- Tire forces use a Pacejka-inspired saturated curve with a friction-circle combined-slip limit,
  load sensitivity, surface friction (`surfaceAt`), wetness scaling, temperature and wear factors.
- Assists (ABS, traction control, stability control, steering assist) sit *on top of* one coherent
  model; sim-depth profiles only change assist/complexity parameters (MASTER §12, SPEC §10).

## 4. World model

- Finite v0.x world: 2600 m × 2600 m centered at origin. Chunk streaming is a tracked task (3.6.x),
  not yet implemented; the sampler API (`heightAt`, `surfaceAt`, `roadDistanceAt`) is designed so
  chunking can replace the whole-world generation without changing consumers.
- Terrain: seeded fractal value-noise heightfield, low-frequency for drivable grades.
- Roads: polylines (highway ring, arterial grid, town grid, rural curves) rendered as ribbons that
  conform to terrain; the same polylines drive `surfaceAt`, traffic routes, and prop placement —
  one source of truth for geometry, collision surface, and navigation (MASTER §11).
- Road graph nodes/edges are explicit in `world.js` and validated for connectivity by tests.

## 5. Renderer (WebGL2, custom, no dependencies)

- One shared "physical-ish" shader family: directional sun with PCF shadow map, hemisphere ambient,
  fog (height+distance blend), specular sun glitter, wetness darkening/specular boost, player
  headlight spotlights (2), ACES filmic tonemap + sRGB output in-shader.
- Terrain fragment blends grass/dirt/rock/sand by height, slope, and procedural noise detail.
- Road fragment derives lane markings procedurally from ribbon UVs (edge lines, lane dashes,
  double-yellow center); wetness increases reflection spec.
- Props use GPU instancing (trees, buildings, streetlights, barriers, signs). Traffic/player/police
  vehicles are drawn per-vehicle (≤ ~24 draws) so per-vehicle uniforms (paint color, brake-light
  intensity, lightbar flash) stay simple.
- Draw-call and frame-time counters feed the Performance Monitoring preset and the benchmark.
- WebGPU is evaluated as a separate prototype task (1.2.1.3) before any migration; WebGL2 is the
  baseline with graceful degradation (no shadows / lower scale) when unavailable → user is told.

## 6. Input & force feedback honesty

- Keyboard (remappable), standard gamepad (axes/buttons, dead zones, curves), touch overlay.
- Steering wheels/pedals/shifters appear as gamepads; the gamepad API exposes **rumble**, which is
  *not* torque force feedback. The UI labels it "vibration (rumble)" and `COMPATIBILITY_MATRIX.md`
  records the limitation. True FFB via WebHID is a research task, not claimed.

## 7. Persistence

- `localStorage` key `drive-america-save-v1`, schema `{version, settings, input, vehicleId, world,
  benchmark, progress}`. Defaults-merge + stepwise migration in `save.js` (pure, tested).
  Corrupt/absent saves fall back to defaults without crashing.

## 8. Performance strategy

- Quality presets (Low/Medium/High/Ultra + custom) control render scale, shadow size/on-off,
  prop/traffic density, rain particles, and fog. Adaptive resolution adjusts render scale from
  measured frame times within bounds.
- Benchmark (task 9.2.x → implemented v0.1.0): scripted camera path, measures real frame times,
  reports median/p95 FPS and recommends a preset. It never fabricates numbers; where the GPU time
  is not exposed by WebGL2, the report says so.

## 9. Known v0.1.0 limitations (tracked, not hidden)

- Whole-world generation at load (no chunk streaming yet); finite 2.6 km world.
- Traffic follows predefined route loops derived from the road graph (full graph routing is task 6.1.x+).
- Bicycle-model physics (no full multi-body chassis); tire model is Pacejka-inspired, not a full
  Pacejka MF 5.2 implementation; thermal/wear effects are simplified state variables.
- No true torque FFB (rumble only); WebHID FFB is research-only.
- No baked lighting/GI (dynamic sun + hemisphere + probes deferred); shadows are a single cascade.
- Vehicle roster specs are estimates with `confidence: "estimated"` pending manufacturer sources.
