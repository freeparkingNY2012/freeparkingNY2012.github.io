# DRIVE AMERICA — SYSTEM ARCHITECTURE

**Status:** Active architectural reference.
**Scope:** Defines module boundaries, data flow, and the production bundle strategy for the Drive America standalone HTML deliverable.

## 1. Hard boundaries (from SPEC §2 / MASTER_PROMPT §3)

- One self-contained `index.html` is the shipped artifact.
- No WebAssembly in shipped code.
- No required backend, network, or external asset directory at runtime.
- GitHub Pages static hosting compatible (no server-side logic).
- Procedural world is the primary content source (deterministic + streamable).

## 2. Source tree vs. shipped artifact

Development uses a modular ES2015+ source tree under `src/`. A build script
(`build.mjs`) concatenates + minifies the modules into a single inline
`<script>` and writes `index.html` with all CSS inlined. The browser never
fetches a separate `.js`, `.css`, `.wasm`, font, or texture file.

```
freeparkingNY2012.github.io/
├── index.html            # SHIPPED ARTIFACT (self-contained)
├── build.mjs             # concatenates src/ -> index.html
├── src/
│   ├── core/             # PRNG, math, ECS-lite, input, storage, events
│   ├── world/            # generator, roads, terrain, vegetation, traffic
│   ├── vehicles/         # dynamics, data, damage
│   ├── render/           # engine, shaders, sky, camera, post
│   ├── ui/               # hud, menus, presets, settings
│   ├── perf/             # benchmark + adaptive quality
│   ├── audio/            # procedural WebAudio
│   └── main.js           # bootstrap + game loop state machine
└── tests/                # Node validation harness (no browser needed)
```

## 3. Runtime module boundaries (in-bundle namespace `DA`)

| Module | Responsibility | Key exports |
|--------|----------------|-------------|
| `DA.PRNG` | Seeded determinism, value/fbm noise | `mulberry32`, `hashSeed`, `valueNoise2D`, `fbm` |
| `DA.Math` | vec3/mat4/quat helpers (no deps) | `mat4`, `vec3`, `quat` |
| `DA.Input` | Keyboard/gamepad/touch, remap, deadzones, FFB probe | `InputManager` |
| `DA.Storage` | Versioned localStorage save/load + migration | `save`, `load` |
| `DA.World` | Seed → road graph + terrain + chunks (deterministic) | `WorldGenerator` |
| `DA.Roads` | Road graph → ribbon mesh + collision + nav | `buildRoadMesh` |
| `DA.Terrain` | Heightmap field, surface query, mesh | `Terrain` |
| `DA.Vehicle` | Rigid-body-lite dynamics, fixed timestep | `Vehicle`, `stepVehicle` |
| `DA.Render` | WebGL2 context, programs, passes, post | `Renderer` |
| `DA.Sky` | Sky/atmosphere/sun/clouds | `Sky` |
| `DA.Camera` | Chase/cockpit/free cameras | `Camera` |
| `DA.UI` | HUD, menus, presets, settings DOM | `UI` |
| `DA.Perf` | Benchmark + adaptive quality | `Benchmark` |
| `DA.Audio` | Procedural engine/tyre/wind audio | `AudioEngine` |
| `DA.Game` | State machine: boot→menu→garage→drive→pause | `Game` |

## 4. Data flow (per frame)

```
Input → Game.update(dt)
  → Vehicle.step(fixedDt)            # physics, telemetry
  → World.update(playerPos)          # chunk stream in/out, traffic AI
  → Camera.update()                  # chase/cockpit
  → Render.beginFrame()
      Sky -> Terrain -> Roads -> Vegetation -> Vehicles -> Traffic
      Post (tonemap, AA, bloom, fog)
  → UI.draw()                        # HUD/presets overlay
  → Render.present()
```

Fixed-timestep accumulator decouples physics (e.g. 120 Hz) from render (rAF).

## 5. World representation

- **Seed** (string/int) → `mulberry32` stream → deterministic everything.
- **Road graph**: nodes (junctions) + edges (road segments with typology).
- **Chunks**: spatial tiles (e.g. 256 m) generated on demand around player;
  deterministic from `(chunkX, chunkZ, seed)` so reloads are stable.
- **Surfaces**: road edges carry width, crown, banking, material → consistent
  collision + navigation + rendering from one source of truth.

## 6. Rendering strategy

- **Forward rendering** with WebGL2 (chosen over deferred for simplicity,
  browser support, and to avoid G-buffer bandwidth on mobile). Recorded in
  `DECISIONS.md` with prototype evidence.
- PBR-lite material model (albedo, rough/metal, AO, normal) with a small fixed
  set of analytic lights + IBL from a procedural sky.
- Instancing for vegetation/roadside props, distance culling, manual LOD.
- Post: ACES tonemap, FXAA/SMAA, fog, optional bloom.

## 7. Determinism contract

Given the same seed + config, `WorldGenerator` and `PRNG` produce byte-identical
output with no Date/Math.random dependence. Enforced by `tests/determinism.test.mjs`.

## 8. Non-goals (current phase)

Real-world geo import, network multiplayer, offline Godot tools, and the full
optimization catalog are tracked but deferred; see `DECISIONS.md` and
`REQUIREMENT_TRACEABILITY.md`.
