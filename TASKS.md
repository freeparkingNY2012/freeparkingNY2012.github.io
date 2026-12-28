# DRIVE AMERICA — TASKS.md

Atomic, dependency-ordered task hierarchy. The **canonical source of truth is the GitHub Issues backlog** (bracket-format issue IDs). This file is a local index mapping each task to its GitHub Issue number and current status. Statuses reflect the live issue labels (AGENT_PROTOCOL §4). No time estimates or dates per Master Prompt §6.

Each leaf is independently claimable, testable, and resumable. See TASK_TEMPLATE.md. Statuses stay honest (SPEC §19).

## Phase 0 — Bootstrap (2 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 0.3.1.1 | #31 | Establish asset provenance controls | status:review |
| 0.14.1.1 | #39 | Evaluate the requirement catalog against the architecture | status:ready |

## Phase 1 — Playable vertical slice (Boot → Drive) (48 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 1.1.1.1 | #180 | SPEC preservation and stable requirement IDs | status:done |
| 1.1.1.1 | #49 | Bootstrap: docs, 1,669 requirement IDs, backlog, ADR-001/002 | status:done |
| 1.1.1.1 | #46 | Implement standalone HTML build pipeline | status:review |
| 1.1.1.2 | #53 | Enforce non-WASM packaging checks | status:review |
| 1.1.1.3 | #57 | Enforce no-remote-runtime packaging checks | status:review |
| 1.1.2 | #30 | Traceability matrix req→task→test→status | status:done |
| 1.1.2.1 | #181 | REQUIREMENT_TRACEABILITY structure | status:done |
| 1.1.3 | #34 | Architecture + decision records (ADR-001..007) | status:done |
| 1.1.3.1 | #183 | ARCHITECTURE documentation | status:done |
| 1.1.4.1 | #185 | DECISIONS record: Godot evaluation and renderer selection | status:done |
| 1.1.5.1 | #187 | COMPATIBILITY_MATRIX documentation | status:done |
| 1.1.6.1 | #189 | ASSET_MANIFEST and provenance policy | status:done |
| 1.1.7.1 | #191 | TASK_TEMPLATE and ROADMAP documentation | status:done |
| 1.1.8.1 | #193 | TEST_PLAN and QUALITY_GATES documentation | status:done |
| 1.1.9.1 | #195 | GitHub backlog: labels, issues, and task claims | status:done |
| 1.1.10.1 | #340 | Release notes and project-state documents | status:done |
| 1.2.1 | #37 | Single-file build script (build.js → index.html) | status:done |
| 1.2.1.1 | #198 | Godot browser-export artifact verification | status:done |
| 1.2.1.1 | #60 | Implement deterministic seeded RNG | status:review |
| 1.2.1.2 | #63 | Test RNG determinism | status:review |
| 1.2.2 | #41 | GitHub Pages serves root index.html | status:done |
| 1.2.2.1 | #199 | WebGL2 capability probe prototype | status:done |
| 1.2.3 | #44 | Release process: tag + GitHub Release + artifact | status:done |
| 1.2.3.1 | #201 | Renderer architecture selection | status:done |
| 1.3.1.1 | #203 | Standalone build pipeline | status:claimed |
| 1.3.1.1 | #67 | Implement math and matrix utilities | status:review |
| 1.3.2.1 | #205 | Test harness | status:ready |
| 1.3.3.1 | #207 | Artifact self-containment validator | status:ready |
| 1.3.4.1 | #210 | Static dev preview server | status:ready |
| 1.4.1.1 | #212 | Math library | status:ready |
| 1.4.1.1 | #71 | Implement capability detection and fallback selection | status:review |
| 1.4.2.1 | #214 | Deterministic seeded PRNG | status:ready |
| 1.4.3.1 | #216 | Configuration system | status:ready |
| 1.4.4.1 | #218 | Save and persistence abstraction | status:ready |
| 1.4.5.1 | #220 | Event emitter | status:ready |
| 1.4.6.1 | #222 | Fixed-timestep clock | status:ready |
| 1.5.1.1 | #75 | Implement fixed-timestep game loop | status:review |
| 1.6.1.1 | #77 | Implement raw WebGL2 renderer bootstrap | status:review |
| 1.6.1.2 | #80 | Implement procedural mesh construction | status:review |
| 1.7.1.1 | #82 | Implement game-first boot and main menu | status:review |
| 1.7.1.2 | #85 | Implement garage, settings, pause, and HUD | status:review |
| 1.8.1.1 | #88 | Implement modular input abstraction | status:review |
| 1.8.1.2 | #91 | Implement input calibration helpers | status:review |
| 1.9.1.1 | #95 | Produce standalone foundation artifact | status:review |
| 1.9.1.2 | #98 | Run browser smoke validation | status:ready |
| 1.10.1.1 | #101 | Create verified v0.1.0 release | status:blocked |
| 1.11.1.1 | #106 | Implement procedural audio foundation | status:review |
| 1.12.1.1 | #109 | Implement versioned settings persistence | status:review |

## Phase 2 — World depth (29 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 2.1.1 | #48 | Evaluate Godot HTML5 export (WASM analysis) | status:done |
| 2.1.1.1 | #224 | Terrain noise generation | status:ready |
| 2.1.1.1 | #111 | Implement deterministic world seeds | status:review |
| 2.1.1.1 | #50 | Core foundation: RNG/noise, math, saves, input, audio, packaging, CI | status:done |
| 2.1.1.2 | #115 | Implement connected road graph | status:review |
| 2.1.1.3 | #117 | Implement terrain and elevation generation | status:review |
| 2.1.1.4 | #122 | Implement chunks and shared surface queries | status:review |
| 2.1.2 | #52 | Record WASM veto decision (ADR-001) | status:done |
| 2.1.2.1 | #226 | Heightfield and chunk terrain data | status:ready |
| 2.1.3.1 | #228 | Terrain classification and materials | status:ready |
| 2.2.1 | #56 | WebGL2 renderer path | status:done |
| 2.2.1.1 | #230 | Road hierarchy and deterministic graph | status:ready |
| 2.2.1.1 | #125 | Implement procedural scenery meshes | status:review |
| 2.2.1.2 | #129 | Implement procedural road markings and signs | status:ready |
| 2.2.2 | #58 | WebGL1 fallback with shared ES 1.00 shaders | status:done |
| 2.2.2.1 | #232 | Intersection generation | status:ready |
| 2.2.3 | #59 | Capability detection + quality tiers + no-WebGL screen | status:done |
| 2.2.3.1 | #234 | Interchanges, bridges, and tunnels | status:ready |
| 2.2.4.1 | #236 | Road geometry: crown, banking, markings | status:ready |
| 2.2.5.1 | #238 | Road surface data and collision metadata | status:ready |
| 2.3.1.1 | #240 | Chunk grid and generation pipeline | status:ready |
| 2.3.1.1 | #132 | Align road collision and navigation data | status:ready |
| 2.3.1.2 | #28 | Framerate-independence soak test | status:done |
| 2.3.2.1 | #242 | Predictive chunk loading | status:ready |
| 2.3.3.1 | #244 | Deterministic regeneration | status:ready |
| 2.4.1.1 | #245 | Vegetation placement data | status:ready |
| 2.4.2.1 | #248 | Roadside objects | status:ready |
| 2.4.3.1 | #250 | Buildings and district variation | status:ready |
| 2.4.4.1 | #252 | Weather and time-of-day state | status:ready |

## Phase 3 — Rendering foundations (31 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 3.1.1 | #61 | Seeded RNG (mulberry32 + string hash) | status:done |
| 3.1.1.1 | #253 | WebGL2 context and capability detection | status:ready |
| 3.1.1.1 | #51 | Procedural world v1: terrain, road graph, surfaces, props | status:done |
| 3.1.2 | #62 | Value-noise 1D/2D + fBm | status:done |
| 3.1.2.1 | #256 | Shader program management | status:ready |
| 3.1.3.1 | #258 | Camera and lens | status:ready |
| 3.2.1 | #64 | Primary highway centerline (curvature+elevation noise) | status:done |
| 3.2.1.1 | #260 | Procedural sky, sun, and atmosphere | status:ready |
| 3.2.1.6 | #32 | Interchange-grade highway connectors | status:ready |
| 3.2.2 | #65 | Cross streets / intersections | status:done |
| 3.2.2.1 | #262 | Cloud rendering and animation | status:claimed |
| 3.2.3.1 | #68 | Lane-count parameterization (rural ↔ highway) | status:done |
| 3.2.3.2 | #69 | Distinct elevation regimes per road type | status:ready |
| 3.2.4 | #70 | Real-world road replication mode (deferred, needs data pipeline) | status:ready |
| 3.2.6 | #72 | City grid generation | status:ready |
| 3.3.1 | #73 | Shared sampleTerrain(x,z) sampler | status:done |
| 3.3.1.1 | #264 | Terrain mesh generation and LOD | status:ready |
| 3.3.2 | #74 | Road-elevation terrain flattening (spatial grid) | status:done |
| 3.3.2.1 | #266 | Terrain texturing and material blending | status:ready |
| 3.3.3 | #76 | Vegetation/rock scatter placement | status:done |
| 3.3.4 | #78 | Buildings/signs/lamps placement | status:done |
| 3.4.1.1 | #268 | Instanced road segment rendering | status:ready |
| 3.4.2.1 | #270 | Road markings and signs rendering | status:ready |
| 3.5.1.1 | #271 | Vehicle body, wheels, and glass rendering | status:ready |
| 3.5.2.1 | #272 | Vehicle lights and cockpit rendering | status:ready |
| 3.6.1.1 | #273 | Sun lighting and shadows | status:ready |
| 3.6.1.1 | #29 | Chunk-streaming seam behind sampler API | status:ready |
| 3.6.2.1 | #274 | Dynamic per-object lights and probes | status:ready |
| 3.7.1.1 | #275 | Tonemapping, color grading, and AA | status:ready |
| 3.7.2.1 | #276 | Weather and wetness visual effects | status:ready |
| 3.8.1.1 | #277 | Canvas HUD and DOM overlay rendering | status:ready |

## Phase 4 — Vehicle depth (33 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 4.1.1 | #79 | 8-car catalog with unverified-spec flags | status:done |
| 4.1.1.1 | #278 | Vehicle state and parameter system | status:ready |
| 4.1.1.1 | #54 | Vehicle physics v1: loads, powertrain, tires, suspension, assists | status:done |
| 4.1.2 | #81 | Parametric car mesh builder (class-aware) | status:done |
| 4.1.2.1 | #279 | Mass and weight distribution | status:ready |
| 4.1.3 | #83 | Traffic car variants | status:done |
| 4.1.3.1 | #280 | Tire model | status:ready |
| 4.1.4 | #84 | Police cruiser + light bar | status:done |
| 4.1.4.1 | #281 | Suspension | status:ready |
| 4.1.5.1 | #282 | Steering | status:ready |
| 4.1.6.1 | #283 | Engine and powertrain | status:ready |
| 4.1.7.1 | #284 | Transmission and differentials | status:ready |
| 4.1.8.1 | #285 | Braking | status:ready |
| 4.1.9.1 | #286 | Aerodynamics | status:ready |
| 4.1.10.1 | #287 | Collision and damage | status:claimed |
| 4.1.11.1 | #288 | Thermal systems | status:claimed |
| 4.2.1 | #86 | Bicycle-model dynamics core (240 Hz substeps) | status:done |
| 4.2.1.1 | #289 | Fixed-timestep simulation loop | status:ready |
| 4.2.2.1 | #290 | Telemetry and validation | status:ready |
| 4.2.2.1 | #87 | Engine torque curve + redline limiter | status:done |
| 4.2.2.2 | #89 | Automatic gearbox + shift logic | status:done |
| 4.2.2.3 | #90 | Reverse gear engagement | status:done |
| 4.2.2.4 | #92 | Manual gearbox mode (UI + clutch) | status:ready |
| 4.2.3.1 | #93 | Load-capped tire slip model | status:done |
| 4.2.3.2 | #94 | Surface grip road/off-road | status:done |
| 4.2.3.3 | #96 | Weather grip scaling (rain) | status:done |
| 4.2.3.3.1 | #97 | Wet-grip over-rotation tuning | status:ready |
| 4.2.4 | #99 | Assists: ABS / traction / stability toggles | status:done |
| 4.2.5 | #100 | Vertical suspension spring | status:done |
| 4.2.6.1 | #102 | Per-wheel load transfer | status:ready |
| 4.2.6.2 | #103 | Slope gravity on grades | status:review |
| 4.2.6.3 | #104 | Thermal model depth (brakes/engine) | status:ready |
| 4.2.6.4 | #105 | Aero lift/downforce | status:ready |

## Phase 5 — Traffic, law & renderer polish (22 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 5.1 | #107 | GL core + lit/road/emissive/shadow shader program | status:done |
| 5.1.1.1 | #291 | Traffic spawning and routing | status:ready |
| 5.1.1.1 | #55 | Renderer v1, game flow/HUD presets, benchmark + quality system | status:done |
| 5.1.2.1 | #292 | Lane following and lane changes | status:ready |
| 5.1.3.1 | #293 | Intersection behavior and right-of-way | status:ready |
| 5.1.4.1 | #294 | Traffic performance LOD | status:ready |
| 5.2.1 | #108 | Time-of-day sun path + palettes | status:done |
| 5.2.1.1 | #295 | Police patrol behavior | status:ready |
| 5.2.2 | #110 | Sky gradient + sun disc/glow | status:done |
| 5.2.2.1 | #296 | Law-enforcement interaction and pursuit | status:ready |
| 5.2.3 | #112 | Night stars | status:done |
| 5.2.4 | #113 | Clouds | status:ready |
| 5.3 | #114 | Terrain + road rendering with markings | status:done |
| 5.4 | #116 | Roadside props merged static mesh | status:done |
| 5.4.1 | #118 | Distance culling / LOD for props | status:ready |
| 5.4.2 | #119 | WebGL2 instancing for props | status:ready |
| 5.6.1 | #120 | Blob shadows | status:done |
| 5.6.2 | #121 | Shadow-map prototype + perf measurement vs blob | status:ready |
| 5.7.1 | #123 | Weather palettes + fog + wet road | status:done |
| 5.7.2 | #124 | Rain particle system | status:ready |
| 5.8 | #126 | FXAA post (MSAA shipped; evaluate FXAA) | status:ready |
| 5.11.1.1 | #42 | FXAA/TAA evaluation spike | status:ready |

## Phase 6 — UX, presets, audio (23 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 6.1 | #127 | Traffic lane following + car-following gaps | status:done |
| 6.1.1.1 | #297 | Boot and loading | status:ready |
| 6.1.2.1 | #298 | Main menu | status:ready |
| 6.1.2.1 | #33 | Graph routing for traffic | status:claimed |
| 6.1.2.2 | #35 | Intersection right-of-way + traffic lights | status:claimed |
| 6.1.3.1 | #299 | Garage and vehicle selection | status:ready |
| 6.1.4.1 | #300 | World entry and driving session start | status:ready |
| 6.1.5.1 | #301 | Driving HUD | status:ready |
| 6.1.6.1 | #303 | Pause menu | status:ready |
| 6.1.7.1 | #304 | Settings | status:ready |
| 6.1.8.1 | #306 | Save and resume | status:ready |
| 6.2 | #128 | Intersection traffic: turning + yielding | status:ready |
| 6.2.1.1 | #308 | Preset system and widget mixing | status:ready |
| 6.2.2.1 | #309 | Driving and Casual presets | status:ready |
| 6.2.3.1 | #311 | Light Racing and Competitive Racing presets | status:ready |
| 6.2.4.1 | #313 | Performance Monitoring and Debugging presets | status:ready |
| 6.3 | #130 | Police pursuit + pull-over interaction | status:done |
| 6.3.1.1 | #314 | Simulation profile system | status:ready |
| 6.3.1.2 | #36 | Police interaction outcomes | status:ready |
| 6.3.2.1 | #316 | Assists configuration | status:ready |
| 6.4.1.1 | #317 | Audio core and mixing | status:ready |
| 6.4.2.1 | #318 | Engine sound synthesis | status:ready |
| 6.4.3.1 | #320 | Tire, road, wind, and impact audio | status:ready |

## Phase 7 — Inputs & performance (11 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 7.1 | #131 | Keyboard driving input with smoothing | status:done |
| 7.1.1 | #133 | Touch controls | status:done |
| 7.1.1.1 | #322 | Capability and quality-setting detection | status:ready |
| 7.1.2.1 | #324 | Benchmark scene and frame-time measurement | status:ready |
| 7.1.2.1 | #38 | Manufacturer-source validation for one vehicle | status:review |
| 7.1.3.1 | #325 | Configuration recommendation and profiles | status:ready |
| 7.2.1 | #134 | Gamepad mapping + deadzones | status:ready |
| 7.2.1.1 | #326 | Adaptive quality controller | status:ready |
| 7.2.1.2 | #40 | Roster expansion (trucks, classics, more classes) | status:ready |
| 7.2.2 | #135 | Force feedback (platform-limited; investigate) | status:blocked |
| 7.2.2.1 | #327 | Quality tier presets | status:ready |

## Phase 8 — Hardening & scale (11 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 8.1 | #136 | Main menu flow (seed/vehicle/paint/quality/weather) | status:done |
| 8.1.1.1 | #329 | Final build pipeline and artifact | status:ready |
| 8.1.2.1 | #330 | GitHub Pages deployment check | status:ready |
| 8.2 | #137 | HUD speed/gear/RPM/odo/clock | status:done |
| 8.2.1.1 | #332 | Full regression suite gate | status:ready |
| 8.2.2.1 | #333 | Release creation workflow | status:ready |
| 8.2.3.1 | #335 | Known-limitations tracking | status:ready |
| 8.3 | #138 | Rotating minimap with traffic/police | status:done |
| 8.4 | #139 | Cameras: chase/hood/orbit/cinematic | status:done |
| 8.5 | #140 | Pause menu + settings + assists | status:done |
| 8.6 | #141 | Save/continue via localStorage | status:done |

## Phase 9 — Audio synthesis (2 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 9.1 | #142 | Synthesized engine audio | status:done |
| 9.2 | #143 | Wind + skid + horn synth | status:done |

## Phase 10 — Quality & performance systems (5 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 10.1 | #144 | Quality presets Low/Medium/High | status:done |
| 10.1.1.3 | #43 | Interior/exterior acoustic switch | status:review |
| 10.2 | #145 | Dynamic resolution scaling | status:ready |
| 10.3 | #146 | Benchmark mode | status:ready |
| 10.4 | #148 | Frustum culling + chunked props | status:ready |

## Phase 11 — Validation & testing (7 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 11.1 | #149 | Node logic tests (determinism/physics) | status:done |
| 11.1.1.2 | #47 | Verify build reproducibility locally (npm run verify) | status:done |
| 11.2 | #150 | Headless smoke test (fake-GL boot→drive→save) | status:done |
| 11.3 | #151 | Geometry audit (finite/indices/normals) | status:done |
| 11.4.1 | #152 | Chrome/Edge real-browser verification | status:ready |
| 11.4.2 | #153 | Firefox verification | status:ready |
| 11.4.3 | #154 | Safari verification | status:ready |

## Phase 12 — Verification (2 tasks)

| Task ID | Issue | Title | Status |
|---------|-------|-------|--------|
| 12.1.1 | #155 | v0.1.0 real-browser verification pass (immediate next) | status:ready |
| 12.1.1.1 | #45 | WebHID torque force-feedback research | status:ready |

## Other

| Issue | Title | Status |
|-------|-------|--------|
| #169 | [TEST-VERIFY] placeholder check | status:ready |

## Ordering rule

Claim the lowest-ID unblocked status:ready leaf at the highest priority; when several are unblocked at the same level, prefer the one that unblocks the most dependents. Blocked tasks stay blocked and are documented with the blocker; never invent or relax dependencies.
