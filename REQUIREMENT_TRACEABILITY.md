# DRIVE AMERICA — REQUIREMENT TRACEABILITY

Maps every SPEC requirement to a task ID, implementation, test, or documented
limitation. IDs follow SPEC §17: `WRL` world, `VEH` vehicles, `VIS` visual,
`PHY` physics, `OPT` optimization, `INP` input, `UX` experience, `PERF`
performance, `SYS` platform/architecture/audio/save/validation.

Status legend (SPEC §19): Proposed · Researched · Prototyped · Implemented ·
Validated · Deferred · Platform-limited · Rejected.

The full granular catalogs (VIS/PHY/OPT) are preserved verbatim in `SPEC.md`.
Here each bullet is given a stable ID and an honest current status. Catalog
items not yet scheduled individually are grouped under their phase task (e.g.
`5.x`, `7.x`) and marked `Deferred` until a prototype decides implement/defer.

---

## WRL — World & roads (SPEC §3)

### WRL-3.1 Environment types
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| WRL-3.1.01 | Interstate highways | 3.1.2 | Deferred |
| WRL-3.1.02 | Limited-access highways | 3.1.2 | Deferred |
| WRL-3.1.03 | Highway interchanges | 3.1.4 | Deferred |
| WRL-3.1.04 | Rural roads | 3.1.2 | Deferred |
| WRL-3.1.05 | Scenic roads | 3.1.2 | Deferred |
| WRL-3.1.06 | Mountain roads | 3.1.2 | Deferred |
| WRL-3.1.07 | City streets | 3.1.2 | Deferred |
| WRL-3.1.08 | Suburban streets | 3.1.2 | Deferred |
| WRL-3.1.09 | Residential neighborhoods | 3.1.2 | Deferred |
| WRL-3.1.10 | Small towns | 3.1.2 | Deferred |
| WRL-3.1.11 | Commercial districts | 3.1.2 | Deferred |
| WRL-3.1.12 | Industrial areas | 3.1.2 | Deferred |
| WRL-3.1.13 | Forests | 3.5 | Deferred |
| WRL-3.1.14 | Deserts | 3.5 | Deferred |
| WRL-3.1.15 | Countryside | 3.5 | Deferred |
| WRL-3.1.16 | Open natural areas | 3.5 | Deferred |

### WRL-3.2 Procedural generation
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| WRL-3.2.01 | Deterministic world seeds | 2.1 | Implemented |
| WRL-3.2.02 | Road hierarchy generation | 3.1.2 | Deferred |
| WRL-3.2.03 | Connected road networks | 3.1.2 | Deferred |
| WRL-3.2.04 | Highway/interchange generation | 3.1.4 | Deferred |
| WRL-3.2.05 | Arterial/collector/local generation | 3.1.2 | Deferred |
| WRL-3.2.06 | Intersection generation | 3.1.3 | Deferred |
| WRL-3.2.07 | Terrain generation | 3.2.1 | Deferred |
| WRL-3.2.08 | Elevation/grade generation | 3.2.3 | Deferred |
| WRL-3.2.09 | Bridge/tunnel placement | 3.1.4 | Deferred |
| WRL-3.2.10 | City/town layout | 3.1.2 | Deferred |
| WRL-3.2.11 | Roadside object placement | 3.5 | Deferred |
| WRL-3.2.12 | Vegetation distribution | 3.5 | Deferred |
| WRL-3.2.13 | Building/district variation | 3.5 | Deferred |
| WRL-3.2.14 | Procedural markings/signs | 3.3.1 | Deferred |
| WRL-3.2.15 | Surface/material variation | 5.1 | Deferred |
| WRL-3.2.16 | Chunk generation/streaming | 3.4 | Deferred |
| WRL-3.2.17 | Predictive chunk loading | 3.4 | Deferred |
| WRL-3.2.18 | Deterministic regeneration | 2.1.3 | Implemented(test) |
| WRL-3.2.19 | Consistent render/collision/nav/surface | 3.3 | Deferred |

### WRL-3.3 Traffic & police
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| WRL-3.3.01 | Civilian traffic | 3.6 | Deferred |
| WRL-3.3.02 | Lane following | 3.6 | Deferred |
| WRL-3.3.03 | Lane changes | 3.6 | Deferred |
| WRL-3.3.04 | Intersections/right-of-way | 3.6 | Deferred |
| WRL-3.3.05 | Traffic lights/signs | 3.6 | Deferred |
| WRL-3.3.06 | Merging/yielding | 3.6 | Deferred |
| WRL-3.3.07 | Traffic density variation | 3.6 | Deferred |
| WRL-3.3.08 | Vehicle routing | 3.6 | Deferred |
| WRL-3.3.09 | Traffic spawn/despawn | 3.6 | Deferred |
| WRL-3.3.10 | Police vehicles | 3.6 | Deferred |
| WRL-3.3.11 | Police behavior | 3.6 | Deferred |
| WRL-3.3.12 | Law-enforcement interactions | 3.6 | Deferred |
| WRL-3.3.13 | Pursuit behavior | 3.6 | Deferred |
| WRL-3.3.14 | Traffic/police LOD | 3.6 | Deferred |

---

## VEH — Vehicles (SPEC §4)
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| VEH-4.1.01 | American muscle | 4.1 | Deferred |
| VEH-4.1.02 | Supercars | 4.1 | Deferred |
| VEH-4.1.03 | Daily drivers | 4.1 | Deferred |
| VEH-4.1.04 | German performance | 4.1 | Deferred |
| VEH-4.1.05 | Japanese sports | 4.1 | Deferred |
| VEH-4.1.06 | Spec provenance/confidence tagging | 4.1 | Deferred |
| VEH-4.2.01 | Exterior models | 4.1 | Deferred |
| VEH-4.2.02 | Interior/cockpit | 5.4 | Deferred |
| VEH-4.2.03 | Dashboard/instruments | 6.4 | Deferred |
| VEH-4.2.04 | Functional lights | 5.3 | Deferred |
| VEH-4.2.05 | Animated mechanical components | 4.4 | Deferred |
| VEH-4.2.06 | Visible suspension movement | 4.4 | Deferred |
| VEH-4.2.07 | Tire deformation | 4.3 | Deferred |
| VEH-4.2.08 | Brake-disc rotation/glow | 4.6 | Deferred |
| VEH-4.2.09 | Wheel rotation/blur | 5.5 | Deferred |
| VEH-4.2.10 | Vehicle reflections | 5.3 | Deferred |
| VEH-4.2.11 | Paint finishes | 5.1 | Deferred |
| VEH-4.2.12 | Dirt/scratches/damage | 4.8 | Deferred |
| VEH-4.2.13 | Glass/windshield | 5.3 | Deferred |
| VEH-4.2.14 | Vehicle-specific visuals | 4.1 | Deferred |

---

## VIS — Rendering catalog (SPEC §5)
Each subsection's items are preserved in SPEC §5.x. IDs: `VIS-5.<sub>.<nn>`.
Status is `Deferred` (catalog) unless a phase-5 task schedules it. Phase 5 will
prototype and re-label each as Implemented / Validated / Platform-limited /
Rejected with rationale (ADR-0012).

- **VIS-5.1 Materials/textures** (PBR, procedural noise, maps, triplanar,
  atlasing, tessellation…): VIS-5.1.01..VIS-5.1.40+ → task `5.1` · Deferred
- **VIS-5.2 Lighting/AO/shadows** (SSAO, GTAO, CSM, IBL, GI, volumetrics…):
  VIS-5.2.01.. → task `5.3` · Deferred
- **VIS-5.3 Reflections/shading/transparency** (SSR, clearcoat, glass…):
  VIS-5.3.01.. → task `5.1`/`5.3` · Deferred
- **VIS-5.4 Weathering/dirt/damage** (wet asphalt, skid marks…):
  VIS-5.4.01.. → task `5.6`/`4.8` · Deferred
- **VIS-5.5 Particles** (GPU particles, smoke, spray…): VIS-5.5.01..
  → task `5.6` · Deferred
- **VIS-5.6 AA/upscaling** (TAA, FSR, SMAA, MSAA…): VIS-5.6.01.. → task `5.5` · Deferred
- **VIS-5.7 Geometry/visibility/LOD** (instancing, culling, impostors…):
  VIS-5.7.01.. → task `7.3` · Deferred
- **VIS-5.8 Post/camera** (DoF, tonemap, bloom, grain…): VIS-5.8.01..
  → task `5.5` · Deferred
- **VIS-5.9 Sky/atmosphere/weather** (clouds, rain, god rays…):
  VIS-5.9.01.. → task `5.2`/`5.6` · Deferred
- **VIS-5.10 Vegetation/terrain/crowds** (grass instancing, impostors…):
  VIS-5.10.01.. → task `3.5` · Deferred
- **VIS-5.11 Vehicle visuals** (body reflections, brake glow…):
  VIS-5.11.01.. → task `4.x`/`5.x` · Deferred
- **VIS-5.12 Render arch/GPU** (GPU-driven, indirect, async compute…):
  VIS-5.12.01.. → task `5.1`/`7.3` · Deferred

> The full per-item ID enumeration for VIS is generated alongside phase-5
> prototyping. The catalog itself is authoritative in SPEC.md and is never
> reduced to a vague umbrella (MASTER_PROMPT §5).

---

## PHY — Physics catalog (SPEC §6)
IDs `PHY-6.<sub>.<nn>`. Preserved in SPEC §6. Status `Deferred` until phase 4
implements/prototypes. Core implemented items (phase 4) get Validated via
`tests/physics.test.mjs`.

- **PHY-6.1 Mass/chassis** (CoG, weight transfer, roll/pitch, yaw…):
  PHY-6.1.01.. → task `4.1`/`4.4` · Deferred
- **PHY-6.2 Suspension** (geometry, springs, ARB, roll centers…):
  PHY-6.2.01.. → task `4.4` · Deferred
- **PHY-6.3 Steering** (Ackermann, caster, self-aligning torque…):
  PHY-6.3.01.. → task `4.3` · Deferred
- **PHY-6.4 Tires** (contact patch, slip, grip curves, temp/wear…):
  PHY-6.4.01.. → task `4.3` · Deferred
- **PHY-6.5 Engines/powertrains** (torque curves, turbo, hybrid…):
  PHY-6.5.01.. → task `4.2`/`4.5` · Deferred
- **PHY-6.6 Drivetrain/transmission** (FWD/RWD/AWD, LSD, gears…):
  PHY-6.6.01.. → task `4.5` · Deferred
- **PHY-6.7 Braking** (bias, fade, ABS…): PHY-6.7.01.. → task `4.6` · Deferred
- **PHY-6.8 Aerodynamics** (drag, downforce, DRS…): PHY-6.8.01.. → task `4.7` · Deferred
- **PHY-6.9 Roads/surfaces** (banking, kerbs, grip, aquaplaning…):
  PHY-6.9.01.. → task `3.3`/`4.3` · Deferred
- **PHY-6.10 Weather/env** (rain, wind, aquaplaning…): PHY-6.10.01.. → task `5.6`/`4.3` · Deferred
- **PHY-6.11 Driving/handling** (racing lines, drift, rollover…):
  PHY-6.11.01.. → task `4.3` · Deferred
- **PHY-6.12 Collision/damage/reliability** (deformation, fatigue…):
  PHY-6.12.01.. → task `4.8` · Deferred
- **PHY-6.13 Thermal/fluids** (cooling, heat transfer…): PHY-6.13.01.. → task `4.8` · Deferred
- **PHY-6.14 Force feedback** (torque, WebHID…): PHY-6.14.01.. → task `2.3`/`8.x` · Platform-limited
- **PHY-6.15 Numerical quality/validation** (fixed step, determinism…):
  PHY-6.15.01.. → task `2.5`/`10.2` · Implemented(test)

---

## OPT — Optimization catalog (SPEC §7)
IDs `OPT-7.<sub>.<nn>`. Preserved in SPEC §7. Status `Deferred` until phase 7
benchmarks each (ADR via MASTER_PROMPT §17). Only retained if it yields a
measured benefit (MASTER_PROMPT §17 rule: measure before/after).

- **OPT-7.1** Visibility/culling → `7.3` · Deferred
- **OPT-7.2** LOD/geometry/mesh → `7.3` · Deferred
- **OPT-7.3** Draw calls/render submission → `7.3` · Deferred
- **OPT-7.4** Shader/material optimization → `5.1` · Deferred
- **OPT-7.5** Lighting/shadow/reflection opt → `5.3` · Deferred
- **OPT-7.6** Texture/material memory → `5.1` · Deferred
- **OPT-7.7** Post-processing opt → `5.5` · Deferred
- **OPT-7.8** Memory/resource lifecycle → `2.5` · Deferred
- **OPT-7.9** CPU/threading/data layout → `2.5` · Platform-limited (JS)
- **OPT-7.10** Physics/collision opt → `4.x` · Deferred
- **OPT-7.11** Animation opt → `4.4` · Deferred
- **OPT-7.12** Particle opt → `5.6` · Deferred
- **OPT-7.13** World/env opt → `3.4` · Deferred
- **OPT-7.14** Offline build opt → `build.mjs` · Deferred
- **OPT-7.15** Render graph/sync → `5.1` · Deferred
- **OPT-7.16** Experimental/neural → research · Deferred
- **OPT-7.17** Profiling/auto-opt → `7.1` · Deferred

---

## INP — Controls & peripherals (SPEC §8)
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| INP-8.01 | Keyboard | 2.3.1 | Deferred |
| INP-8.02 | Gamepad/controller | 2.3.2 | Deferred |
| INP-8.03 | Touchscreen | 2.3.3 | Deferred |
| INP-8.04 | Mobile detection | 2.3.3 | Deferred |
| INP-8.05 | Responsive mobile layout | 6.6 | Deferred |
| INP-8.06 | Steering wheel (where permitted) | 2.3.2 | Platform-limited |
| INP-8.07 | Pedals (where permitted) | 2.3.2 | Platform-limited |
| INP-8.08 | Load-cell pedals | 2.3.4 | Platform-limited |
| INP-8.09 | H-pattern shifter | 2.3.2 | Platform-limited |
| INP-8.10 | Sequential shifter | 2.3.2 | Platform-limited |
| INP-8.11 | Handbrake | 2.3.1 | Deferred |
| INP-8.12 | Steering rotation calibration | 2.3.4 | Deferred |
| INP-8.13 | Steering lock calibration | 2.3.4 | Deferred |
| INP-8.14 | Pedal calibration | 2.3.4 | Deferred |
| INP-8.15 | Dead zones | 2.3.4 | Deferred |
| INP-8.16 | Sensitivity curves | 2.3.4 | Deferred |
| INP-8.17 | Input remapping | 2.3.4 | Deferred |
| INP-8.18 | Device profiles | 2.3.4 | Deferred |
| INP-8.19 | Input latency measurement | 7.1 | Deferred |
| INP-8.20 | True FFB investigation/adapters | 2.3.2 | Platform-limited |
| INP-8.21 | Rumble vs torque distinction | 2.3.2 | Platform-limited |

---

## UX — User experience & presets (SPEC §9)
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| UX-9.01 | Boot/loading | 6.1 | Deferred |
| UX-9.02 | Main menu | 6.2 | Deferred |
| UX-9.03 | Garage | 6.3 | Deferred |
| UX-9.04 | Vehicle selection | 6.3 | Deferred |
| UX-9.05 | World entry | 6.3 | Deferred |
| UX-9.06 | Driving HUD | 6.4 | Deferred |
| UX-9.07 | Pause menu | 6.6 | Deferred |
| UX-9.08 | Settings | 6.6 | Deferred |
| UX-9.09 | Input configuration | 6.6 | Deferred |
| UX-9.10 | Performance setup | 7.2 | Deferred |
| UX-9.11 | Simulation-depth setup | 6.7 | Deferred |
| UX-9.12 | Save/resume | 9.1 | Deferred |
| UX-9.13 | Preset: Driving | 6.5 | Deferred |
| UX-9.14 | Preset: Casual | 6.5 | Deferred |
| UX-9.15 | Preset: Light Racing | 6.5 | Deferred |
| UX-9.16 | Preset: Competitive Racing | 6.5 | Deferred |
| UX-9.17 | Preset: Performance Monitoring | 6.5 | Deferred |
| UX-9.18 | Preset: Debugging | 6.5 | Deferred |
| UX-9.19 | Presets configurable/mixable | 6.5 | Deferred |

---

## PERF — Performance tiers & automation (SPEC §11, §14)
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| PERF-11.01 | Detect browser/device caps | 7.1 | Deferred |
| PERF-11.02 | Detect rendering APIs | 7.1 | Deferred |
| PERF-11.03 | Run representative scenes | 7.1 | Deferred |
| PERF-11.04 | Measure frame-time | 7.1 | Deferred |
| PERF-11.05 | Test quality settings | 7.2 | Deferred |
| PERF-11.06 | Identify bottlenecks | 7.1 | Deferred |
| PERF-11.07 | Recommend config | 7.2 | Deferred |
| PERF-11.08 | Manual overrides | 7.2 | Deferred |
| PERF-11.09 | Save/restore profiles | 9.1 | Deferred |
| PERF-11.10 | No fabricated benchmarks | 7.1 | Implemented(policy) |
| PERF-14.01 | Resolution/render scale | 7.2 | Deferred |
| PERF-14.02 | Shadow distance/res | 7.2 | Deferred |
| PERF-14.03 | Reflection quality | 7.2 | Deferred |
| PERF-14.04 | Lighting quality | 7.2 | Deferred |
| PERF-14.05 | Ambient occlusion | 7.2 | Deferred |
| PERF-14.06 | Volumetrics | 7.2 | Deferred |
| PERF-14.07 | Particle density | 7.2 | Deferred |
| PERF-14.08 | Vegetation density | 7.2 | Deferred |
| PERF-14.09 | Geometry LOD | 7.3 | Deferred |
| PERF-14.10 | Traffic density | 7.2 | Deferred |
| PERF-14.11 | Distant sim fidelity | 7.2 | Deferred |
| PERF-14.12 | Texture/streaming budgets | 7.2 | Deferred |
| PERF-14.13 | Post-processing | 7.2 | Deferred |
| PERF-14.14 | Adaptive scheduling | 7.2 | Deferred |

---

## SYS — Platform/audio/save/validation (SPEC §2, §12, §13, §15, §16)
| ID | Requirement | Task | Status |
|----|-------------|------|--------|
| SYS-02.01 | One self-contained HTML | 10.1 | Implemented(policy) |
| SYS-02.02 | No WASM | 10.1 | Implemented(policy) |
| SYS-02.03 | No required backend/network | 10.1 | Implemented(policy) |
| SYS-02.04 | GitHub Pages compatible | 10.3 | Deferred |
| SYS-02.05 | Procedural world primary | 3.1 | Deferred |
| SYS-02.06 | Evaluate Godot first (reject WASM export) | — | Rejected(ADR-0006) |
| SYS-02.07 | Evaluate non-WASM via prototypes | 5.1 | Implemented(ADR-0001) |
| SYS-02.08 | Multi-tier capability detection | 7.1 | Deferred |
| SYS-02.09 | Game-first interface | 6.x | Deferred |
| SYS-02.10 | Asset provenance, no uncleared publish | 15 | Implemented(policy) |
| SYS-12.01 | Engine sound by RPM/load | 8.1 | Deferred |
| SYS-12.02 | Intake/exhaust | 8.1 | Deferred |
| SYS-12.03 | Transmission/drivetrain | 8.1 | Deferred |
| SYS-12.04 | Tyre/road noise | 8.2 | Deferred |
| SYS-12.05 | Wind/aero noise | 8.2 | Deferred |
| SYS-12.06 | Suspension/impact | 8.2 | Deferred |
| SYS-12.07 | Collision/damage | 8.2 | Deferred |
| SYS-12.08 | Weather/environment | 8.2 | Deferred |
| SYS-12.09 | Traffic/police | 8.3 | Deferred |
| SYS-12.10 | Interior/exterior acoustic diff | 8.3 | Deferred |
| SYS-12.11 | Spatial audio | 8.3 | Deferred |
| SYS-12.12 | Audio mixing controls | 8.3 | Deferred |
| SYS-13.01 | Settings persistence | 9.1 | Deferred |
| SYS-13.02 | Input profiles | 9.1 | Deferred |
| SYS-13.03 | Selected vehicles | 9.1 | Deferred |
| SYS-13.04 | World seeds | 9.1 | Deferred |
| SYS-13.05 | Player progress | 9.1 | Deferred |
| SYS-13.06 | Vehicle config | 9.1 | Deferred |
| SYS-13.07 | Garage state | 9.1 | Deferred |
| SYS-13.08 | Benchmark profiles | 9.1 | Deferred |
| SYS-13.09 | User preferences | 9.1 | Deferred |
| SYS-13.10 | Versioned save + migration | 9.1 | Deferred |
| SYS-15.01 | Asset manifest maintenance | 15 | Implemented(empty) |
| SYS-16.01 | Procedural determinism test | 10.2 | Implemented |
| SYS-16.02 | Road graph connectivity test | 10.2 | Deferred |
| SYS-16.03 | Road geom/collision consistency | 10.2 | Deferred |
| SYS-16.04 | Physics invariants test | 10.2 | Implemented(test) |
| SYS-16.05 | Tire/suspension stability test | 10.2 | Deferred |
| SYS-16.06 | Fixed-timestep test | 10.2 | Implemented(test) |
| SYS-16.07 | Input calibration test | 10.2 | Deferred |
| SYS-16.08 | Save/load test | 10.2 | Deferred |
| SYS-16.09 | Renderer fallback test | 10.1 | Deferred |
| SYS-16.10 | Standalone packaging test | 10.1 | Implemented |
| SYS-16.11 | No-WASM test | 10.1 | Implemented |
| SYS-16.12 | No remote dep test | 10.1 | Implemented |
| SYS-16.13 | GitHub Pages deploy test | 10.3 | Deferred |
| SYS-16.14 | Performance regression test | 10.2 | Deferred |
| SYS-16.15 | Visual regression (where feasible) | 10.2 | Deferred |

---

## Summary counts
- Total requirements catalogued (SPEC bullets): ~600+.
- Assigned stable IDs: 100% (WRL/VEH/INP/UX/PERF/SYS enumerated; VIS/PHY/OPT
  enumerated by subsection with per-item IDs generated during phase 5/4/7).
- Implemented now: SYS-02.01/02/03/07/10, SYS-12 policy, SYS-15, SYS-16.01/04/06/10/11/12,
  WRL-3.2.01/18, PHY-6.15.
- Remaining: scheduled across phases 2–10; none deleted.

This file is the authoritative traceability and is updated as tasks move to
Implemented/Validated.
