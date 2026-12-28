# DRIVE AMERICA — System Architecture

**Status:** Living architecture document
**Authority:** SPEC.md, DECISIONS.md

---

## 1. System overview

Drive America is a single-player, browser-native, procedurally generated American open-world driving simulator. The production artifact is **one self-contained HTML file** with no backend, no WASM, no external runtime dependencies, and no network requirement. Development uses a modular source tree (`src/`) bundled by `tools/build.js` into `dist/drive-america.html`.

```
┌─────────────────────────────────────────────────────────────┐
│  Standalone HTML (dist/drive-america.html)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐  │
│  │  UI / UX │  │ Renderer │  │  World   │  │  Vehicle   │  │
│  │  (DOM)   │◄─┤ WebGL2   │◄─┤ Generator│  │ Simulation │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────┬──────┘  │
│       │             │             │              │         │
│       └─────────────┴──────┬──────┴──────────────┘         │
│                            │                                │
│                    ┌───────┴────────┐                       │
│                    │  Fixed-step    │                       │
│                    │  Simulation    │                       │
│                    │  Core          │                       │
│                    └────────────────┘                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
│  │  Input   │  │  Audio   │  │  Save /  │                   │
│  │  Abstraction│ │ (WebAudio)│ │  Storage │                   │
│  └──────────┘  └──────────┘  └──────────┘                   │
└─────────────────────────────────────────────────────────────┘
         Development only (never shipped):
         tools/ (build, checks) · tests/ · prototypes/
```

## 2. Module boundaries

| Module | Path | Responsibility | Must not depend on |
|---|---|---|---|
| Core RNG | `src/core/rng.js` | Deterministic seeded PRNG (mulberry32 + sfc32), hashing, stream splitting | Rendering, DOM |
| Fixed loop | `src/core/fixedLoop.js` | Fixed-timestep accumulator, decoupled sim/render | Rendering details |
| Capability | `src/core/capability.js` | Detect WebGL2/WebGPU, extensions, device tiers; honest fallbacks | Gameplay |
| Storage | `src/core/storage.js` | Versioned localStorage save/load with migration | Rendering |
| Benchmark | `src/core/benchmark.js` | Representative scenes, frame-time measurement, quality recommendation | UI styling |
| World gen | `src/world/` | Road graph, terrain, chunks, roadside placement; single source of truth | Vehicle physics internals |
| Vehicle sim | `src/vehicle/` | State, bicycle-model dynamics, tire/suspension/engine stubs that grow per task | Rendering |
| Renderer | `src/render/` | Three.js WebGL2 wrapper, materials, LOD/instancing, quality scaling | Gameplay rules |
| Input | `src/input/` | Keyboard/gamepad/touch abstraction, remapping, calibration | Rendering |
| UI | `src/ui/` | Game-first flow: boot, menu, garage, HUD presets, pause, settings | Physics internals |
| Audio | `src/audio/` | WebAudio procedural engine/tire/wind (added per task) | Rendering |

**Rules:**
- Simulation (`src/vehicle/`, `src/world/`) never imports Three.js or DOM. It operates on plain data so it is unit-testable in Node.
- Rendering reads simulation state; it never writes physics state.
- UI reads state and emits intents (e.g., `requestDrive(seed)`); it never mutates physics directly.
- All cross-module communication uses explicit interfaces documented in code headers.

## 3. Determinism and world identity

- World identity = `(seed, configVersion, generatorVersion)`.
- All procedural generation flows from `rng.js` streams. Same identity ⇒ same road graph, terrain heights, and roadside placement.
- `roadGraph.js` is the single source of truth: road centerlines, lanes, elevation, and surface data are generated once and shared by rendering, collision, navigation, and surface physics. Visual-only roads without collision/navigation are prohibited (MASTER_PROMPT.md §11).
- Chunk streaming: world is divided into chunks; chunks generate deterministically on demand and unload beyond range. Predictive loading prioritizes chunks ahead of travel direction.

## 4. Simulation

- Fixed timestep (default 120 Hz). Accumulator pattern: `while (acc >= dt) step(dt)`.
- Vehicle model starts as a kinematic bicycle model (longitudinal + lateral), then grows per task toward SPEC.md §6 systems (suspension, tire Pacejka-style curves, powertrain, aero, thermal). Each system is a separate module with unit tests and invariants.
- Simulation depth profiles (Arcade/Assisted/Simulation/Hardcore) configure assists and complexity on the same underlying model; they never swap to an unrelated model (MASTER_PROMPT.md §12, §15).
- Telemetry: speed, gear, RPM, tire temps, G-forces, and frame-time percentiles are recorded for HUD presets and validation.

## 5. Rendering

- Primary: WebGL2 via Three.js (ADR-002). WebGPU detected, optional future path.
- Procedural materials (canvas-generated textures, no external assets). Instancing for trees/props/traffic. LOD + frustum culling + distance culling.
- Quality tiers scale resolution, shadows, reflections, vegetation/traffic density, and post-processing. Adaptive quality only when measured to help without unacceptable instability.
- No deferred/forward mixing without prototype evidence. Baked lighting investigated against procedural generation + dynamic weather/time-of-day.

## 6. Input

- Abstraction layer maps keyboard, gamepad, touch, and (where feasible) wheel/pedal/shifter devices to a common control state (steer, throttle, brake, handbrake, gear).
- Remapping, dead zones, sensitivity curves, steering range, and pedal calibration are user-configurable and persisted.
- Rumble (Gamepad API) is implemented where supported; true torque FFB is a separate adapter with honest limitations (ADR-009).

## 7. UI / UX

Game-first flow (SPEC.md §9): Boot/Loading → Main Menu → Garage/Vehicle Select → World Entry → Driving HUD → Pause → Settings/Input/Performance/Simulation → Save/Resume.

Six configurable HUD presets: Driving, Casual, Light Racing, Competitive Racing, Performance Monitoring, Debugging. Presets are widget mixes, not mutually exclusive modes.

## 8. Persistence

Browser-native `localStorage` (versioned schema, safe migration). Stores settings, input profiles, selected vehicle, world seed, benchmark profiles, and preferences. No backend, no cookies required beyond storage consent.

## 9. Build and distribution

- `npm run build` → `dist/drive-america.html` (single file, inlined JS/CSS, procedural data only).
- `npm run check:standalone` → fails on WASM, external runtime refs, remote fonts/textures/audio, or network-required code paths.
- `npm test` → Node unit tests (determinism, physics invariants, save/load, input mapping).
- GitHub Pages serves the repo root; the production file is copied to `index.html` at release time (see RELEASE_NOTES.md). Development preview uses `python3 -m http.server` or the Arena live preview.

## 10. Performance

- Benchmark system detects capabilities, runs representative scenes, measures real frame times, tests quality settings, identifies bottlenecks, recommends a configuration, and allows manual override. No fabricated results.
- Optimization policy (ADR-008): measure → isolate → compare → retain only with evidence.
