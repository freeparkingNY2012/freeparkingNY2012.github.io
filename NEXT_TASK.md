# Drive America — Next Task (exact, claimable cold)

## 4.10.2.1 — Damage from impacts + handling degradation (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
- **Objective:** pure module src/damage.js: impactDamageStep(damage,
  impactSpeed) bounded 0..1 (slow taps ~free, fast hits costly),
  damageFactors(damage) -> {grip, power} derates, damageTint for paint
  darkening. Wire: stepVehicle env.damage scales grip limit + drive
  force; main.js collision sites (prop + traffic, speed BEFORE the
  *= damp) accumulate playerDamage; race panel shows DMG%; paint
  darkens via damageTint; entering the garage repairs (damage=0) —
  document that rule. Steering pull explicitly out of scope.
- **Acceptance:** helpers unit-tested (monotone, bounds, gentle tap
  ~0, max hit <1 per impact, factors unity at 0 damage, garbage-safe);
  physics integration test (damaged car accelerates/brakes measurably
  less, never negative); existing tests still pass.
- **Validation:** `npm test && npm run build && npm run check`.

## Done since this file was written
- 3.2.2.1 cockpit (#9) v0.1.8 · 7.1.1.1 HUD presets (#261) v0.1.9 ·
  2.2.3.1 interchange ramps (#11) v0.2.0 · 4.2.2.1 suspension
  travel/damping (#10) v0.2.1 · tyre load-sensitivity v0.2.2 ·
  4.9.2.1 tyre temp/wear + engine cooling v0.2.3 ·
  3.2.2.2 brake glow + tyre deformation v0.2.4 ·
  7.4.2.1 interior/exterior audio mix v0.2.5 ·
  3.2.2.3 dirt layering (damage deferred) v0.2.6 ·
  8.3.2.1 saved benchmark profiles v0.2.7.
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
