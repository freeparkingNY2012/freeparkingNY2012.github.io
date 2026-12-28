# DRIVE AMERICA — REQUIREMENT_TRACEABILITY.md

Every requirement gets a stable ID (SPEC §17) and is mapped to the atomic tasks that
implement it plus the tests that validate it. This file is the single source of truth
for requirement coverage and is regenerated/updated whenever tasks change.

ID scheme (SPEC §17): `VIS-` visual, `OPT-` optimization, `PHY-` physics, `WRL-`
world, `VEH-` vehicle, `INP-` input, `UX-` UX, `PERF-` performance, `SYS-` platform/
architecture. IDs are assigned in document order. A requirement is **covered** when a
task marks it Implemented **and** a test backs the claim; otherwise status stays
Proposed/Prototyped (honesty rule, SPEC §19).

## WRL — World and road environment

| ID | Requirement (SUM) | SPEC § | Task | Status |
|----|-------------------|--------|------|--------|
| WRL-001 | Procedural deterministic world from a seed | 3.2 | 1.3.1.1, 1.3.2.1 | Proposed |
| WRL-002 | Road network render/collision/nav share one source (`sampleSurface`) | 3.2 | 1.3.2.1 | Proposed |
| WRL-003 | Multiple road typologies | 3.1 | 2.1.1.1 | Proposed |
| WRL-004 | Intersections, interchanges, bridges, tunnels | 3.1 | 2.2.1.1 | Proposed |
| WRL-005 | Cities/towns/suburbs generation | 3.1 | 2.3.1.1 | Proposed |
| WRL-006 | Roadside objects, signs, markings | 3.1 | 2.3.2.1 | Proposed |
| WRL-007 | Chunk streaming with determinism + predictive loading | 3.2 | 2.4.1.1 | Proposed |

## VEH — Vehicles

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| VEH-001 | Vehicle selection/roster | 4.1 | 1.4.1.1 | Proposed |
| VEH-002 | Vehicle presentation (exterior/interior) | 4.2 | 5.2.1.1 | Proposed |
| VEH-003 | Mass and chassis | 6.1 | 1.4.2.1 | Proposed |
| VEH-004 | Suspension | 6.2 | 1.4.2.1 | Proposed |
| VEH-005 | Steering | 6.3 | 1.4.2.1 | Proposed |
| VEH-006 | Tires (slip, temperature, wear) | 6.4 | 3.1.1.1 | Proposed |
| VEH-007 | Engines and powertrains | 6.5 | 3.2.1.1 | Proposed |
| VEH-008 | Drivetrain and transmission | 6.6 | 3.2.1.1 | Proposed |
| VEH-009 | Braking (incl. ABS) | 6.7 | 3.3.1.1 | Proposed |
| VEH-010 | Aerodynamics | 6.8 | 3.4.1.1 | Proposed |
| VEH-011 | Driving behavior and handling | 6.11 | 3.1.1.1, 1.4.2.1 | Proposed |
| VEH-012 | Collision, damage, reliability | 6.12 | 3.5.1.1 | Proposed |
| VEH-013 | Thermal and fluid systems | 6.13 | 3.6.1.1 | Proposed |
| VEH-014 | Force feedback and peripherals | 6.14 | 6.1.1.1 | Proposed |
| VEH-015 | Verified vs estimated spec disclosure | 4.1 | 1.4.1.1 | Proposed |

## PHY — Vehicle dynamics / simulation (fixed-step numerical quality)

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| PHY-001 | Fixed timestep decoupled from render | 6.15 | 1.4.2.1 | Proposed |
| PHY-002 | Deterministic simulation for seed+inputs | 6.15 | 1.4.2.1 | Proposed |
| PHY-003 | Numerical validation (energy/speed/grip invariants) | 6.15 | 1.4.2.1 | Proposed |

## VIS — Rendering and graphics

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| VIS-001 | WebGL2 first-party renderer (no WASM) | 5.12 | 1.5.1.1 | Proposed |
| VIS-002 | Materials, textures, surface construction | 5.1 | 5.1.1.1 | Proposed |
| VIS-003 | AO, shadows, lighting | 5.2 | 5.1.2.1 | Proposed |
| VIS-004 | Reflections, shading, transparency | 5.3 | 5.1.3.1 | Proposed |
| VIS-005 | Weathering, dirt, damage, surface effects | 5.4 | 5.1.4.1 | Proposed |
| VIS-006 | Particles, smoke, distortion | 5.5 | 5.3.1.1 | Proposed |
| VIS-007 | Anti-aliasing, upscaling, resolution | 5.6 | 5.3.2.1 | Proposed |
| VIS-008 | Geometry, visibility, LOD | 5.7 | 5.4.1.1 | Proposed |
| VIS-009 | Post-processing and camera | 5.8 | 5.3.3.1 | Proposed |
| VIS-010 | Sky, atmosphere, weather visuals | 5.9 | 1.5.4.1, 5.2.2.1 | Proposed |
| VIS-011 | Vegetation, terrain, environmental objects | 5.10 | 5.2.3.1 | Proposed |
| VIS-012 | Vehicle-specific visual features | 5.11 | 5.5.1.1 | Proposed |

## OPT — Optimization

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| OPT-001 | Visibility and culling | 7.1 | 5.4.1.1 | Proposed |
| OPT-002 | LOD, geometry, mesh processing | 7.2 | 5.4.1.1 | Proposed |
| OPT-003 | Draw calls and render submission | 7.3 | 5.6.1.1 | Proposed |
| OPT-004 | Shader and material optimization | 7.4 | 5.1.1.1 | Proposed |
| OPT-005 | Lighting, shadow, reflection optimization | 7.5 | 5.1.2.1 | Proposed |
| OPT-006 | Texture and material memory | 7.6 | 5.6.2.1 | Proposed |
| OPT-007 | Post-processing optimization | 7.7 | 5.3.3.1 | Proposed |
| OPT-008 | Memory and resource lifecycle | 7.8 | 2.4.1.1 | Proposed |
| OPT-009 | CPU, threading, data layout | 7.9 | 6.2.1.1 | Proposed |
| OPT-010 | Physics and collision optimization | 7.10 | 3.5.1.1 | Proposed |
| OPT-011 | Particle optimization | 7.12 | 5.3.1.1 | Proposed |
| OPT-012 | World and environment optimization | 7.13 | 2.4.1.1 | Proposed |
| OPT-013 | Offline asset/build optimization | 7.14 | 0.2.1.1 | Implemented |
| OPT-014 | Render graph and synchronization | 7.15 | 5.6.1.1 | Proposed |
| OPT-015 | Profiling and automated optimization | 7.17 | 6.2.2.1 | Proposed |

## INP — Controls and peripherals

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| INP-001 | Keyboard input | 8 | 1.6.1.1 | Proposed |
| INP-002 | Mouse input (camera/UI) | 8 | 1.6.1.1 | Proposed |
| INP-003 | Gamepad input | 8 | 6.1.2.1 | Proposed |
| INP-004 | Touchscreen input | 8 | 6.1.3.1 | Proposed |
| INP-005 | Steering wheel / FFB adapters | 8, 6.14 | 6.1.1.1 | Proposed |
| INP-006 | Input calibration (dead-zone, sensitivity, remap) | 8 | 6.1.4.1 | Proposed |

## UX — User experience and UI presets

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| UX-001 | Video-game UX, not website layout | 9 | 1.7.1.1 | Proposed |
| UX-002 | Game-flow screens (boot→menu→garage→drive→pause→settings) | 9 | 1.7.1.1 | Proposed |
| UX-003 | HUD | 9 | 1.7.2.1 | Proposed |
| UX-004 | UI presets (arcade/standard/realistic) | 9 | 7.1.1.1 | Proposed |

## PERF — Performance

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| PERF-001 | Performance tiers (low/medium/high/ultra) | 14 | 6.2.2.1 | Proposed |
| PERF-002 | Automated performance configuration/benchmark | 11 | 6.2.2.1 | Proposed |
| PERF-003 | Performance regression testing | 11 | 7.2.1.1 | Proposed |

## SYS — Platform and architecture

| ID | Requirement | SPEC § | Task | Status |
|----|-------------|--------|------|--------|
| SYS-001 | Single self-contained HTML, no remote runtime deps | 2 | 0.2.1.1, 1.5.1.1 | Implemented (build+verify) |
| SYS-002 | No WASM | 2 | 0.2.1.1 | Implemented (verify) |
| SYS-003 | No backend/network/assets at runtime | 2 | 0.2.1.1 | Implemented (verify) |
| SYS-004 | Deterministic procedural world | 2, 3.2 | 1.3.1.1 | Proposed |
| SYS-005 | GitHub Pages static deployment | 2 | 0.2.2.1 | Implemented (static) |
| SYS-006 | Save data and persistence (versioned) | 13 | 1.8.1.1 | Proposed |
| SYS-007 | Audio engine | 12 | 6.3.1.1 | Proposed |
| SYS-008 | Compatibility / capability fallback | 16 | 0.1.1.1 | Implemented (matrix) |
| SYS-009 | Asset provenance register | 15 | 0.1.2.1 | Implemented (ASSET_MANIFEST) |

## Status summary

- **Implemented (documentation/tooling-backed):** OPT-013, SYS-001, SYS-002, SYS-003,
  SYS-005, SYS-008, SYS-009.
- **Proposed:** the remainder — Phase 1+ tasks. All carry a task and an acceptance
  criterion; none will be marked Implemented until its test passes (SPEC §19).
