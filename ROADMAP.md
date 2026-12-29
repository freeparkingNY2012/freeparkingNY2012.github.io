# DRIVE AMERICA — ROADMAP

Ordered project phases and dependencies. No time estimates, durations,
deadlines, or schedules are used (MASTER_PROMPT §4). Each phase lists its
workstreams and the task-tree prefixes in `TASKS.md`.

## Phase 1 — Bootstrap and foundation (`1.x`)

**Dependencies:** none.

- **1.1 Specification and documentation bootstrap** — SPEC preservation and
  requirement IDs, traceability, architecture, decisions, compatibility
  matrix, asset manifest, task template, task index, roadmap, test plan,
  quality gates, release notes, current-state documents, GitHub backlog.
- **1.2 Technology evaluation** — Godot WASM export verification; WebGL2/WebGPU
  capability probe; renderer architecture selection.
- **1.3 Tooling foundation** — standalone build pipeline, test harness,
  artifact self-containment validator, static preview server.
- **1.4 Core foundations** — math library, deterministic PRNG, configuration
  system, save/persistence, event emitter, fixed-timestep clock.

**Exit criteria:** repository carries the full documentation set; the build
pipeline produces a valid self-contained HTML skeleton; the test harness and
artifact validator run; core foundation modules pass unit tests.

## Phase 2 — Procedural world (`2.x`)

**Dependencies:** Phase 1 core foundations (RNG, math, config).

- **2.1 Terrain** — noise, heightfields, terrain classification.
- **2.2 Road network** — hierarchy, graph, intersections, interchanges,
  geometry, surface/collision data.
- **2.3 Chunks and streaming** — chunk pipeline, predictive loading,
  deterministic regeneration.
- **2.4 Environment** — vegetation, roadside objects, buildings, weather
  state.

**Exit criteria:** a seeded world generates deterministically; road graph is
connected; chunks stream around the player; world data is testable headlessly.

## Phase 3 — Rendering (`3.x`)

**Dependencies:** Phase 1 tooling; Phase 2 world data.

- **3.1 Renderer core** — WebGL2 context/capability detection, shader
  management, camera.
- **3.2 Sky and atmosphere** — procedural sky, sun/moon, clouds, haze.
- **3.3 Terrain rendering** — heightfield meshes, LOD, texturing.
- **3.4 Road rendering** — instanced road segments, markings, surface tint.
- **3.5 Vehicle rendering** — body, wheels, glass, lights.
- **3.6 Lighting and shadows** — sun lighting, shadows, dynamic lights.
- **3.7 Post-processing** — tonemapping, grading, bloom, weather effects.
- **3.8 HUD rendering** — canvas HUD and DOM overlays.

**Exit criteria:** a rendered world is visible and navigable with the camera;
capability fallbacks verified.

## Phase 4 — Vehicle simulation (`4.x`)

**Dependencies:** Phase 1 core; Phase 2 roads/surfaces.

- **4.1 Vehicle model** — state, mass, tires, suspension, steering,
  powertrain, transmission, brakes, aero, collision/damage, thermal.
- **4.2 Simulation integration** — fixed-timestep loop, telemetry,
  validation.

**Exit criteria:** the player vehicle drives on generated roads with coherent,
tested dynamics; physics invariants hold under the test suite.

## Phase 5 — Traffic and police (`5.x`)

**Dependencies:** Phase 2 road network; Phase 4 vehicle model.

- **5.1 Traffic** — spawning/routing, lane behavior, intersections, LOD.
- **5.2 Police** — patrol, law-enforcement interaction, pursuit.

**Exit criteria:** civilian traffic drives the network; police spawn and
interact; density scales with quality tiers.

## Phase 6 — Game experience (`6.x`)

**Dependencies:** Phases 1–5.

- **6.1 Game flow** — boot, menu, garage, vehicle selection, world entry,
  HUD, pause, settings, save/resume.
- **6.2 UI presets** — six configurable presets with widget mixing.
- **6.3 Simulation depth** — profiles and assists configuration.
- **6.4 Audio** — synthesis core, engine, tire/road/wind/impact.

**Exit criteria:** a complete game-first loop from boot to driving and back,
configurable across presets and simulation profiles.

## Phase 7 — Performance (`7.x`)

**Dependencies:** Phases 3–6.

- **7.1 Benchmark system** — detection, measurement, recommendation.
- **7.2 Adaptive quality** — controller and quality tiers.

**Exit criteria:** measurable benchmark runs; adaptive quality improves
measured performance without unacceptable instability.

## Phase 8 — Packaging, validation, release (`8.x`)

**Dependencies:** Phases 1–7.

- **8.1 Standalone packaging** — final build pipeline and artifact.
- **8.2 Regression and release** — full regression gate, release workflow,
  limitations tracking.

**Exit criteria:** a verified, runnable standalone artifact is released with
complete test evidence; the cycle continues to the next ready task.
