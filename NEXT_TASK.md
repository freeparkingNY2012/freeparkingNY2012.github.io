# Drive America — Next Task (exact, claimable cold)

## 4.10.2.2 — Mechanical failures v1: overheat stall + over-rev engine damage (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
- **Objective:** SPEC §6.12 "Engine overheating and failure" +
  "Over-revving damage", bounded v1 in src/physics.js using existing
  state (coolantTemp, rpm): (a) overheat: coolant >=0.98 sustained >2 s
  latches overheatStall (power x0.05) until coolant <0.7; (b) over-rev:
  rpm > redline*1.02 under throttle accumulates state.engineDamage
  0..1, power derate (1-0.5*engineDamage). Pure helpers exported
  (overRevRate, engineDamageFactor). Garage repairs engineDamage +
  clears stall (extend existing repair rule); race panel shows ENG%.
- **Out of scope (document):** transmission/differential/steering/
  brake component failures, fatigue curves — remain deferred.
- **Acceptance:** unit tests (helper curves/bounds; manual-gear
  over-rev accumulates damage; coolant forced hot latches stall and
  recovers after cool-down; racing/launch normal driving unaffected;
  legacy states init safely); existing tests still pass.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.

## Done since this file was written
- 3.2.2.1 cockpit (#9) v0.1.8 (main PR #339; this branch's duplicate
  instruments.js implementation dropped in the v0.2.9 reconciliation) ·
  7.1.1.1 HUD presets (#261) v0.1.9 · 2.2.3.1 interchange ramps (#11)
  v0.2.0 · 4.2.2.1 suspension travel/damping + tyre load-sensitivity
  (#10) v0.2.1–v0.2.2 · 4.9.2.1 tyre temp/wear + engine cooling v0.2.3 ·
  3.2.2.2 brake glow + tyre deformation v0.2.4 · 7.4.2.1 audio mix
  v0.2.5 · 3.2.2.3 dirt layering v0.2.6 · 8.3.2.1 benchmark profiles
  v0.2.7 · 4.10.2.1 impact damage v0.2.8 · soak test + verify gate via
  main PR #338 (#28/#47). All on PR #341 (pending review/merge).
  Issues #9/#261/#11 closes were anti-spam-refused 2026-12-28 — retry
  spaced, once each. NOTE: main's proposed 4.2.2.1-remainder leaf is
  already superseded by this branch's v0.2.1/v0.2.2 implementation.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 4.10.2.2
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation · key remapping/per-device profiles
(7.3 backlog) · bridges/tunnels rules (2.2.2.2).
