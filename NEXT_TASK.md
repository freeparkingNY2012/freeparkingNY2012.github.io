# Drive America — Next Task (exact, claimable cold)

## 3.2.2.2 — Brake glow + tyre deformation visuals (next leaf)
- **Status:** unclaimed. Re-check GitHub for an existing leaf/claim
  before starting; mutations were anti-spam-refused 2026-12-28 —
  use spaced single mutations only.
- **Objective:** consume the thermal state now in physics (brakeTemp,
  tyreTemp) visually: brake discs glow emissive with brakeTemp (and
  only when actually braking/heated), tyres subtly deform/darken with
  load+temp. Pure mapping helper (e.g. in src/instruments.js style or
  new src/thermalVisuals.js) + renderer wiring in syncCarMesh; keep
  chunk/traffic cost negligible (shared materials per temp band or
  per-car emissive intensity on player+police only).
- **Acceptance:** helper unit-tested (cold=no glow, hot+braking=glow,
  bounded); player/police meshes consume it; traffic unaffected;
  chase/hood framing unchanged.
- **Validation:** `npm test && npm run build && npm run check`.

## Done since this file was written
- 3.2.2.1 cockpit (#9) v0.1.8 · 7.1.1.1 HUD presets (#261) v0.1.9 ·
  2.2.3.1 interchange ramps (#11) v0.2.0 · 4.2.2.1 suspension
  travel/damping (#10) v0.2.1 · tyre load-sensitivity v0.2.2 ·
  4.9.2.1 tyre temp/wear + engine cooling v0.2.3.
  All on PR #341 (pending review/merge on main). Issues #9/#261/#11
  closes were anti-spam-refused 2026-12-28 — retry spaced, once each.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 3.2.2.1
#10 suspension travel remainder (4.2.2.1) · #11/#32 interchanges ·
#12 post-processing probe · #28 framerate soak test · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation · key remapping
+ per-device profiles (7.3 backlog). Reconcile duplicates (#19-#95).
