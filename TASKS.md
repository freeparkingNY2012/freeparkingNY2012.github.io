# DRIVE AMERICA — Task Backlog

**Status:** Living backlog (4-level numeric IDs: `<milestone>.<area>.<group>.<task>`)
**Authority:** MASTER_PROMPT.md §4, AGENT_PROTOCOL.md

Legend: `[x]` done · `[~]` in progress · `[ ]` todo

---

## 1.0.0.0 — Milestone 0: Bootstrap & Evaluation

- `[x]` `1.0.1.1` Evaluate Godot 4 web export against no-WASM constraint (`DECISIONS.md` ADR-001)
- `[x]` `1.0.1.2` Select WebGL2 via Three.js as primary non-WASM renderer (`DECISIONS.md` ADR-002)
- `[x]` `1.0.1.3` Document system architecture & module boundaries (`ARCHITECTURE.md`)
- `[x]` `1.0.1.4` Create bootstrap docs (`ROADMAP.md`, `TASKS.md`, `COMPATIBILITY_MATRIX.md`, `ASSET_MANIFEST.md`, `CURRENT_STATE.md`, `NEXT_TASK.md`)
- `[ ]` `1.0.2.1` Initialize `package.json` with pinned `three` and `esbuild` dependencies
- `[ ]` `1.0.2.2` Implement `tools/build.js` to bundle single self-contained `dist/drive-america.html`
- `[ ]` `1.0.2.3` Implement `tools/checkStandalone.js` (reject WASM, external scripts/styles/fonts/assets)

## 1.1.0.0 — Milestone 1: Vertical Slice (Playable World)

- `[ ]` `1.1.1.1` `src/core/rng.js` — deterministic seeded PRNG (mulberry32/sfc32) + stream splitting
- `[ ]` `1.1.1.2` `src/core/fixedLoop.js` — fixed-timestep accumulator (120 Hz default)
- `[ ]` `1.1.1.3` `src/core/capability.js` — WebGL2/WebGPU/device capability detection
- `[ ]` `1.1.1.4` `src/core/storage.js` — versioned localStorage save/load with safe migration
- `[ ]` `1.1.2.1` `src/world/roadGraph.js` — deterministic procedural highway centerline, elevation, lanes (single source of truth)
- `[ ]` `1.1.2.2` `src/world/terrain.js` — deterministic terrain heightfield coupled to road corridor
- `[ ]` `1.1.2.3` `src/world/chunks.js` — chunk streaming manager with predictive loading
- `[ ]` `1.1.3.1` `src/vehicle/state.js` — vehicle state & procedural vehicle spec (honesty-tagged)
- `[ ]` `1.1.3.2` `src/vehicle/physics.js` — fixed-step bicycle-model longitudinal + lateral dynamics, steering, braking, gearbox
- `[ ]` `1.1.4.1` `src/input/manager.js` — keyboard/gamepad/touch abstraction, dead zones, remapping
- `[ ]` `1.1.5.1` `src/render/renderer.js` — Three.js WebGL2 wrapper, sky/lighting, chase/hood/cockpit cameras
- `[ ]` `1.1.5.2` `src/render/worldMesh.js` — procedural road, lane markings, terrain, instanced roadside props/trees
- `[ ]` `1.1.5.3` `src/render/vehicleMesh.js` — procedural car chassis, wheels, steering/spin, brake lights
- `[ ]` `1.1.6.1` `src/ui/app.js` — game-first flow (boot, menu, garage, HUD presets, pause, settings)
- `[ ]` `1.1.6.2` `src/main.js` — entry wiring simulation, renderer, input, storage, UI
- `[ ]` `1.1.7.1` `tests/core.test.js` — Node unit tests (RNG determinism, fixed loop, storage, road graph, vehicle invariants)

## 1.2.0.0 — Milestone 2: Realistic Vehicle, Audio & World Systems

- `[ ]` `1.2.1.1` Procedural WebAudio engine/tire/wind synthesizer (`src/audio/engine.js`)
- `[ ]` `1.2.2.1` Suspension & weight-transfer model
- `[ ]` `1.2.3.1` Pacejka-style tire slip/grip model
- `[ ]` `1.2.4.1` Time-of-day lighting & dynamic weather

## 1.3.0.0 — Milestone 3: Traffic & Navigation

- `[ ]` `1.3.1.1` AI traffic following road-graph lanes
- `[ ]` `1.3.2.1` Minimap / GPS route from road graph
- `[ ]` `1.3.3.1` Multiple procedural/sourced American vehicle classes

## 1.4.0.0 — Milestone 4: Optimization & Release

- `[ ]` `1.4.1.1` Representative benchmark scene & auto quality recommendation
- `[ ]` `1.4.2.1` Measured optimization pass (ADR-008)
- `[ ]` `1.4.3.1` Copy production artifact to `index.html` for GitHub Pages and verify standalone
