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
| WRL-003 | Interchanges/bridges/tunnels | Shipped at-grade ramps Implemented; pure #32 connectors Prototyped; #234 data-only interchange/bridge/tunnel topology Implemented; finite-to-shipped canonical layout gated by ADR-011; rendered ring/arterial connectors Deferred | upstream `src/interchanges.js` ramps; pure #11 `src/interchange.js`; #32 `src/js/connectors.js` + `src/js/world.js`; #234 `src/world/interchanges.js` → 2.2.3.1 | ramp/connector tests ✓; #234 deterministic topology, elevation, clearance, and malformed-input tests ✓ (5 focused); shipped three.js ring/arterial rendering and real browser drive owed; do not substitute at-grade ramps for #32 |
| WRL-004 | Terrain/elevation/grade | Implemented | value-noise + road flattening → 2.1.2.1 | tests (origin flat) ✓ |
| WRL-004b | Elevation regimes per road class | Implemented | highways: scale 0.0045 x amplitude 0.75; grid roads: base 0.012 → 3.2.3.2 (#69) | build ✓; browser ride pass owed #1 |
| WRL-005 | City/town/district variation | Implemented | districtAt rings → 2.3.1.1 | tests ✓; visual pass owed |
| WRL-006 | Roadside objects/vegetation placement | Implemented | instanced per chunk → 2.4.x | visual pass owed |
| WRL-007 | Procedural markings/signs | Implemented (markings; signs=poles/lamps) | road canvas tex → 2.2.1.2 | visual pass owed |
| WRL-008 | Chunk generation/streaming + predictive(3×3) | Implemented | ensureChunks → 2.5.1.1; #244 seeded regenerate/clearCache helpers in `src/world/chunks.js`; #242 `src/world/streaming.js` policy | drive test owed; #244 byte-identical regeneration/cache-clear tests ✓; #242 radius/release/prefetch policy tests ✓ |
| WRL-009 | Consistent render/collision/surface data | Implemented | groundHeight/surfaceAt/colliders share fns → 2.5.1.2 | physics tests ✓ |
| WRL-010 | Civilian traffic lane following | Implemented | advanceRouteFollower + stepTraffic → 6.1.1.1/6.1.2.1 | follower simulation test ✓; manual pass owed |
| WRL-011 | Lane changes/intersections/lights/routing | Implemented in part (routing + signal behaviour) | planGridRoute/buildLaneRoute/chooseRouteGoal → 6.1.2.1 (#33); signalStateAt/upcomingSignal + follower stop cap → 6.1.2.2.1/.2 (#35, v0.1.5) | sampled-route/follower tests ✓; phase determinism + stop-on-red/proceed-on-green tests ✓; visual signal heads Implemented (signalHeadPlacements/signalLampPlacements + instanced heads/lamps in buildChunk, 6.1.2.2.3 v0.1.6) | lane changes Implemented (overtake v1, decideLaneChange/advanceRouteFollower lateral shift → 6.1.2.2.3 lane-change leaf, v0.2.10) tests ✓; manual in-browser observation owed #1/#14 |
| WRL-012 | Police + pursuit + interaction | Implemented | stepPolice/busted → 6.2.1.1 | manual pass owed |
| WRL-013 | Traffic spawning/despawn/LOD | Implemented (radius recycle + district density gate) | respawnTraffic + districtTrafficWeightAt → 6.1.1.2/6.1.2.1 | weights test ✓; manual density pass owed |

## Vehicles & presentation (SPEC §4)
| VEH-001 | Broad vehicle selection w/ provenance/confidence | Implemented | vehicles.js: 9 entries, including the 2020 C8 Corvette and Ford-backed 2026 Mustang GT records with per-field provenance (#38/#40) → 3.1.1.1 / 7.1.2.1 | catalogue/provenance/physics-smoke tests ✓; unsourced fields remain estimated |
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
| PHY-008b | Slope/grade physics (road grade force + axle shift on climbs) | Implemented | exact rise/run grade force in stepVehicle; env.grade with legacy surface.grade fallback, gradeLoad shifts axleLoadF uphill → 4.2.6.2 (#103) | tests/grade.test.js + branch grade/coasting tests ✓ |
| PHY-014 | Per-corner (per-wheel) load transfer | Implemented (computed + exposed) | wheelLoads fl/fr/rl/rr from axle split + lateral transfer; renormalized to sum 1 → 4.2.6.1 (#102) | tests/wheelLoads.test.js ✓; limitation: grip still axle-level, loads not yet fed to tire model |
| PHY-009 | Brake fade/thermal proxy | Implemented (proxy) | brakeTemp fade + tyreTemp/wear + coolant derate → 4.9.2.1 (v0.2.3) | thermal tests ✓; proxy model, not FEA |
| PHY-010 | Road surfaces affect dynamics | Implemented | SURFACES → 4.4.1.2 | wet test ✓ |
| PHY-011 | Collision response | Implemented (circle colliders) | main loop → 4.10.1.1 | manual pass owed |
| PHY-012 | Damage/failures/reliability | Implemented (impact damage) | src/damage.js + env.damage derates → 4.10.2.1 (v0.2.8) | damage tests ✓; mechanical failures not modelled (documented) |
| PHY-013 | Fixed-substep stability | Implemented | 120 Hz tests, 4×/frame runtime → 4.11.1.1 | tests ✓ |
| VEH-010 | Vehicle spec provenance (track manufacturer/model/source/confidence) | Partial | 2 of 9 roster entries have sourced records (2020 C8 Corvette and Ford-backed 2026 Mustang GT); other entries remain estimated archetypes | per-field sources/confidence in vehicles.js; #38/#40 |

## Rendering (SPEC §5) — catalog preserved in SPEC.md; per-technique:
| VIS-001 | PBR-style standard materials + procedural canvas maps | Implemented | MeshStandardMaterial+canvasTex → 5.2.1.1 | visual pass owed |
| VIS-002 | Shadows (PCF soft, distance-capped) | Implemented | sun shadow → 5.2.2.1 | visual pass owed |
| VIS-003 | Day/night lighting + sun cycle | Implemented | updateEnvironment → 5.3.1.1 | manual pass owed |
| VIS-004 | Sky/fog/weather visuals | Implemented | sky lerp + fog tiers → 5.3.2.1 | manual pass owed |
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
| INP-004 | Wheel/pedals/shifter adapters | Platform-limited | where APIs permit → 7.2.x | documented |
| INP-005 | Torque FFB vs rumble distinction | Rumble implemented; WebHID torque FFB research complete, device-specific implementation gated | ADR-008 + ADR-010 / Issue #45 → 7.2.1.1; `WEBHID_FFB_RESEARCH.md` | rumble labelling ✓; exact-device hardware/browser evidence owed |
| INP-006 | Calibration/deadzones/remap UI | Implemented in part (calibration + primary keyboard remap) | calibration helpers/settings → 7.3.1.1 (#13, v0.1.7); consolidated DEFAULT_KEYMAP/sanitizeKeymap/rebindPrimary/keyLabel + InputState.keymap + settings keymap migration/UI → 7.3.2.1 (remap remainder tracked with #254); both remapping call forms retained | dead-zone/curve and 17 focused input/keymap tests ✓; current full gate 183/183 ✓; reverse/shift fixed in v1; per-device profiles Deferred; browser capture/drive and device checks owed #4 |

## UX / profiles / persistence / audio / perf (SPEC §§9–14)
UX-001 Boot/main/garage/settings/pause/HUD/save-resume ✓ 8.1.x ·
UX-002 Six UI presets ✓ src/hudPresets.js → 7.1.1.1 (visual pass owed) ·
UX-003 Minimap ✓ · PERF-001 target-FPS + real benchmark ✓ 8.3.1.1 + saved profiles ✓ 8.3.2.1 (v0.2.7) ·
PERF-002 manual overrides + tier independence ✓ · PERF-003 perf overlay measured ✓ ·
AUD-001 engine by RPM/load ✓ 7.4.1.1 · AUD-002 tyre/wind/rain/collision ✓ ·
AUD-003 interior/exterior camera mix Implemented (`audioMix` + smoothed `GameAudio.update` blend/filters, #43/#341); spatial audio Deferred 7.4.2.x; manual listening owed ·
SAV-001 versioned settings/vehicle/seed/profiles/keymap ✓ 8.2.1.1 (migration tested ✓) ·
SAV-002 progress/garage-state — Implemented in part (lifetime distance/top-speed/drives banked to save, main.js + save.js bankProgress, Issue #16, unit-tested); garage collection/unlocks Deferred 8.2.2.x.

## Testing requirements (SPEC §16) status: see TEST_PLAN.md.
Determinism ✓ · connectivity-by-construction ✓ · physics invariants ✓ ·
fixed-timestep ✓ incl. #28 frame-chunk soak · save/load ✓ (logic) · fallback (WebGL screen) ✓ code ·
standalone/no-WASM/no-remote ✓ gates · interchange pure prototype ✓ (#11; rendered chunk cost owed) · #234 data-only interchange/elevation validation ✓ · #244 deterministic cache regeneration ✓ · #242 predictive streaming policy ✓ · #290 telemetry/invariant/regression validation ✓ · #250 data-only district/building placement ✓ · #264 DOM-free terrain mesh/LOD data ✓ · Pages — owed 9.x · perf regression — owed 9.x.
