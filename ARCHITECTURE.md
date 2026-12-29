# DRIVE AMERICA — ARCHITECTURE

## 1. Overview

Drive America is built as a modular ES-module JavaScript project in `src/`, bundled by esbuild and inlined through `index.template.html` by `scripts/build.mjs` into a single self-contained, non-WASM HTML artifact (`dist/drive-america.html` and copied to `index.html` for GitHub Pages).

## 2. Engine Selection Summary

- **Godot 4 HTML5 Export**: Evaluated and disqualified for the shipped browser build because standard Godot web exports require WebAssembly (`*.wasm`), violating `SPEC.md` Hard Constraint #2. See `DECISIONS.md` ADR-0001.
- **Selected Runtime**: Custom browser-native **WebGL2** 3D renderer with an explicit unsupported-browser message, plus a pure JavaScript fixed-timestep vehicle dynamics engine. Zero WASM and zero external runtime dependencies. A separate DOM-free software renderer is used only for deterministic documentation previews.

## 3. Module Boundaries

```
src/
  core/
    prng.js          # Deterministic seeded PRNG (Mulberry32) & hash utilities
    math.js          # Vector/matrix helpers (Vec3, Mat4, clamp, lerp)
    config.js        # Default simulation, graphics, and UI preset configs
    fixed-loop.js    # Bounded fixed-timestep accumulator with slow-frame recovery
  world/
    road-types.js    # American road hierarchy definitions (interstate, arterial, collector, local, rural)
    world-gen.js     # Deterministic seeded chunk generator (roads, elevation, biome, props)
    chunks.js        # Chunk streaming manager (predictive load/unload around player)
  physics/
    vehicles.js      # Vehicle specification catalog (with provenance/confidence metadata)
    dynamics.js      # Fixed-timestep vehicle dynamics (mass, weight transfer, tire slip, engine, drivetrain, brakes, aero)
    surface.js       # Road surface friction and weather modifiers
  render/
    webgl.js         # Pure WebGL2 PBR-inspired 3D renderer (sky, terrain, roads, markings, props, vehicle, shadows, fog)
    shaders.js       # GLSL ES 3.00 vertex/fragment shaders
  input/
    input-manager.js # Unified keyboard, gamepad, and touch input abstraction with dead zones/calibration
  audio/
    engine-audio.js  # Procedural Web Audio API engine note, wind, and tire scrub synthesizer (zero external files)
  ui/
    hud.js           # Game-first HUD with 6 configurable presets (Driving, Casual, Light Racing, Competitive, Performance, Debug)
    styles.css       # Embedded game UI styling
  main.js            # Boot, fixed-timestep loop, state machine (Menu, Garage, Driving, Pause, Settings)
```

Modules such as `chunks.js`, `src/vehicle/*`, and the other recovered simulation helpers are tested independently where applicable, but are not automatically shipped features. The playable bundle includes only the dependency graph reachable from `src/main.js`.

## 4. Data Flow

1. `InputManager` samples keyboard / gamepad / touch state into normalized controls (`throttle`, `brake`, `steer`, `handbrake`, `gearUp`, `gearDown`).
2. `FixedTimestepLoop` advances `VehicleDynamics` at `dt = 1 / 120s`, with bounded catch-up after slow frames. Road elevation and surface grip are queried directly from `WorldGenerator` (single source of truth for visuals and collision).
3. The playable vertical slice currently renders deterministic segments around the player. `ChunkManager` remains a separate tested module and is not yet wired into `src/main.js`.
4. `WebGLRenderer` draws sky dome, distance/height fog, terrain, roads, lane markings, roadside signs/trees/buildings, traffic vehicles, and the player vehicle with dynamic lights and follow/cockpit cameras.
5. `HUD` updates according to the active UI preset.
6. `EngineAudio` modulates procedural oscillators from RPM, throttle, speed, and slip.

## 5. Build & Verification Pipeline

- `npm run build` (`scripts/build.mjs`): Uses esbuild to bundle the `src/main.js` dependency graph and inlines JavaScript plus `src/ui/styles.css` through `index.template.html` into `dist/drive-america.html` and `index.html`.
- `npm run screenshots` / `npm run screenshots:check`: Generates or verifies deterministic, CPU-rendered README previews in `docs/images/`; these are not WebGL captures.
- `npm test` (`tests/run-tests.mjs`): Runs integration checks for determinism, physics invariants, weight transfer, road/terrain consistency, vehicle catalog integrity, and standalone HTML compliance (no WASM, no external URLs, no remote assets).
