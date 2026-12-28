# Drive America — Next Task (exact, claimable cold)

## 4.9.2.1 — Tyre temperature/wear + engine cooling (next leaf)
- **Status:** unclaimed. NOTE: re-check GitHub issue list for an existing
  leaf/claim before starting (mutations were rate-limited 2026-12-28;
  prefer spaced, single mutations).
- **Objective:** pure-physics thermal model in src/physics.js: tyre
  temperature from slip/speed energy input with cooling at speed,
  wear accumulation reducing grip slightly; engine coolant temp with
  radiator/airflow cooling. Feed existing brakeTemp-style HUD/debug.
- **Acceptance:** state fields + helpers in physics.js; grip/wear
  effects bounded and documented; unit tests (heat-up under slip,
  cool-down at speed, wear monotonic, bounds); chase/hood unchanged
  except optional debug readout.
- **Validation:** `npm test && npm run build && npm run check`.

## Done since this file was written
- 3.2.2.1 cockpit (#9) v0.1.8 · 7.1.1.1 HUD presets (#261) v0.1.9 ·
  2.2.3.1 interchange ramps (#11) v0.2.0 · 4.2.2.1 suspension
  travel/damping (#10) v0.2.1 · tyre load-sensitivity v0.2.2.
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
