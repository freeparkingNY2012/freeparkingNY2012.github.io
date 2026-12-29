# Drive America — Requirement Traceability

Scheme (SPEC §17): `SYS/WRL/VEH/PHY/VIS/OPT/INP/UX/PERF/AUD/SAV-NNN`.
Statuses (SPEC §19): Proposed / Researched / Prototyped / Implemented /
Validated / Deferred / Platform-limited / Rejected. "Implemented" here means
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
| WRL-003 | Interchanges/bridges/tunnels | Deferred | — → 2.2.2.x | documented limitation |
| WRL-004 | Terrain/elevation/grade | Implemented | value-noise + road flattening → 2.1.2.1 | tests (origin flat) ✓ |
| WRL-005 | City/town/district variation | Implemented | districtAt rings → 2.3.1.1 | tests ✓; visual pass owed |
| WRL-006 | Roadside objects/vegetation placement | Implemented | instanced per chunk + gridRoadField gradient/footprint clearance → 2.4.x (v0.1.25) | roadfield/signal/scatter tests ✓; Chromium clearance/collider checks ✓; natural visual pass owed |
| WRL-007 | Procedural markings/signs | Implemented (markings; signs=poles/lamps) | road canvas tex + upward road-strip topology → 2.2.1.2 | software-WebGL smoke ✓ (v0.1.17); full visual pass owed |
| WRL-008 | Chunk generation/streaming + predictive(3×3) | Implemented | ensureChunks → 2.5.1.1 | drive test owed |
| WRL-009 | Consistent render/collision/surface data | Implemented | gridRoadField/gridRoadHalfWidth + surfaceAt + footprint-aware per-chunk placements → 2.5.1.2 (v0.1.25) | roadfield/scatter tests ✓; browser surface/clearance/collider checks ✓; natural drive owed |
| WRL-010 | Civilian traffic lane following | Implemented | advanceRouteFollower + stepTraffic → 6.1.1.1/6.1.2.1 | follower simulation test ✓; manual pass owed |
| WRL-011 | Lane changes/intersections/lights/routing | Implemented in part (routing + signals + highway lane changes) | planGridRoute/buildLaneRoute/chooseRouteGoal → 6.1.2.1; signalStateAt/upcomingSignal + signalCornerOffset + follower stop cap → 6.1.2.2.1/.2; runtime gap-checked lane offset/return → 6.1.2.2 (v0.1.20) | sampled-route/follower/lane-offset tests ✓; phase determinism + stop-on-red/proceed-on-green tests ✓; 324 heads/972 lamps clearance tests ✓; visual signal heads Implemented | full priority negotiation and manual traffic observation owed #1/#14 |
| WRL-012 | Police + pursuit + interaction | Implemented | stepPolice/busted → 6.2.1.1 | manual pass owed |
| WRL-013 | Traffic spawning/despawn/LOD | Implemented (radius recycle + district density gate) | respawnTraffic + districtTrafficWeightAt → 6.1.1.2/6.1.2.1 | weights test ✓; manual density pass owed |

## Vehicles & presentation (SPEC §4)
| VEH-001 | Broad vehicle selection w/ provenance/confidence | Implemented | vehicles.js (5 archetypes, conf 0.35) → 3.1.1.1 | catalogue tests ✓ |
| VEH-002 | Exterior models | Implemented | buildCarMesh → 3.2.1.1 | visual pass owed |
| VEH-003 | Interior/cockpit/dashboard | Implemented | procedural cockpit shell + live gauges/gear/brake/steering + cockpit camera → 3.2.2.1 (v0.1.19) | instrument/save tests ✓; browser cockpit smoke ✓; full visual pass owed |
| VEH-004 | Functional lights | Implemented | emissive + spot headlight → 3.2.1.2 | night pass owed |
| VEH-005 | Animated mech./suspension visuals | Implemented (four-corner travel + body/roll) | suspension.js + syncCarMesh bodyGroup/wheel travel → 3.2.1.3/4.2.2.1 (v0.1.18) | suspension unit tests ✓; browser visual pass owed |
| VEH-006 | Wheel rotation/steer | Implemented | wheel groups → 3.2.1.4 | visual pass owed |
| VEH-007 | Brake-disc glow/tyre deformation | Implemented | emissive brake discs (brakeTemp) + defG tyre squash (slip/load/damage) in syncCarMesh → 3.2.2.2 (v0.1.8) | physics condition tests ✓; visual pass owed #1 |
| VEH-008 | Paint finishes/reflections | Implemented (standard material metalness) | paint mat → 3.2.1.5 | visual pass owed |
| VEH-009 | Dirt/scratches/damage visuals | Implemented (proxy) | dirt band opacity + paint grime/roughness + nose/body damage scale from physics dirtLevel/damageBody → 3.2.2.3 (v0.1.8) | visual pass owed #1 |

## Physics (SPEC §6) — pure core, unit-validated
| PHY-001 | Mass/chassis/weight | Implemented | mass in stepVehicle → 4.1.1.1 | tests ✓ |
| PHY-002 | Suspension | Implemented (load transfer + four-corner spring/damper) | axleLoadF/R + suspension.js bounded travel/damping + driven-axle grip + body/wheel visuals → 4.2.2.1 (#10, v0.1.18) | load-transfer, travel, damping and integration tests ✓ |
| PHY-003 | Steering (speed-sensitive lock) | Implemented | bicycle yaw → 4.3.1.1 | steering test ✓ |
| PHY-004 | Tyres/grip/slip | Implemented | slip vs gripLimit × per-axle tyre temp/wear/pressure grip factors → 4.4.1.1 + 4.9.2.1 (v0.1.8) | wet/dry + thermal/tyre tests ✓ |
| PHY-005 | Engine torque curve | Implemented | torqueFactor → 4.5.1.1 | bounded test ✓ |
| PHY-006 | Gearbox/drivetrain (auto/manual/reverse) | Implemented | → 4.6.1.1 | shift test ✓ |
| PHY-007 | Braking + ABS | Implemented | ABS cap → 4.7.1.1 | stop test ✓ |
| PHY-008 | Aerodynamics + rolling resistance | Implemented | dragCd/frontalArea → 4.8.1.1 | 60 s bounded test ✓ |
| PHY-009 | Brake fade/thermal systems | Implemented | brakeTemp fade + coolant/oil thermostat (82-92C) with overheat derate → 4.9.1.1/4.9.2.1 (v0.1.8) | thermal convergence/derate tests ✓ |
| PHY-010 | Road surfaces affect dynamics | Implemented | SURFACES → 4.4.1.2 | wet test ✓ |
| PHY-011 | Collision response | Implemented (circle colliders) | main loop → 4.10.1.1 | manual pass owed |
| PHY-012 | Damage/failures/reliability | Implemented in part | applyImpactDamage component model + engine/steering/brake/tyre handling modifiers, HUD condition pill → 4.10.2.1 (v0.1.8) | damage accumulation/bounded/derate tests ✓; debris + detached components future |
| PHY-013 | Fixed-substep stability | Implemented | 120 Hz tests, 4×/frame runtime → 4.11.1.1 | tests ✓ |

## Rendering (SPEC §5) — catalog preserved in SPEC.md; per-technique:
| VIS-001 | PBR-style standard materials + procedural canvas maps | Implemented | MeshStandardMaterial+canvasTex → 5.2.1.1 | visual pass owed |
| VIS-002 | Shadows (PCF soft, distance-capped) | Implemented | sun shadow → 5.2.2.1 | visual pass owed |
| VIS-003 | Day/night lighting + sun cycle | Implemented | updateEnvironment → 5.3.1.1 | manual pass owed |
| VIS-004 | Sky/fog/weather visuals | Implemented | sky lerp + fog tiers + deterministic seeded cloud layer w/ wind drift (src/clouds.js) → 5.3.2.1/5.3.2.3 (v0.1.8) | cloud placement/drift tests ✓; manual pass owed |
| VIS-005 | Rain particles | Implemented | Points pool → 5.3.2.2 | manual pass owed |
| VIS-006 | MSAA (WebGL antialias) + ACES tone mapping | Implemented | renderer opts → 5.4.1.1 | visual pass owed |
| VIS-007 | SSAO/GI/probes/reflections/volumetrics | Deferred (evaluate §18) | — → 5.5.x | research tasks exist |
| VIS-008 | Post chain (bloom/SMAA/TAA…) | Deferred | — → 5.5.2.x | prototype-first |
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
| INP-004 | Wheel/pedals/shifter adapters | Implemented in part (Gamepad API) | classifyGamepadId + sanitizeWheelProfile + mapWheelDevice in src/input.js, wheelProfile in versioned save → 7.2.2.1 (v0.1.10) | classification/clamp/invert/calibration/fallback tests ✓; WebHID/true FFB Deferred (#45 research); physical device check owed #4 |
| INP-005 | Torque FFB vs rumble distinction | Platform-limited (rumble only) | ADR-008 → 7.2.1.1 | honest labelling ✓ |
| INP-006 | Calibration/deadzones/remap UI | Implemented in part (calibration + key remap) | applyDeadzone/applyCurve/calibrateSteer/calibratePedal + sanitizeCalibration + settings sliders (7.3.1.1, v0.1.7); DEFAULT_KEY_BINDINGS + sanitizeKeyBindings + settings selects + save migration (7.3.2.1, v0.1.12) | calibration/remap/duplicate/snapshot/migration tests ✓; per-device profiles Deferred (backlog); device check owed #4 |

## UX / profiles / persistence / audio / perf (SPEC §§9–14)
UX-001 Boot/main/garage/settings/pause/HUD/save-resume ✓ 8.1.x ·
UX-002 Six UI presets — Deferred (profile+widgets now) 8.1.2.x ·
UX-003 Minimap ✓ · PERF-001 target-FPS + real benchmark ✓ 8.3.1.1 ·
PERF-002 manual overrides + tier independence ✓ · saved benchmark profiles ✓ (src/perf.js + save migration, 8.3.2.1 v0.1.11, tested) · PERF-003 perf overlay measured ✓ ·
AUD-001 engine by RPM/load ✓ 7.4.1.1 · AUD-002 tyre/wind/rain/collision ✓ ·
AUD-003 spatial/interior-exterior ✓ implemented (src/audio.js pure helpers + pooled StereoPanner voices, 7.4.2.1 v0.1.9, tested) ·
SAV-001 versioned settings/vehicle/seed/profiles ✓ 8.2.1.1 (migration tested ✓) ·
SAV-002 progress/garage-state — Implemented in part (lifetime distance/top-speed/drives banked to save, main.js + save.js bankProgress, Issue #16, unit-tested); garage collection/unlocks Deferred 8.2.2.x.

## Testing requirements (SPEC §16) status: see TEST_PLAN.md.
Determinism ✓ · connectivity-by-construction ✓ · physics invariants ✓ ·
fixed-timestep ✓ · save/load ✓ (logic) · fallback (WebGL screen) ✓ code ·
standalone/no-WASM/no-remote ✓ gates · Pages — owed 9.x · perf regression — owed 9.x.
