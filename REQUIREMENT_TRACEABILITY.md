# Drive America — Requirement Traceability

Scheme (SPEC §17): `SYS/WRL/VEH/PHY/VIS/OPT/INP/UX/PERF/AUD/SAV-NNN`.
Limitations registry: [LIMITATIONS.md](LIMITATIONS.md) (Issue #335).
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
| SYS-007 | Evaluate non-WASM rendering via prototypes+measurement | Prototyped; WebGPU go/no-go and custom-renderer comparison pending | three.js shipped + real benchmark → 5.1.x; WebGPU probe → 1.2.1.3.1 (#25); inline-bundle measurement + ADR-010 → 1.2.1.4 (#27) | Node probe tests ✓; measured HTML/JS/gzip sizes ✓; browser WebGPU/load-cost evidence pending |
| SYS-008 | Hardware tiers + capability fallbacks | Implemented | QUALITY tiers/auto → 8.3.x | perf overlay (measured) |
| SYS-009 | Game-first UX, not a website | Implemented | menus/HUD → 8.1.x | manual pass owed |
| SYS-010 | Asset provenance, no uncleared redistribution | Implemented | ASSET_MANIFEST.md → 1.3.x | manifest review |

## World (SPEC §3)
| WRL-001 | Deterministic seeds | Validated | rng mulberry32 → 2.1.1.1 | unit tests ✓ |
| WRL-002 | Road hierarchy/connected network | Implemented | 180 m grid + 720 m interstate → 2.2.1.1 | connectivity by construction; minimap |
| WRL-003 | Interchanges/bridges/tunnels | Prototyped | interchanges.js ramps → 2.2.3.1 (v0.2.0); bridges.js decks + main.js axis-aware heights/piers → 2.2.2.2 (v0.2.13) | arc/distance tests ✓, bridge axis/profile tests ✓; tunnels deferred; visual check owed #1 |
| WRL-004 | Terrain/elevation/grade | Implemented | value-noise + road flattening → 2.1.2.1 | tests (origin flat) ✓ |
| WRL-005 | City/town/district variation | Implemented | districtAt rings → 2.3.1.1 | tests ✓; visual pass owed |
| WRL-006 | Roadside objects/vegetation placement | Implemented | instanced per chunk → 2.4.x | visual pass owed |
| WRL-007 | Procedural markings/signs/barriers | Implemented in shipped line: geometry markings for straight roads/ramps, deterministic speed/warning signs, and roadside highway barriers with shared ribbon heights and distance LOD | `src/roadDetails.js` + `buildChunk`/`updateRoadSignLod` → 3.4.2.1 (#270, v0.2.27; shipped equivalent, not the unshipped `src/render/` schema) | 161/161 tests incl. alignment/seam/geometry/wiring ✓; browser visual, culling, and FPS smoke pass owed |
| WRL-008 | Chunk generation/streaming + predictive(3×3) | Implemented | ensureChunks → 2.5.1.1 | drive test owed |
| WRL-009 | Consistent render/collision/surface data | Implemented | groundHeight/surfaceAt/colliders share fns → 2.5.1.2 | physics tests ✓ |
| WRL-010 | Civilian traffic lane following | Implemented | advanceRouteFollower + stepTraffic → 6.1.1.1/6.1.2.1 | follower simulation test ✓; manual pass owed |
| WRL-011 | Lane changes/intersections/lights/routing | Implemented in part (routing + signal behaviour) | planGridRoute/buildLaneRoute/chooseRouteGoal → 6.1.2.1 (#33); signalStateAt/upcomingSignal + follower stop cap → 6.1.2.2.1/.2 (#35, v0.1.5) | sampled-route/follower tests ✓; phase determinism + stop-on-red/proceed-on-green tests ✓; visual signal heads Implemented (signalHeadPlacements/signalLampPlacements + instanced heads/lamps in buildChunk, 6.1.2.2.3 v0.1.6) | lane changes Implemented (overtake v1, decideLaneChange/advanceRouteFollower lateral shift → 6.1.2.2.3 lane-change leaf, v0.2.10) tests ✓; intersection priority Implemented (priorityConflict box/arrival rules → 6.1.2.2 remainder, v0.2.12) tests ✓; limitation: turning-conflict priority uses dominant-axis approximation inside the box; manual in-browser observation owed #1/#14 |
| WRL-012 | Police + pursuit + interaction | Implemented: pursuit + one-shot warning/ticket outcomes + cooldown/re-arm | `src/policeOutcomes.js` + `stepPolice` → 6.2.1.1 / 6.3.1.2 (#36, ADR-013, v0.2.24) | transition/migration/wiring tests ✓; manual police scenario owed |
| WRL-013 | Traffic spawning/despawn/LOD | Implemented: radius recycle + district density gate + distance/quality LOD and population budgets | `src/trafficLod.js` + `stepTraffic`/pool reset → 5.1.4.1 / 6.1.1.2 (#294, ADR-014, v0.2.25) | policy/cadence/budget/wiring tests ✓; browser pop-in/FPS pass owed |

## Vehicles & presentation (SPEC §4)
| VEH-001 | Broad vehicle selection w/ provenance/confidence | Implemented: 7 estimated archetypes + one field-scoped manufacturer record | `src/vehicles.js` (2024 Mustang GT Fastback #38/ADR-012, stable `muscle-rwd` id; 7 other entries conf 0.35) → 3.1.1.1 / 7.2.1.2 (#40) | source URL/access date + per-field provenance + garage text + schema/physics tests ✓; browser garage pass owed |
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
| PHY-009 | Brake fade/thermal proxy | Implemented (proxy) | brakeTemp fade + tyreTemp/wear + coolant derate → 4.9.2.1 (v0.2.3) | thermal tests ✓; proxy model, not FEA |
| PHY-010 | Road surfaces affect dynamics | Implemented | SURFACES → 4.4.1.2 | wet test ✓ |
| PHY-011 | Collision response | Implemented (circle colliders) | main loop → 4.10.1.1 | manual pass owed |
| PHY-012 | Damage/failures/reliability | Implemented (impact damage) | src/damage.js + env.damage derates → 4.10.2.1 (v0.2.8) | damage tests ✓; mechanical failures not modelled (documented) |
| PHY-013 | Fixed-substep stability | Implemented | 120 Hz tests, 4×/frame runtime → 4.11.1.1 | tests ✓ |

## Rendering (SPEC §5) — catalog preserved in SPEC.md; per-technique:
| VIS-001 | PBR-style standard materials + procedural canvas maps | Implemented | MeshStandardMaterial+canvasTex → 5.2.1.1 | visual pass owed |
| VIS-002 | Shadows (PCF soft, distance-capped) | Implemented | sun shadow → 5.2.2.1 | visual pass owed |
| VIS-003 | Day/night lighting + sun cycle | Implemented | updateEnvironment → 5.3.1.1 | manual pass owed |
| VIS-004 | Sky/fog/weather visuals | Implemented | sky lerp + fog tiers → 5.3.2.1 | manual pass owed |
| VIS-005 | Rain particles | Implemented | Points pool → 5.3.2.2 | manual pass owed |
| VIS-006 | MSAA (WebGL antialias) + ACES tone mapping | Implemented | renderer opts → 5.4.1.1 | visual pass owed |
| VIS-007 | SSAO/GI/probes/reflections/volumetrics | Deferred (evaluate §18) | — → 5.5.x | research tasks exist |
| VIS-008 | Post chain (bloom/SMAA/TAA…) | Prototype implemented; broader post chain incomplete | `src/postfx.js` + EffectComposer vignette/grain/optional FXAA, default off (5.5.2.1 remainder, v0.2.17); pure helper/save tests ✓; bloom/SMAA/TAA and real-browser visual/FPS measurement remain #1/#6 |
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
| INP-005 | Torque FFB vs rumble distinction | Platform-limited; rumble only, WebHID torque FFB no-go for shipped game | ADR-008 + sourced ADR-011 research/read-only probe → 7.2.1.1 / 12.1.1.1 (#45, v0.2.22) | primary-source review + probe safety tests ✓; vendor protocol and hardware evidence pending |
| INP-006 | Calibration/deadzones/remap UI | Implemented in part (calibration + primary key remap) | calibration → 7.3.1.1 (#13, v0.1.7); sanitizeKeymap/rebindPrimary/keyLabel + InputState.setKeymap + settings.keymap + Settings rebind UI → 7.3.2.1 (#254 remap half, v0.2.11) | calibration + keymap sanitise/conflict/steal/snapshot/migration tests ✓; per-device profiles Implemented (src/inputProfiles.js + settings.inputProfiles, legacy-seeded lossless migration → 7.3 remainder, v0.2.16) tests ✓; physical-device check owed #4 |

## UX / profiles / persistence / audio / perf (SPEC §§9–14)
UX-001 Boot/main/garage/settings/pause/HUD/save-resume ✓ 8.1.x ·
UX-002 Six UI presets ✓ src/hudPresets.js → 7.1.1.1 (visual pass owed) ·
UX-003 Minimap ✓ · PERF-001 target-FPS + real benchmark ✓ 8.3.1.1 + saved profiles ✓ 8.3.2.1 (v0.2.7) ·
PERF-002 manual overrides + tier independence ✓ · PERF-003 perf overlay measured ✓ ·
AUD-001 engine by RPM/load ✓ 7.4.1.1 · AUD-002 tyre/wind/rain/collision ✓ ·
AUD-003 spatial/interior-exterior — Implemented 7.4.2.1 + #43 transition remainder (v0.2.5/v0.2.19; audioMix + approachInterior tests ✓; manual listening/no-click check owed #1/#6) ·
SAV-001 versioned settings/vehicle/seed/profiles ✓ 8.2.1.1 (migration tested ✓) ·
| SAV-002 | Lifetime progress + garage unlocks | Implemented | bankProgress/sanitizeProgress (src/save.js) → 8.2.2.1 (#16, v0.1.1); src/unlocks.js requirements + garage guards → 8.2.2.1 remainder (v0.2.14) | progress + unlock threshold/fraction/fallback tests ✓ |

## Testing requirements (SPEC §16) status: see TEST_PLAN.md.
Determinism ✓ · connectivity-by-construction ✓ · physics invariants ✓ ·
fixed-timestep ✓ · save/load ✓ (logic) · fallback (WebGL screen) ✓ code ·
standalone/no-WASM/no-remote ✓ gates · Pages — owed 9.x · perf regression — owed 9.x.
