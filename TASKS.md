# DRIVE AMERICA — TASK BACKLOG

Hierarchical numeric IDs, ≥4 levels, deeper where needed. One leaf = one behavior/component
(MASTER §6). No time estimates. Statuses: `done` = acceptance + validation pass (v0.1.0 unless
noted), `ready` = unblocked atomic next work, `blocked` = dependency/decision first.
Live claim records are GitHub Issues (Issue column). Template: `TASK_TEMPLATE.md`.

## Phase 1 — Bootstrap & technology evaluation
| ID | Title | Req | Status | Issue |
|---|---|---|---|---|
| 1.1.1.1 | Inventory repo + GitHub state (branches, issues, labels, remotes) | SYS | done | #49 |
| 1.1.1.2 | Assign stable requirement IDs to every SPEC bullet (generator) | SYS | done | — |
| 1.1.1.3 | Generate REQUIREMENT_TRACEABILITY.md (1,669 rows) | SYS | done | — |
| 1.1.1.4 | Create hierarchical backlog TASKS.md (this file) | SYS | done | — |
| 1.1.1.5 | Verify/create protocol labels; create first-wave GitHub Issues | SYS | done | — |
| 1.2.1.1 | Godot web-export audit → disqualify browser runtime if WASM required (ADR-001) | SYS-0002, SYS-0006 | done | — |
| 1.2.1.2 | WebGL2 custom-renderer decision + capability baseline (ADR-002) | SYS-0007, SYS-0008 | done | — |
| 1.2.1.3 | WebGPU capability probe prototype (adapter/limits report, go/no-go ADR) | VIS, OPT | ready | #25 |
| 1.2.1.4 | Three.js inline-bundle feasibility note (evidence vs ADR-002) | SYS-0007 | ready | #27 |
| 1.3.1.1 | Author ARCHITECTURE.md (systems, seams, limitations) | SYS | done | — |
| 1.3.1.2 | Author DECISIONS.md (ADR-001…006) | SYS | done | — |
| 1.3.1.3 | Author ROADMAP.md / COMPATIBILITY_MATRIX.md / ASSET_MANIFEST.md | SYS | done | — |
| 1.3.1.4 | Author TEST_PLAN.md / QUALITY_GATES.md / RELEASE_NOTES.md / README.md | SYS | done | — |

## Phase 2 — Core foundation
| ID | Title | Req | Status |
|---|---|---|---|
| 2.1.1.1 | String→uint32 seed hashing | WRL | done |
| 2.1.1.2 | Mulberry32 PRNG stream (next/range/int) | WRL | done |
| 2.1.1.3 | Seeded value noise 2D + fBm (deterministic) | WRL, VIS | done |
| 2.1.1.4 | RNG/noise determinism tests | SYS | done |
| 2.2.1.1 | Vec3/Mat4 minimal math (perspective, lookAt, multiply, invert-transpose use) | VIS | done |
| 2.3.1.1 | Fixed-step accumulator loop (120 Hz physics, clamped catch-up) | PHY | done |
| 2.3.1.2 | Framerate-independence soak test (same inputs, chunked frames ⇒ same state) | PHY | ready |
| 2.4.1.1 | Versioned save schema + defaults merge | SAV | done |
| 2.4.1.2 | Stepwise migration + corrupt-save fallback | SAV | done |
| 2.4.1.3 | localStorage adapter (browser) + in-memory fallback | SAV, SYS | done |
| 2.5.1.1 | Keyboard state + remappable bindings (capture-next-key) | INP | done |
| 2.5.1.2 | Gamepad polling: dead zones, sensitivity curves, profiles | INP | done |
| 2.5.1.3 | Touch overlay controls (steer/throttle/brake/menus) | INP, UX | done |
| 2.5.1.4 | Rumble adapter via vibrationActuator — labeled rumble, never FFB | INP | done |
| 2.6.1.1 | esbuild bundle → single inline HTML (dist + root index.html) | SYS-0001 | done |
| 2.6.1.2 | Standalone checker (external refs / WASM / imports gate) | SYS-0002, SYS-0003 | done |
| 2.6.1.3 | CI workflow: tests + build + standalone check | SYS | done |
| 2.7.1.1 | Procedural engine audio (RPM/load oscillators + filter) | AUD | done |
| 2.7.1.2 | Tire/wind noise layers + master mute/volume | AUD | done |
| 2.7.1.3 | Siren + collision/thud layer | AUD | done |

## Phase 3 — Procedural world
| ID | Title | Req | Status |
|---|---|---|---|
| 3.1.1.1 | Terrain height sampler (seeded fBm, drivable grades, finite bounds) | WRL | done |
| 3.1.1.2 | Terrain normal/slope sampling for materials + physics grade | WRL, VIS | done |
| 3.2.1.1 | Highway ring polyline (closed loop, 3-lane rental width, barriers) | WRL | done |
| 3.2.1.2 | Arterial grid polylines + intersection node/edge graph | WRL | done |
| 3.2.1.3 | Town denser grid near center (short blocks) | WRL | done |
| 3.2.1.4 | Rural curved connectors (seeded Bézier samples) | WRL | done |
| 3.2.1.5 | Graph connectivity validation (BFS all nodes reachable) + test | WRL | done |
| 3.2.1.6 | Interchange-grade highway↔arterial connectors (ramps simplified v1) | WRL | ready |
| 3.3.1.1 | Road ribbon builder (terrain-conforming, UVs for markings) | WRL, VIS | done |
| 3.3.1.2 | Intersection discs + shoulder/edge treatment | WRL, VIS | done |
| 3.4.1.1 | Surface lookup `surfaceAt` (road type / terrain, friction params) | WRL, PHY | done |
| 3.4.1.2 | Surface-consistency test (road center ⇒ road surface) | WRL | done |
| 3.5.1.1 | Vegetation scatter (seeded, road-distance rejection, instanced) | WRL, VIS | done |
| 3.5.1.2 | Building clusters at town nodes (seeded plots, instanced) | WRL, VIS | done |
| 3.5.1.3 | Streetlights along arterials; emissive at night | WRL, VIS | done |
| 3.5.1.4 | Highway barriers + gantry signs (instanced) | WRL | done |
| 3.6.1.1 | Chunk-streaming seam: generate/dispose chunks behind sampler API | WRL | ready |
| 3.6.1.2 | Predictive chunk loading from velocity/heading | WRL, OPT | ready |

## Phase 4 — Vehicle simulation
| ID | Title | Req | Status |
|---|---|---|---|
| 4.1.1.1 | Vehicle state + mass/CoG/inertia initialization from data | PHY | done |
| 4.1.1.2 | Static axle-load split test (Σ = mg, moment balance) | PHY | done |
| 4.1.1.3 | Longitudinal/lateral load transfer (accel/brake/cornering) | PHY | done |
| 4.2.1.1 | Engine torque curve + throttle response + rev limiter | PHY | done |
| 4.2.1.2 | Gearbox ratios + automatic shifting; manual mode hooks | PHY | done |
| 4.2.1.3 | Clutch launch slip cap (low-speed torque limiting) | PHY | done |
| 4.3.1.1 | Steering: Ackermann geometry, speed-sensitive assist, return | PHY | done |
| 4.4.1.1 | Tire Pacejka-inspired curve (long/lat, combined-slip circle) | PHY | done |
| 4.4.1.2 | Load sensitivity + surface/wetness grip scaling | PHY | done |
| 4.4.1.3 | Tire temperature + wear state (grip factors, hardcore wear) | PHY | done |
| 4.5.1.1 | Per-wheel suspension deflection vs surface height (spring/damper loads) | PHY | done |
| 4.6.1.1 | Aerodynamic drag + downforce (speed² forces, CoP from aero balance) | PHY | done |
| 4.7.1.1 | ABS (brake modulation at lock threshold) | PHY, SIM | done |
| 4.7.1.2 | Traction control (driven-wheel slip torque cut/brake) | PHY, SIM | done |
| 4.7.1.3 | Stability control (yaw-error corrective moment) | PHY, SIM | done |
| 4.7.1.4 | Sim-depth profiles Arcade/Assisted/Simulation/Hardcore (one model, params only) | SIM | done |
| 4.8.1.1 | Brake temperature + fade; engine heat soak (simplified state vars) | PHY | done |
| 4.9.1.1 | Physics invariant tests (stationary, accel, brake, yaw, determinism) | PHY | done |

## Phase 5 — Rendering (WebGL2)
| ID | Title | Req | Status |
|---|---|---|---|
| 5.1.1.1 | WebGL2 core: programs, uniforms, buffers, capability fail screen | VIS | done |
| 5.2.1.1 | Terrain shader (height/slope/noise blend, wetness, fog) | VIS | done |
| 5.3.1.1 | Road shader (procedural UV markings, wet specular) | VIS | done |
| 5.4.1.1 | Sky/sun/moon gradient + stars; time-of-day sun path | VIS | done |
| 5.4.1.2 | Fog (distance+height blend) tied to weather/time | VIS | done |
| 5.5.1.1 | Instanced props: trees, buildings, lights, barriers, signs | VIS, OPT | done |
| 5.6.1.1 | Vehicle meshes (body/glass/trim/wheels, steer+spin, lights emissive) | VEH, VIS | done |
| 5.6.1.2 | Brake-light/headlight intensity + police lightbar flash | VIS | done |
| 5.7.1.1 | Directional shadow map (PCF, follow-player, quality-scaled) | VIS, OPT | done |
| 5.8.1.1 | Rain streaks + road/terrain wetness response | VIS, PHY | done |
| 5.9.1.1 | Cameras: chase, cockpit/hood, orbit, free-debug | UX | done |
| 5.10.1.1 | ACES-style tonemap + gamma in-shader; render-scale control | VIS | done |
| 5.11.1.1 | FXAA/TAA evaluation spike (measured decision record) | VIS, OPT | ready |
| 5.12.1.1 | Baked-lighting feasibility study for procedural world (no bake before 3.6.x) | VIS | blocked |

## Phase 6 — Traffic & police
| ID | Title | Req | Status |
|---|---|---|---|
| 6.1.1.1 | Traffic pool on route loops (ring/grid loops, lane offset RH traffic) | WRL | done |
| 6.1.1.2 | Car-following gap control (leader/speed matching population) | WRL | done |
| 6.1.2.1 | Full graph routing (edge→edge pathing replace loops) | WRL | ready |
| 6.1.2.2 | Intersection right-of-way + traffic-light behavior | WRL | ready |
| 6.2.1.1 | Density/traffic quality scaling + spawn/despawn budgets | PERF, OPT | done |
| 6.3.1.1 | Police unit: spawn, pursuit steering, speed-triggered activation | WRL, VEH | done |
| 6.3.1.2 | Law-enforcement interaction outcomes (warning/stop states) | WRL, UX | ready |

## Phase 7 — Vehicle content
| ID | Title | Req | Status |
|---|---|---|---|
| 7.1.1.1 | Vehicle data schema (dimensions, mass, powertrain, tires, aero) | VEH | done |
| 7.1.1.2 | Provenance fields: specSource + confidence per vehicle | VEH, SYS | done |
| 7.1.2.1 | Manufacturer-source validation: raise one entry estimated→manufacturer | VEH | ready |
| 7.2.1.1 | Initial roster ×6 across muscle/sports/daily/EV classes (estimated) | VEH | done |
| 7.2.1.2 | Roster expansion (trucks, classics, hypercars) with same schema | VEH | ready |
| 7.3.1.1 | Per-vehicle paint/aero/body-variant presentation hooks | VEH, VIS | done |

## Phase 8 — Game experience
| ID | Title | Req | Status |
|---|---|---|---|
| 8.1.1.1 | Boot/loading screen → main menu | UX | done |
| 8.1.1.2 | Garage + vehicle selection (specs + confidence shown) | UX, VEH | done |
| 8.1.1.3 | World entry setup (seed, time of day, weather) | UX, WRL | done |
| 8.1.1.4 | Pause menu (resume/settings/restart-to-menu) | UX | done |
| 8.1.1.5 | Save/resume (settings, input, vehicle, world, progress) | UX, SAV | done |
| 8.2.1.1 | HUD preset Driving (minimal) | UX | done |
| 8.2.1.2 | HUD preset Casual (+ minimap, assists hints) | UX | done |
| 8.2.1.3 | HUD preset Light Racing (gear/timing/basic telemetry) | UX | done |
| 8.2.1.4 | HUD preset Competitive Racing (tire/vehicle telemetry) | UX | done |
| 8.2.1.5 | HUD preset Performance Monitoring (FPS/frame ms/draws/memory-if-exposed) | UX, PERF | done |
| 8.2.1.6 | HUD preset Debugging (coords/seed/chunk/physics/render diagnostics) | UX | done |
| 8.3.1.1 | Settings tabs: Graphics/Audio/Input/Simulation/Performance | UX | done |
| 8.3.1.2 | Input configuration UI (rebind, dead zone, sensitivity, gamepad status) | UX, INP | done |

## Phase 9 — Performance system
| ID | Title | Req | Status |
|---|---|---|---|
| 9.1.1.1 | Capability detection report (WebGL2, DPR, cores, memory-if-exposed) | PERF | done |
| 9.2.1.1 | Measured benchmark runner (scripted path, median/p95 frame time) | PERF | done |
| 9.2.1.2 | Recommendation engine → quality preset (honest limits, no fabricated GPU time) | PERF | done |
| 9.3.1.1 | Quality presets Low/Med/High/Ultra + custom overrides | PERF | done |
| 9.3.1.2 | Adaptive resolution from measured frame times (bounded) | PERF, OPT | done |
| 9.4.1.1 | Perf counters: FPS, frame ms, draw calls, triangles (renderer stats) | PERF | done |

## Phase 10 — Audio completion
| ID | Title | Req | Status |
|---|---|---|---|
| 10.1.1.1 | Engine/intake/exhaust layers by RPM+load (procedural core) | AUD | done |
| 10.1.1.2 | Tire/road/wind/suspension/collision layers | AUD | done |
| 10.1.1.3 | Interior/exterior acoustic switch (cockpit vs chase gain/filter) | AUD | ready |
| 10.1.1.4 | Spatialized traffic/police cues where supported | AUD | ready |

## Phase 11 — Release engineering
| ID | Title | Req | Status |
|---|---|---|---|
| 11.1.1.1 | Standalone/No-WASM gate in CI | SYS | done |
| 11.1.1.2 | Build-reproducibility check (committed index.html matches build) | SYS | ready |
| 11.2.1.1 | GitHub Pages verification (published URL loads offline-capable single file) | SYS | done |
| 11.3.1.1 | Release v0.1.0 (tag, notes, attached standalone artifact) | SYS | done |

## Phase 12 — Research tracks (never block the spine)
| ID | Title | Req | Status |
|---|---|---|---|
| 12.1.1.1 | WebHID torque force-feedback research (device survey + permission model) | INP, PHY | ready |
| 12.2.1.1 | Neural/learned techniques survey (SPEC §7.16) — classify, no blind implementation | OPT, VIS | ready |
| 12.3.1.1 | Exact real-world geography mode feasibility (separate optional mode) | WRL | ready |

## How to claim work
Per AGENT_PROTOCOL: inspect Issues → set `status:ready`→work on `task/<id>-<slug>` branch
(session branch rules may override naming) → label `status:claimed` → implement only scope →
validate → PR → `status:review` → merge → `status:done`, update this file + traceability.

## First-wave GitHub Issues (created at v0.1.0 bootstrap)
Ready/next: 1.2.1.3→#25 · 1.2.1.4→#27 · 2.3.1.2→#28 · 3.6.1.1→#29 · 3.2.1.6→#32 ·
6.1.2.1→#33 · 6.1.2.2→#35 · 6.3.1.2→#36 · 7.1.2.1→#38 · 7.2.1.2→#40 · 5.11.1.1→#42 ·
10.1.1.3→#43 · 12.1.1.1→#45 · 11.1.1.2→#47.
Delivered in v0.1.0 (status:done): 1.1.1.1→#49 · 2.1.1.1→#50 · 3.1.1.1→#51 · 4.1.1.1→#54 · 5.1.1.1→#55.
Remaining leaf tasks above convert to Issues as they are claimed (one atomic task per Issue).
