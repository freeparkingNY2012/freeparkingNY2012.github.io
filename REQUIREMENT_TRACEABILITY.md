# DRIVE AMERICA — REQUIREMENT TRACEABILITY

| Req ID | Domain / Description | Spec Ref | Tasks / Modules | Status |
|---|---|---|---|---|
| `SYS-001` | Single self-contained HTML deliverable | Sec 2.1 | `scripts/build.mjs`, `scripts/verify-standalone.mjs` | Implemented |
| `SYS-002` | Zero WebAssembly (WASM) in shipped game | Sec 2.2 | `ADR-0002`, `scripts/verify-standalone.mjs` | Implemented |
| `SYS-003` | No backend or external runtime dependencies | Sec 2.3 | `scripts/build.mjs`, `scripts/verify-standalone.mjs` | Implemented |
| `SYS-004` | Static GitHub Pages compatibility | Sec 2.4 | Root `index.html` | Implemented |
| `SYS-006` | Evaluate Godot first; reject WASM browser export | Sec 2.6 | `DECISIONS.md` (`ADR-0002`) | Validated |
| `SYS-008` | Capability detection and renderer fallback | Sec 2.8 | `src/render/capabilities.js`, `src/render/renderer.js` | Implemented |
| `SYS-009` | Versioned browser-native save/load persistence | Sec 13 | `src/core/storage.js` | Implemented |
| `WRL-001` | Deterministic world seeds | Sec 3.2 | `src/core/prng.js` | Implemented |
| `WRL-002` | American road hierarchy (Interstate, Arterial, Collector, Local) | Sec 3.1, 3.2 | `src/world/road-network.js` | Implemented |
| `WRL-003` | Elevation, grade, and consistent road/collision/surface queries | Sec 3.2 | `src/world/road-network.js` | Implemented |
| `WRL-004` | Deterministic chunk generation & streaming | Sec 3.2 | `src/world/chunk-manager.js` | Implemented |
| `WRL-010` | Civilian traffic lane following & spawning | Sec 3.3 | `src/sim/traffic.js` | Implemented |
| `WRL-011` | Police vehicles & patrol/pursuit behavior | Sec 3.3 | `src/sim/traffic.js` | Implemented |
| `VEH-001` | Vehicle selection across muscle, supercar, daily, German, JDM | Sec 4.1 | `src/sim/vehicles-db.js` | Implemented |
| `PHY-001` | Mass, weight distribution, CG, load transfer, body roll/pitch | Sec 6.1 | `src/sim/vehicle.js` | Implemented |
| `PHY-010` | Suspension travel, spring/damper, anti-roll, ride height | Sec 6.2 | `src/sim/vehicle.js` | Implemented |
| `PHY-015` | Ackermann steering, lock, ratio, self-aligning torque | Sec 6.3 | `src/sim/vehicle.js` | Implemented |
| `PHY-020` | Tire slip ratio/angle, load sensitivity, combined grip, temp/wear | Sec 6.4 | `src/sim/tire.js` | Implemented |
| `PHY-030` | Engine torque curve, RPM, rev limiter, turbo/NA feel | Sec 6.5 | `src/sim/powertrain.js` | Implemented |
| `PHY-035` | Transmission gears, final drive, FWD/RWD/AWD drivetrain | Sec 6.6 | `src/sim/powertrain.js` | Implemented |
| `PHY-040` | Braking force, bias, fade, ABS modulation, handbrake | Sec 6.7 | `src/sim/vehicle.js` | Implemented |
| `PHY-045` | Aerodynamic drag, downforce, crosswind | Sec 6.8 | `src/sim/vehicle.js` | Implemented |
| `PHY-060` | Fixed-timestep frame-rate-independent simulation | Sec 6.15 | `src/core/loop.js` | Implemented |
| `VIS-001` | Procedural PBR-inspired textures (asphalt, grass, noise) | Sec 5.1 | `src/render/textures.js` | Implemented |
| `VIS-010` | WebGL2 forward 3D renderer with lighting, fog, headlights | Sec 5.2, 5.11 | `src/render/renderer.js` | Implemented |
| `VIS-011` | Canvas2D fallback renderer | Sec 2.8 | `src/render/renderer.js` | Implemented |
| `VIS-050` | Dynamic weather, rain, wetness, puddles, drying | Sec 5.9, 6.10 | Planned (`7.2.1.1`) | Proposed |
| `INP-001` | Keyboard, Gamepad, Touch input with deadzones/curves | Sec 8 | `src/input/input.js` | Implemented |
| `INP-010` | Steering wheel WebHID / torque FFB adapter | Sec 8, 6.14 | Planned (`7.2.2.1`) | Platform-limited |
| `AUD-001` | Procedural Web Audio engine/tire/wind/collision audio | Sec 12 | `src/audio/audio.js` | Implemented |
| `UX-001` | Game-first UX flow (boot, menu, garage, HUD, pause, settings) | Sec 9 | `src/ui/hud.js` | Implemented |
| `UX-002` | 6 configurable UI presets (Driving..Debugging) | Sec 9 | `src/ui/hud.js` | Implemented |
| `UX-003` | 4 simulation depth profiles (Arcade..Hardcore) | Sec 10 | `src/sim/vehicle.js`, `src/ui/hud.js` | Implemented |
| `PERF-001` | Capability detection & quality tiers | Sec 11, 14 | `src/render/capabilities.js` | Implemented |
| `PERF-002` | Automated real frame-time benchmark & recommender | Sec 11 | `src/render/benchmark.js` | Implemented |
| `OPT-040` | Fixed-timestep physics & spatial chunk culling | Sec 7.1, 7.10 | `src/core/loop.js`, `src/world/chunk-manager.js` | Implemented |

*Note: All remaining individual graphics, physics, and optimization catalog entries in `SPEC.md` Sections 5–7 are preserved as authoritative long-term requirements and are queued for progressive decomposition and benchmarking.*
