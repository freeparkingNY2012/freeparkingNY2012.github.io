# Drive America — Next Task (exact, claimable cold)

## 7.3.1.1 — Input calibration (dead-zones, sensitivity curves, remapping)
- **Requirements:** INP-006 · **GitHub:** #13 · **Phase:** 7 inputs
- **Objective:** Let players tune gamepad steering + pedals without code
  changes, persisted in the versioned save.
- **Exact scope:**
  1. Pure helpers in `src/input.js`: symmetric dead-zone (with rescaling so
     full deflection still reaches 1), exponential response curve
     (`applyCurve(v, expo)`), and `sanitizeCalibration()` with safe bounds.
  2. Save schema: add `inputCalibration {steerDeadzone, steerExpo,
     pedalDeadzone, pedalExpo}` with migration defaults + garbage clamping
     (extend `src/save.js`).
  3. Apply in `InputState` to pad steer/throttle/brake before merging with
     keyboard/touch (keyboard digital stays exact 0/1 by design).
  4. Settings UI sliders for the four values with live readouts.
- **Non-goals:** wheel torque FFB (platform-limited, ADR-008), key rebinding
  beyond existing fixed layout, per-device profiles (separate leaf).
- **Dependencies:** input abstraction + save migration tests (shipped).
- **Expected files:** `src/input.js`, `src/save.js`, `src/main.js`,
  `index.template.html`, `tests/core.test.js`, docs.
- **Acceptance:** unit tests prove dead-zone rescaling (below -> 0, at max
  -> 1, monotonic), curve endpoints/monotonicity, calibration sanitisation,
  and save migration preserving/resetting values; combined `npm test`
  passes; build + standalone gate pass; manual browser/device check owed
  under #4 (never fabricated).
- **Validation:** `npm test && npm run build && npm run check`.
- **Risk & rollback:** calibration must default to identity (deadzone 0,
  expo 1) so existing feel is unchanged; revert restores v0.1.6 input.
- **Claim:** comment on #13 with this session branch before starting
  (AGENT_PROTOCOL §3); remove `status:ready`, add `status:claimed`.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 7.3.1.1
#9 interiors (3.2.2.1) · #10 suspension travel remainder (4.2.2.1) ·
#11/#32 interchanges · #12 post-processing probe · #28 framerate soak test ·
#25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec validation.
Reconcile duplicates (#19-#95) against TASKS.md before claiming.
