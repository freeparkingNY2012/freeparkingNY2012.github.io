# Drive America — Requirement Traceability

Scheme (SPEC §17): `SYS/WRL/VEH/PHY/VIS/OPT/INP/UX/PERF/AUD/SAV-NNN`.
Statuses (SPEC §19): Proposed / Researched / Prototyped / Implemented /
Validated / Deferred / Platform-limited / Rejected. "Implemented" here means
Deferred/limited/rejected items aggregate in LIMITATIONS.md (8.2.3.1); this file keeps per-row evidence.
real behaviour in v0.1.0 with the cited file; full *Validated* additionally
needs the real-browser pass (TEST_PLAN.md) — only pure-core items are Validated
by unit tests. SPEC.md itself is preserved verbatim; this file maps it.

## Platform / system (SPEC §2)
| ID | Requirement | Status | Implementation → Task | Validation |
|---|---|---|---|---|
| SYS-001 | One self-contained HTML | Implemented | tools/build.mjs → 1.2.1.1 | check-standalone ✓ |
| SYS-002 | No WASM in shipped game | Implemented | ADR-002 → 1.2.1.2 | gate `\.wasm` absent ✓ |
| SYS-003 | No backend/remote runtime deps | Implemented | inline bundle, canvas textures → 1.2.1.3 | gate external refs ✓ |
| SYS-004 | GitHub Pages static compatible | Implemented | root index.html → 1.2.2.1 | static file; Pages pass owed 9.x |
| SYS-005 | Procedural deterministic streamable world primary | Implemented | rng.js/world → 2.1.x | determinism tests ✓ |
| SYS-006 | Evaluate Godot first; reject WASM exports | Implemented (rejected w/ rationale) | ADR-001 → 1.1.1.1 | decision record |
| SYS-007 | Evaluate non-WASM rendering via prototypes+measurement | Prototyped | three.js shipped; benchmark real → 5.1.x | benchmark measure |
| SYS-008 | Hardware tiers + capability fallbacks | Implemented | QUALITY tiers/auto → 8.3.x | perf overlay (measured) |
| SYS-009 | Game-first UX, not a website | Implemented | menus/HUD → 8.1.x | manual pass owed |
| SYS-010 | Asset provenance, no uncleared redistribution | Implemented | ASSET_MANIFEST.md → 1.3.x | manifest review |

## World (SPEC §3)
| WRL-001 | Deterministic seeds | Validated | rng mulberry32 → 2.1.1.1 | unit tests ✓ |
| WRL-002 | Road hierarchy/connected network | Implemented | 180 m grid + 720 m interstate → 2.2.1.1 | connectivity by construction; minimap |
| WRL-003 | Interchanges/bridges/tunnels | Prototyped | interchanges.js ramps → 2.2.3.1 | arc/distance tests ✓; at-grade v1, bridges deferred |
| WRL-004 | Terrain/elevation/grade | Implemented | value-noise + road flattening → 2.1.2.1 | tests (origin flat) ✓ |
| WRL-004b | Elevation regimes per road class | Implemented | highways: scale 0.0045 x amplitude 0.75; grid roads: base 0.012 → 3.2.3.2 (#69) | build ✓; browser ride pass owed #1 |
| WRL-005 | City/town/district variation | Implemented | districtAt rings → 2.3.1.1 | tests ✓; visual pass owed |
| WRL-006 | Roadside objects/vegetation placement | Implemented | instanced per chunk → 2.4.x | visual pass owed |
| WRL-007 | Procedural markings/signs | Implemented (markings; signs=poles/lamps) | road canvas tex → 2.2.1.2 | visual pass owed |
| WRL-008 | Chunk generation/streaming + predictive(3×3) | Implemented | ensureChunks → 2.5.1.1 | drive test owed |
| WRL-009 | Consistent render/collision/surface data | Implemented | groundHeight/surfaceAt/colliders share fns → 2.5.1.2 | physics tests ✓ |
| WRL-010 | Civilian traffic lane following | Implemented | advanceRouteFollower + stepTraffic → 6.1.1.1/6.1.2.1 | follower simulation test ✓; manual pass owed |
| WRL-011 | Lane changes/intersections/lights/routing | Implemented in part (routing + signal behaviour) | planGridRoute/buildLaneRoute/chooseRouteGoal → 6.1.2.1 (#33); signalStateAt/upcomingSignal + follower stop cap → 6.1.2.2.1/.2 (#35, v0.1.5) | sampled-route/follower tests ✓; phase determinism + stop-on-red/proceed-on-green tests ✓; visual signal heads Implemented (signalHeadPlacements/signalLampPlacements + instanced heads/lamps in buildChunk, 6.1.2.2.3 v0.1.6) | lane changes Implemented (overtake v1, decideLaneChange/advanceRouteFollower lateral shift → 6.1.2.2.3 lane-change leaf, v0.2.10) tests ✓; unsignalized junction right-of-way Implemented agent-side (heading-axis competitor yield + in-box blocking; scenario test; player HUD indication owed) — #35 stays open; manual in-browser observation owed #1/#14 |
| WRL-012 | Police + pursuit + interaction | Implemented | stepPolice/busted → 6.2.1.1 | manual pass owed |
| WRL-013 | Traffic spawning/despawn/LOD | Implemented (radius recycle + district density gate) | respawnTraffic + districtTrafficWeightAt → 6.1.1.2/6.1.2.1 | weights test ✓; manual density pass owed |

## Vehicles & presentation (SPEC §4)
| VEH-001 | Broad vehicle selection w/ provenance/confidence | Implemented | shipped vehicles.js 7 entries (6 archetypes conf 0.35 incl. half-ton pickup + Mid-Engine Supercar; corvette-c8 manufacturer-sourced 0.9 w/ cited sources, distinct id) → 3.1.1.1 / 7.1.2.1 (#38) / 7.2.1.2 (#40, partial — body variants owed); dataTier + validateVehicleProvenance (brand-ban archetypes only) → 3.1.2.1 (v0.2.12); ADR-005 src/js roster 9 retained unwired | provenance validator + catalogue tests ✓; no verified tier by design; garage shows tier label per entry |
| VEH-002 | Exterior models | Implemented | buildCarMesh → 3.2.1.1 | visual pass owed |
| VEH-003 | Interior/cockpit/dashboard | Implemented | mapCockpitInstruments (src/cockpit.js, PR #336) + buildCockpit/syncCockpit in src/main.js → 3.2.2.1 (#9, v0.1.8) | cockpit mapping tests ✓; manual hood-cam observation owed #1; duplicate instruments.js implementation removed in v0.2.9 reconciliation |
| VEH-004 | Functional lights | Implemented | emissive + spot headlight → 3.2.1.2 | night pass owed |
| VEH-005 | Animated mech./suspension visuals | Implemented (lean proxy) | syncCarMesh → 3.2.1.3 | visual pass owed |
| VEH-006 | Wheel rotation/steer | Implemented | wheel groups → 3.2.1.4 | visual pass owed |
| VEH-007 | Brake-disc glow/tyre deformation | Implemented | brake discs emissive from brakeGlowIntensity + tyreDeform scales → 3.2.2.2 (v0.2.4) | mapping tests ✓; browser visual pass owed (#1) |
| VEH-008 | Paint finishes/reflections | Implemented (standard material metalness) | paint mat → 3.2.1.5 | visual pass owed |
| VEH-009 | Dirt/scratches/damage visuals | Partial | dirt tint/roughness → 3.2.2.3 (v0.2.6); damage deferred | dirt tests ✓; no collision impulses to drive damage yet |

## Physics (SPEC §6) — pure core, unit-validated
| PHY-001 | Mass/chassis/weight | Implemented | mass in stepVehicle → 4.1.1.1 | tests ✓ |
| PHY-002 | Suspension | Implemented | per-wheel spring-damper travel + load/bump targets, suspPitch/Roll, tyre load-sensitivity grip → 4.2.2.1 (#10, v0.2.1–v0.2.2) | settle/bump/squat/dive + sensitivity tests ✓ |
| PHY-003 | Steering (speed-sensitive lock) | Implemented | bicycle yaw → 4.3.1.1 | steering test ✓ |
| PHY-004 | Tyres/grip/slip | Implemented | slip vs gripLimit → 4.4.1.1 | wet/dry test ✓ |
| PHY-005 | Engine torque curve | Implemented | torqueFactor → 4.5.1.1 | bounded test ✓ |
| PHY-006 | Gearbox/drivetrain (auto/manual/reverse) | Implemented | → 4.6.1.1 | shift test ✓ |
| PHY-007 | Braking + ABS | Implemented | ABS cap → 4.7.1.1 | stop test ✓ |
| PHY-008 | Aerodynamics + rolling resistance | Implemented | dragCd/frontalArea → 4.8.1.1 | 60 s bounded test ✓ |
| PHY-008b | Slope/grade physics (road grade force + axle shift on climbs) | Implemented | m·g·grade force in stepVehicle (env.grade), gradeLoad shifts axleLoadF uphill → 4.2.6.2 (#103) | tests/grade.test.js ✓ |
| PHY-014 | Per-corner (per-wheel) load transfer | Implemented (computed + exposed) | wheelLoads fl/fr/rl/rr from axle split + lateral transfer; renormalized to sum 1 → 4.2.6.1 (#102) | tests/wheelLoads.test.js ✓; limitation: grip still axle-level, loads not yet fed to tire model |
| PHY-009 | Brake fade/thermal proxy | Implemented | brakeTemp fade + tyreTemp/wear + coolant derate → 4.9.2.1 (v0.2.3) | thermal tests ✓; proxy model, not FEA |
| PHY-010 | Road surfaces affect dynamics | Implemented | SURFACES → 4.4.1.2 | wet test ✓ |
| PHY-011 | Collision response | Implemented (circle colliders) | main loop → 4.10.1.1 | manual pass owed |
| PHY-012 | Damage/failures/reliability | Implemented in part (impact damage + failures v1) | src/damage.js → 4.10.2.1 (v0.2.8); overheat stall + over-rev engine damage → 4.10.2.2 (v0.2.13) | damage/failure tests ✓; gearbox/diff/steering component failures deferred (documented) |
| PHY-013 | Fixed-substep stability | Implemented | 120 Hz tests, 4×/frame runtime → 4.11.1.1 | tests ✓ |
| VEH-010 | Vehicle spec provenance (track manufacturer/model/source/confidence) | Partial | 1 of 6 roster entries manufacturer-sourced (Corvette C8, 2020); rest archetypes | sources in vehicles.js |

## Rendering (SPEC §5) — catalog preserved in SPEC.md; per-technique:
| VIS-001 | PBR-style standard materials + procedural canvas maps | Implemented | MeshStandardMaterial+canvasTex → 5.2.1.1 | visual pass owed |
| VIS-002 | Shadows (PCF soft, distance-capped) | Implemented | sun shadow → 5.2.2.1 | visual pass owed |
| VIS-003 | Day/night lighting + sun cycle | Implemented | updateEnvironment → 5.3.1.1 | manual pass owed |
| VIS-004 | Sky/fog/weather visuals | Implemented | sky lerp + fog tiers → 5.3.2.1 | manual pass owed |
| VIS-005 | Rain particles | Implemented | Points pool → 5.3.2.2 | manual pass owed |
| VIS-006 | MSAA (WebGL antialias) + ACES tone mapping | Implemented | renderer opts → 5.4.1.1 | visual pass owed |
| VIS-007 | SSAO/GI/probes/reflections/volumetrics | Partial (reflections prototype) | scene.environment equirect sky (src/skyEnv.js → 5.5.1.1, v0.2.18) | sky model tests ✓ (v0.2.18); volumetric shafts evaluated v0.2.21 (src/volumetricProbe.js, tests ✓, debug VOL line + ≤8% fog deepening at peak; no ray geometry); SSAO/GI deferred; visual pass owed #1 |
| VIS-008 | Post chain (bloom/SMAA/TAA…) | Probed (not implemented) | probePostFx decision module → 5.5.2.1 probe (v0.2.17) | decision-table tests ✓; no post pass renders yet; prototype+measure owed in-browser |
| VIS-009 | Vegetation/terrain/props | Implemented | instanced flora/rocks → 5.6.1.1 | visual pass owed |

## Optimization (SPEC §7)
OPT-001 InstancedMesh batching ✓ (5.6.x) · OPT-002 shared geo/mat ✓ ·
OPT-003 chunk stream/dispose ✓ · OPT-004 tier scaling (PR/shadow/fog/density) ✓ ·
OPT-005 measured-FPS auto adaptation ✓ · OPT-006 frustum culling (three default) ✓ ·
OPT-007 shader/texture streaming budgets — Deferred 10.x · profiling overlay ✓ (renderer.info).

## Input (SPEC §8)
| INP-001 | Keyboard | Implemented | InputState → 7.1.1.1 | manual pass owed |
| INP-002 | Gamepad | Implemented | pollGamepad → 7.1.2.1 | device pass owed |
| INP-003 | Touch/mobile layout | Implemented | touch buttons → 7.1.3.1 | device pass owed |
| INP-004 | Wheel/pedals/shifter adapters | Platform-limited | detectWheelLike/mapWheelPad/pedalFromAxis → 7.2.2.1 (v0.2.14) | mapping tests ✓; assumed DirectInput pedal layout; hardware check owed #4 |
| INP-005 | Torque FFB vs rumble distinction | Platform-limited (rumble only) | ADR-008 → 7.2.1.1 | honest labelling ✓ |
| INP-006 | Calibration/deadzones/remap UI | Implemented in part (calibration) | applyDeadzone/applyCurve/calibrateSteer/calibratePedal + sanitizeCalibration, settings sliders, save migration → 7.3.1.1 (#13, v0.1.7) | dead-zone/curve/sanitise/snapshot/migration tests + keymap suites ✓ (186/186 post-merge); key remapping Implemented (primary bindings v1, STRICT whitelist sanitizeKeymap/rebindPrimary/keyLabel — canonical mainline impl from #344; PR #345 duplicate variant's UI/tests adapted+retained v0.2.29); per-device profiles Implemented (manual save/apply snapshots → 7.3 remainder, v0.2.16, tests ✓; auto-switching deferred); device check owed #4 |

## UX / profiles / persistence / audio / perf (SPEC §§9–14)
UX-001 Boot/main/garage/settings/pause/HUD/save-resume ✓ 8.1.x ·
UX-002 Six UI presets ✓ src/hudPresets.js → 7.1.1.1 (visual pass owed) ·
UX-003 Minimap ✓ · PERF-001 target-FPS + real benchmark ✓ 8.3.1.1 + saved profiles ✓ 8.3.2.1 (v0.2.7) + streaming budgets starting points ✓ 10.1.1.2 (v0.2.19, tests ✓; calibrate in-browser #8) ·
PERF-002 manual overrides + tier independence ✓ · PERF-003 perf overlay measured ✓ ·
AUD-001 engine by RPM/load ✓ 7.4.1.1 · AUD-002 tyre/wind/rain/collision ✓ ·
AUD-003 spatial/interior-exterior — Implemented 7.4.2.1 (v0.2.5, audioMix tests ✓); this branch's variant retired in reconciliation ·
SAV-001 versioned settings/vehicle/seed/profiles ✓ 8.2.1.1 (migration tested ✓) ·
SAV-002 progress/garage-state — Implemented (lifetime distance/top-speed/drives banked, Issue #16; garage collection badge via progress.vehiclesDriven → 8.2.2.1 v0.2.15, ADR-011: no locks invented, SPEC defines no unlock rules).

## Testing requirements (SPEC §16) status: see TEST_PLAN.md.
Determinism ✓ · connectivity-by-construction ✓ · physics invariants ✓ ·
fixed-timestep ✓ · save/load ✓ (logic) · fallback (WebGL screen) ✓ code ·
standalone/no-WASM/no-remote ✓ gates · Pages — owed 9.x · perf regression — owed 9.x.
