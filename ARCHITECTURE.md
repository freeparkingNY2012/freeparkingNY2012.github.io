# DRIVE AMERICA — ARCHITECTURE.md

System architecture and module boundaries (Master Prompt §4, §10, §11, §12). The
shipped artifact is one HTML file; the repository keeps a modular source tree that is
concatenated and inlined at build time (DEC-004).

## Top-level layers

```
┌──────────────────────────────────────────────────────────────┐
│  UI / Game Flow (boot → menu → garage → drive → pause → settings)│
├──────────────────────────────────────────────────────────────┤
│  Game Loop (fixed-step sim @1/120 + interpolated render)        │
├──────────────────────┬───────────────────────┬─────────────────┤
│  World (procedural)  │  Vehicle Simulation    │  Traffic / AI   │
│  - seeds/PRNG        │  - longitudinal        │  (later phase)  │
│  - road network      │  - lateral/bicycle     │                 │
│  - terrain           │  - suspension          │                 │
│  - sampleSurface()   │  - powertrain          │                 │
│    single source of  │  - brakes/aero         │                 │
│    truth (DEC-002)   │                        │                 │
├──────────────────────┴───────────────────────┴─────────────────┤
│  Renderer (WebGL2 mini-engine)                                   │
│  - camera, meshes, materials, lights, post (later)               │
├──────────────────────────────────────────────────────────────┤
│  Input (keyboard / gamepad / touch / wheel adapters)             │
├──────────────────────────────────────────────────────────────┤
│  Persistence (versioned save: settings, seeds, vehicles)         │
└──────────────────────────────────────────────────────────────┘
```

## Module map (`src/`)

| Module | Responsibility | Depends on |
|--------|----------------|------------|
| `core/prng.js` | mulberry32 seeded RNG, hashing (DEC-005) | — |
| `core/math.js` | vec/mat helpers, noise (Perlin/simplex stubs) | prng |
| `world/network.js` | procedural road graph generation (deterministic) | prng, math |
| `world/terrain.js` | terrain + `sampleSurface(x,z)` single source of truth | prng, math, network |
| `world/build.js` | mesh assembly for roads/terrain/objects | world/* |
| `vehicle/specs.js` | vehicle data (verified vs estimated flagged) | — |
| `vehicle/physics.js` | longitudinal/lateral/suspension fixed-step | math, specs |
| `render/gl.js` | WebGL2 context, programs, buffers | — |
| `render/meshes.js` | mesh primitives, instancing helpers | gl |
| `render/camera.js` | chase + free cameras | math |
| `render/sky.js` | sky/atmosphere (initial gradient) | gl |
| `input/input.js` | input abstraction + device detection | — |
| `ui/flow.js` | screen state machine (boot→…→drive) | dom |
| `ui/hud.js` | HUD + presets (SPEC §9) | dom |
| `game/loop.js` | fixed-step loop, wiring | all |
| `game/main.js` | entry point | all |

## Build & test

- `tools/build.mjs` → concatenates `src/**` in dependency order, inlines `styles.css`,
  emits `dist/index.html` (single self-contained file, no remote deps, no WASM).
- `tools/gen-requirements.mjs` → parses `SPEC.md`, assigns stable IDs, writes
  `REQUIREMENT_TRACEABILITY.md`.
- `tests/*.test.mjs` → Node unit tests for pure logic (PRNG determinism, road
  connectivity, physics invariants, fixed-step behavior).
- `tools/verify-standalone.mjs` → asserts `dist/index.html` references no
  `http(s)://` runtime resources, no `.wasm`, no `<script src>`.

## Key invariants

1. `sampleSurface(x,z)` is the only ground-truth for height/normal/surface (DEC-002).
2. Simulation is fixed-step and deterministic for a given seed+inputs (DEC-003).
3. No module may import a remote resource (DEC-001, §3.1).
4. Renderer must degrade gracefully when an optional capability is absent.
