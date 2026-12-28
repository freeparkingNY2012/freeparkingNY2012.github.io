# DRIVE AMERICA — RELEASE NOTES

## v0.1.0 — First playable (2026-12-28)

**Artifact:** `index.html` (125 KB, single self-contained file — no WASM,
no network, no external assets). Playable at the GitHub Pages root.

### Highlights
- Seeded procedural American highway world (deterministic): winding road,
  elevation, cross streets, roadside props, camera-following terrain.
- 8-car catalog (parametric meshes, honestly labeled estimated specs),
  bicycle-model physics with ABS/traction/stability assists, reverse gear,
  handbrake, weather grip.
- Traffic with car-following + police pursuit with pull-over interaction.
- Day/night cycle with headlights, 4 weather presets, 4 cameras
  (chase/hood/orbit/cinematic), HUD + rotating minimap.
- Synthesized engine/wind/skid/horn audio (WebAudio, zero audio files).
- localStorage saves with Continue; touch controls; quality tiers
  (Low/Medium/High) with WebGL2→WebGL1 fallback.

### Task IDs completed
1.x foundation/docs/build · 2.x Godot eval + WASM veto (ADR-001) · 3.x world
gen · 4.x vehicles/physics · 5.x renderer · 6.1/6.3 traffic/police ·
7.1 input · 8.x UX · 9.1/9.2 audio · 10.1 tiers · 11.1–11.3 validation.

### Test evidence
- Node: world determinism, acceleration/braking/steering/reverse/grip,
  geometry audit (all meshes finite, indices valid, road normals +Y).
- Headless smoke drive (fake GL): boot→114 mph→pause→save. Passed.
- Real-browser GPU verification pending (task 12.1.1) — see
  COMPATIBILITY_MATRIX.md. No browser exists in the build sandbox.

### Known limitations
Blob shadows (no shadow maps yet), no rain particles, no gamepad yet,
lane-following traffic only, wet-steering needs tuning, no damage/fuel.
Full list in CURRENT_STATE.md.

## v0.1.1 (planned)
Browser hardening: matrix sweep, driver-specific shader fixes, FPS fixes.
## v0.2.0 (planned)
Gamepad input, intersection traffic AI, manual gearbox UI, wet-grip tuning.
