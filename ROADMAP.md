# DRIVE AMERICA — ROADMAP.md

Ordered project phases and dependencies (Master Prompt §4, §6, §19). The roadmap is
**active**: after each verified increment, work continues to the next unblocked task.
No phase is "the end."

## Phase 0 — Bootstrap (this increment)
- Documentation set (SPEC exists; create DECISIONS, ARCHITECTURE, ROADMAP, TASKS,
  TASK_TEMPLATE, REQUIREMENT_TRACEABILITY, COMPATIBILITY_MATRIX, ASSET_MANIFEST,
  TEST_PLAN, QUALITY_GATES, RELEASE_NOTES, CURRENT_STATE, NEXT_TASK).
- Technology evaluation recorded (DEC-001..007).
- Build/verify tooling.
- First atomic task delivered as a Release.

## Phase 1 — Playable vertical slice (Boot → Drive)
- Deterministic seeded world: procedural road network + terrain (DEC-002).
- Drivable vehicle: real longitudinal/lateral/suspension physics, fixed-step.
- WebGL2 renderer: chase camera, sky, lit road/terrain/vehicle, HUD.
- Game-flow UI: boot, main menu, garage/vehicle select, driving, pause, settings.
- Persistence scaffold (versioned save).
- Release v0.1.0.

## Phase 2 — World depth
- Road typologies (interstate, arterial, local, rural, scenic, mountain).
- Intersections, interchanges, bridges, tunnels.
- Cities/towns/suburbs generation; roadside objects, signs, markings.
- Chunk streaming + determinism; predictive loading.

## Phase 3 — Vehicle depth
- Full longitudinal model (engine torque curves, drivetrain, transmission, diffs).
- Tire model (slip, temperature, wear), braking (ABS), aerodynamics.
- Damage/collision, mechanical reliability.
- More vehicle specs; garage detailing; cockpit/camera modes.

## Phase 4 — Traffic & law enforcement
- Civilian traffic AI (lane follow, lane change, intersections, lights).
- Police spawning, pursuit behavior, performance LOD.

## Phase 5 — Rendering & visuals
- PBR materials, procedural textures/noise, normal/roughness maps.
- Lighting: shadows (cascaded), IBL/probes, ambient occlusion.
- Sky/weather visuals, particles, post-processing (tonemap, bloom, AA, DoF).
- Vegetation, LOD/HLOD, instancing, occlusion culling.

## Phase 6 — Inputs, audio, performance
- Full input abstraction (gamepad, touch, wheel/FFB adapters, calibration).
- Audio engine (engine by RPM, tires, wind, collisions, spatial).
- Automated benchmark + adaptive quality (SPEC §11).
- UI presets fully realized (SPEC §9).

## Phase 7 — Hardening & scale
- Optimization passes measured against baselines (SPEC §17).
- Expanded vehicle/world catalogs.
- Visual regression, performance regression, broad device coverage.

## Dependency notes
- Phase 1 unblocks all later phases.
- Phase 3 depends on Phase 1 vehicle skeleton.
- Phase 4 depends on Phase 2 world + Phase 3 vehicle.
- Phase 5 depends on Phase 1 renderer foundation.
- Phase 6 depends on Phases 1–5.
- Phase 7 depends on Phases 1–6.
