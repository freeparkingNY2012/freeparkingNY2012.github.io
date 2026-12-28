# DRIVE AMERICA — ROADMAP

Ordered phases and dependencies. No dates, durations, or time estimates anywhere (MASTER §6).
Task detail lives in `TASKS.md`; requirement detail in `SPEC.md` / `REQUIREMENT_TRACEABILITY.md`.

## Phase 1 — Bootstrap & technology evaluation
Repo/GitHub state reconciled; requirement IDs assigned (1,669); traceability, architecture,
decisions, compatibility, asset, test-plan, and quality-gate documents created; Godot evaluated
and disqualified for browser runtime (ADR-001); WebGL2 custom renderer chosen (ADR-002).
**Exit evidence:** docs committed, labels + first Issues created, ADR-001/002 recorded.

## Phase 2 — Core foundation
Seeded RNG/noise, math, fixed-timestep loop, versioned persistence, input abstraction
(keyboard/gamepad/touch + honest rumble), procedural audio, esbuild single-file packaging,
standalone checker, CI.
**Depends on:** Phase 1. **Exit evidence:** `npm test` green; built artifact passes standalone check.

## Phase 3 — Procedural world
Seeded terrain heightfield; road graph (highway ring + interchanges simplified, arterial grid,
town grid, rural curves) with connectivity validation; road ribbons + intersection discs;
surface lookup shared by physics/render/traffic; instanced props (vegetation, buildings,
lights, signs, barriers); then chunk streaming (3.6.x) behind the same sampler API.
**Depends on:** Phase 2. **Exit evidence:** determinism + connectivity + surface-consistency tests.

## Phase 4 — Vehicle simulation
Mass/chassis loads, steering (Ackermann), engine/gearbox/drivetrain, Pacejka-inspired tires
(combined slip, load/temperature/wear), suspension loads, aero, assists per sim-depth profile,
damage/failure state variables, telemetry hooks. Validation scenarios in `tests/physics.test.mjs`.
**Depends on:** Phase 2 (world surface API in Phase 3 for integration tests).

## Phase 5 — Rendering
WebGL2: terrain/road materials, sky/sun/fog/time-of-day, instanced props, vehicle meshes with
lights, single-cascade shadows, rain, headlight spotlights, tonemapping, cameras, adaptive
resolution. Advanced SPEC §5 techniques enter only as measured, benchmarked increments.
**Depends on:** Phase 3 world data.

## Phase 6 — Traffic & police
Route-loop traffic v1 (done in first playable increment) → full graph routing, intersection
right-of-way, traffic lights, merging/yielding; police spawn/pursuit/interaction polish.
**Depends on:** Phases 3–4.

## Phase 7 — Vehicle content
Data schema with provenance (done v0.1.0, all `estimated`); expand roster; validate specs against
manufacturer sources to raise confidence; per-vehicle aero/body variants; damage visuals.
**Depends on:** Phase 4 parameters, Phase 5 presentation.

## Phase 8 — Game experience (UX)
Boot/menu/garage/world-entry/HUD presets/pause/settings/save-resume polish; input configuration
UI (remapping, calibration); touch layout refinements. (First playable version in v0.1.0.)
**Depends on:** Phases 2–5.

## Phase 9 — Performance system
Capability detection, measured benchmark + recommendation (v0.1.0), quality presets, adaptive
quality from measured bottlenecks, regression budgets in CI.
**Depends on:** Phase 5.

## Phase 10 — Audio completion
Engine/load/wind/tire/suspension/collision/weather/traffic layers, interior/exterior mixing,
spatialization where supported. (Procedural core in v0.1.0.)
**Depends on:** Phase 2 audio core.

## Phase 11 — Release engineering
Standalone/WASM/external-dependency gates in CI, GitHub Pages verification, tagged releases
with the standalone HTML artifact and honest limitations. (v0.1.0 cut at first playable increment.)
**Depends on:** all phases, continuously.

## Dependency spine (critical path)
1 → 2 → 3 → 5 → 8(first playable) → 4(integration) → 6 → 7 → 9 → 10, with 11 gating every release.
Research tracks (WebGPU probe 1.2.1.3, WebHID FFB 13.x research in TASKS, baked-lighting study)
run in parallel and feed decisions; they never block the spine.
