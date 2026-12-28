# DRIVE AMERICA — ROADMAP

Consumable, branchable increments. Each release = verified runnable
`index.html` + GitHub Release with test evidence (MASTER_PROMPT §11).

## v0.1.0 — First playable (2026-12-28) ✅
Single-file WebGL driving game: seeded procedural highway world, 8-car
catalog, bicycle-model physics with assists, traffic + police pursuit,
day/night cycle, 4 weather presets, 4 cameras, HUD + minimap, synthesized
audio, localStorage saves, keyboard + touch input, quality tiers.
Verified headlessly (Node physics/geometry tests + fake-GL smoke drive).

## v0.1.1 — Browser verification hardening 🔜
Real-browser pass (task 12.1.1): shader compile on ANGLE/D3D/Metal paths,
FPS on integrated GPUs, Safari WebGL2 quirks, mobile touch sanity.
Fix-forward only; no new features. Exit criteria: matrix in
COMPATIBILITY_MATRIX.md filled for ≥3 browsers, no console errors.

## v0.2.0 — Control & traffic depth ⏳
- Gamepad support (mapping, deadzones, bar graph in pause menu).
- Intersection AI: turning/yielding traffic at cross streets.
- Wet-grip tire tuning (fix rain over-rotation).
- Manual gearbox UI (physics stub exists).
Exit criteria: gamepad drive test, intersection chaos test, rain cornering test.

## v0.3.0 — Visual depth ⏳
- Shadow-map prototype measured against blob shadows (keep winner per tier).
- Clouds, rain particles, headlight road pooling improvements.
- Frustum culling + prop chunking if FPS data demands it.
Exit criteria: ≥30 fps target on integrated GPU at Medium; visual diff review.

## v0.4.0 — World depth ⏳
- Distinct road-type regimes (city grid, mountain pass), bridges.
- Roadside POIs (gas stations, diners) as simple structures.
- Named-route signage content.
Exit criteria: seed gallery screenshots across regimes.

## v1.0 — SPEC-complete ⏳
Remaining catalog items implemented or explicitly Deferred/Rejected with
rationale in REQUIREMENT_TRACEABILITY.md; benchmark mode; full browser
matrix; accessibility pass (remapping, subtitles for audio cues).

## Explicitly out of scope
- WASM anything (ADR-001 veto).
- Multiplayer / backend (static hosting constraint).
- Licensed music or real-brand logos (provenance constraint).
- Real-world map replication (optional SPEC mode; needs data pipeline).
