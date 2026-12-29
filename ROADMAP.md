> **Superseded 2026-12-29:** the owner discontinued the project
> (DECISIONS.md ADR-010). This roadmap is retained for history only; no
> phases will be executed.

# Drive America — Roadmap (no time estimates, per MASTER_PROMPT §6)

Phases are dependency-ordered; leaf tasks live in TASKS.md (≥4-level IDs).

## Phase 1 — Bootstrap & toolchain (done v0.1.0)
Docs set, requirement IDs, task tree, GitHub issues, esbuild single-file build,
standalone gate, Node test harness. (Tasks 1.x)

## Phase 2 — Deterministic world core (done v0.1.0, hardening next)
Seeded RNG/noise, districts, grid+interstate roads, terrain-following strips,
chunk streaming, instanced scenery, colliders. Next: bridges/tunnels,
interchanges, richer signs. (2.x)

## Phase 3 — Vehicle catalogue & presentation (v0.1.0 base)
5 archetypes + procedural meshes (wheels steer/spin, lights, paint, police
livery). Next: interiors/cockpit, dirt/damage, brake glow, more categories
with sourced data discipline. (3.x)

## Phase 4 — Dynamics core (v0.1.0 base)
Pure physics model done; next: suspension travel model, tyre temperature/
wear, drivetrain losses, damage/failures, thermal systems. (4.x)

## Phase 5 — Rendering & environment (v0.1.0 base)
Day/night, weather, rain, fog, headlights, ACES, shadows, MSAA.
Next: evaluate post chain (SMAA/bloom options), reflections, volumetrics —
each via prototype+measurement per SPEC §18, never by nameplate. (5.x)

## Phase 6 — Traffic & police AI (v0.1.0 base)
Grid lane following + pursuit. Next: routing on road graph, intersections/
lights, lane changes, merge/yield, density by district. (6.x)

## Phase 7 — Inputs & audio (v0.1.0 base)
Keyboard/gamepad/touch, procedural audio. Next: remapping UI, calibration/
dead-zones UI, wheel/pedal adapters where browser APIs permit. (7.x)

## Phase 8 — UX, saves, performance systems (v0.1.0 base)
Menus/HUD/presets-lite, versioned save, tiers/auto/benchmark.
Next: full UI presets (Driving…Debugging), profiles export, deeper telemetry. (8.x)

## Phase 9 — Validation & release hardening
Real-browser/device manual pass, perf regression checks, Pages verification.
Gate: QUALITY_GATES.md. (9.x)

## Phase 10 — Advanced catalogues (research-track)
SPEC §5/§7 technique inventories: prototype-and-measure each candidate
(renderer compatibility first), record implement/defer/reject per §18.
