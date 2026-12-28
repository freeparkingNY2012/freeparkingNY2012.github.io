# Drive America — Next Task (exact, claimable cold)

## 8.3.2.1 — Saved benchmark profiles (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
- **Objective:** persist benchmark results (frame-time percentiles,
  quality tier used, device-ish label user-chosen) into the save
  (settings/profile area of src/save.js with sanitization + migration),
  list saved profiles, allow delete/apply-quality. Pure helpers in a
  small module (src/benchmarkProfiles.js) + minimal UI wiring where
  the existing benchmark lives in main.js. No browser benchmark claims:
  profiles store whatever the in-page benchmark measured that session.
- **Acceptance:** helpers unit-tested (sanitize hostile shapes/NaN,
  cap count, round-trip through save migration, apply maps to known
  quality tiers only); existing save tests still pass.
- **Validation:** `npm test && npm run build && npm run check`.

## Done since this file was written
- 3.2.2.1 cockpit (#9) v0.1.8 · 7.1.1.1 HUD presets (#261) v0.1.9 ·
  2.2.3.1 interchange ramps (#11) v0.2.0 · 4.2.2.1 suspension
  travel/damping (#10) v0.2.1 · tyre load-sensitivity v0.2.2 ·
  4.9.2.1 tyre temp/wear + engine cooling v0.2.3 ·
  3.2.2.2 brake glow + tyre deformation v0.2.4 ·
  7.4.2.1 interior/exterior audio mix v0.2.5 ·
  3.2.2.3 dirt layering (damage deferred) v0.2.6.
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
