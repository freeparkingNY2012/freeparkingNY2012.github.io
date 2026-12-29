# DRIVE AMERICA — ARCHITECTURE

## 1. Overview

Drive America is a procedurally generated American open-world driving simulator
delivered as **one self-contained HTML file** with no backend, no WASM, and no
external runtime assets. All world content, vehicles, effects, and code are
generated or embedded at build time; the runtime works fully offline.

The system is built as a layered, modular source tree in plain JavaScript
(ES2020+), bundled by a dependency-free Node build script into a single
`dist/drive-america.html` artifact.

## 2. Technology stack

| Layer | Choice | Rationale |
| --- | --- | --- |
| Runtime language | Vanilla JavaScript (ES2020+), no transpile step | No build-time dependency; runs on every browser that supports WebGL2 |
| Rendering | Custom WebGL2 renderer with capability detection | No WASM engine (SYS-0002); full control over the single-file artifact; WebGPU evaluated as an optional future path behind the same abstraction |
| 2D UI / HUD | Canvas 2D and DOM | Native, dependency-free; DOM for menus, canvas for HUD widgets |
| Audio | Web Audio API with procedural synthesis | No external audio assets; deterministic and license-clean |
| Persistence | localStorage / IndexedDB abstraction | Browser-native, static-hosting safe |
| Build | Dependency-free Node script | `tools/build.js` inlines all sources into one HTML file |
| Tests | Dependency-free Node test runner + headless validator | Runs in CI and locally without network |

See `DECISIONS.md` for the full decision record, including the Godot evaluation.

## 3. Module boundaries

```
src/
  core/        Foundation: math, deterministic RNG, config, save, events
  world/       Procedural world: terrain, road graph, chunks, environment
  render/      WebGL2 renderer: context, shaders, terrain, roads, sky, HUD
  vehicle/     Vehicle simulation: state, tires, engine, transmission, brakes
  traffic/     Traffic and police AI
  audio/       Procedural audio synthesis
  ui/          Game flow: boot, menus, garage, settings, HUD presets
  main.js      Boot and orchestration of the game loop
tools/         Build, validation, and documentation scripts
tests/         Unit, integration, and artifact validation tests
dist/          Built standalone HTML artifact (not committed)
```

### 3.1 Core (`src/core/`)

Pure, DOM-free logic intended to be unit-tested in Node.

- **math** — Vec2/Vec3/Vec4, Mat3/Mat4, Quat, clamp/lerp/smoothstep, easing.
- **rng** — Deterministic, seedable PRNG (splitmix64 / xorshift family) plus
  per-stream helpers. Every world feature derives from seeded streams so a
  seed fully determines the world (SYS-0005, WRL requirements).
- **config** — Layered configuration: defaults, user overrides, per-profile
  overrides (arcade → hardcore), quality tiers.
- **save** — Persistence abstraction over localStorage with versioned schemas
  and migration hooks (SYS requirements on save data).
- **events** — Minimal typed event emitter used across systems.
- **time** — Fixed-timestep accumulator and frame pacing helpers.

### 3.2 World (`src/world/`)

- **terrain** — Seeded value/gradient noise → heightfield per chunk; elevation,
  grade, and terrain classification (forest, desert, countryside…).
- **roads** — Road hierarchy generator (interstate → local), connected graph,
  intersections, interchanges, bridges/tunnels; produces road geometry,
  markings, surface data, and collision metadata from one deterministic pass
  so rendering, physics, and navigation stay consistent (MASTER_PROMPT §11).
- **chunks** — Chunk grid around the player, generation, streaming in/out,
  predictive loading, deterministic regeneration.
- **environment** — Vegetation, roadside objects, buildings/districts, scenery
  placement, all instanced and deterministic.
- **weather** — Weather state machine (clear, rain, fog, snow), time-of-day,
  sky parameters.

### 3.3 Render (`src/render/`)

- **gl** — Context creation, capability detection (WebGL2 features, extensions),
  feature fallbacks (COMPATIBILITY_MATRIX.md).
- **shader** — Shader program management, variant caching, hot-reload in dev.
- **camera** — Chase camera, free camera, lens distortion parameters.
- **sky** — Procedural sky, sun/moon, clouds, atmosphere, haze.
- **terrain** — Heightfield mesh generation, LOD, triplanar/procedural texturing.
- **roads** — Instanced road segment rendering with markings and surface tint.
- **vehicles** — Vehicle body, wheels, glass, lights; instancing for traffic.
- **lighting** — Directional sun + dynamic per-object lights, baked-style
  probe approximations, shadows.
- **postfx** — Tonemapping, color grading, bloom, rain/wet effects, AA.
- **hud** — Canvas 2D HUD widgets and DOM overlays.

### 3.4 Vehicle (`src/vehicle/`)

Cohesive, testable subsystems behind a fixed-timestep simulation loop:

- **state** — Vehicle data structure, parameters, telemetry.
- **tires** — Brush/slip tire model with load sensitivity, temperature, wear.
- **suspension** — Spring/damper with travel limits, load transfer.
- **steering** — Geometry, self-aligning torque, feedback signals.
- **powertrain** — Engine torque curves, transmissions (manual/auto/sequential),
  differentials, drivetrain losses.
- **brakes** — Pressure, force, temperature, ABS.
- **aero** — Drag, downforce, balance.
- **collision** — Vehicle vs world and vehicle vs vehicle response, damage.
- **thermal** — Heat transfer among engine, brakes, tires, fluids.

Simulation depth profiles (arcade/assisted/simulation/hardcore) configure
assists and detail; the model itself stays coherent across profiles
(MASTER_PROMPT §12).

### 3.5 Traffic (`src/traffic/`)

- Traffic spawning against the road graph, lane following, lane changes,
  intersection right-of-way, merging, despawning, density LOD.
- Police vehicles with patrol and pursuit behavior and law-enforcement
  interaction states.

### 3.6 Audio (`src/audio/`)

Web Audio synthesis: engine tone by RPM/load, intake/exhaust, tire/road noise,
wind, impacts, weather, UI sounds; spatial panning; mixing controls.

### 3.7 UI (`src/ui/`)

Game-first flow: boot/loading, main menu, garage, vehicle selection, world
entry, driving HUD, pause, settings, input config, performance setup,
simulation-depth setup, save/resume. Six configurable HUD presets (Driving,
Casual, Light Racing, Competitive Racing, Performance Monitoring, Debugging).

## 4. Runtime architecture

```
        ┌───────────┐   fixed timestep (accumulator)
input → │ simulation│ → world state (chunks, vehicles, traffic)
        └───────────┘            │
                                 ▼
        ┌───────────┐   render call    ┌──────────────────┐
        │  renderer │ ───────────────→ │ WebGL2 canvas    │
        └───────────┘                  └──────────────────┘
             │
             ▼
        Canvas 2D / DOM HUD overlays
```

- Simulation runs at a fixed timestep; rendering is decoupled and may run at
  the display refresh rate.
- Chunk streaming runs on the same deterministic seeded pipeline, only
  generating the neighborhood of the player.
- All systems communicate through explicit interfaces and the event emitter;
  no system reads another's internals directly.

## 5. Build and artifact

- `tools/build.js` concatenates `src/**/*.js` (in dependency order), inlines
  the CSS, and writes `dist/drive-america.html`.
- `tools/validate_artifact.js` verifies the artifact is self-contained: no
  `http(s)://` runtime references, no `<script src>`, no `.wasm`, no
  `import` of remote modules (SYS-0001..SYS-0003).
- `dist/` is generated output and is not committed; the artifact is attached
  to GitHub Releases.

## 6. Testing architecture

- `tests/unit/**` — pure-logic tests for core, world, vehicle math.
- `tests/integration/**` — determinism, road-graph connectivity, fixed-timestep
  behavior, save/load round-trips.
- `tools/validate_artifact.js` — artifact integrity and prohibited-dependency
  checks.
- Tests run headlessly with Node; no browser or network required.

See `TEST_PLAN.md` and `QUALITY_GATES.md` for strategy and gates.
