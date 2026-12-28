# Drive America — Next Task (exact, claimable cold)

## 7.2.2.1 — Wheel/pedal/shifter gamepad adapters (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
- **Objective:** pure mapping helpers in src/input.js for racing-wheel
  style gamepads (SPEC §8 devices): detectWheelLike(padId) heuristic,
  mapWheelAxes({axes, buttons}) -> {steer(-1..1 scaled by wheel range),
  throttle, brake, clutch ignored-documented, shiftUp/Down edges from
  paddle buttons}. Integrate into InputState.pollGamepad: when a
  wheel-like pad is connected, its axes feed padSteer/padThrottle/
  padBrake through the existing calibration; standard pads unchanged.
  No FFB claims (rumble only, existing adapter note stays).
- **Acceptance:** unit tests (detection heuristics incl. false-positive
  guards, axis mapping/clamps/edges, garbage axes safe, standard-pad
  path unchanged); InputState snapshot with synthetic wheel pad.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
  Hardware/browser check still owed under #4 — helpers only claim mapping.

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

### Other ready leaves after 7.2.2.1
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation · key remapping/per-device profiles
(7.3 backlog) · bridges/tunnels rules (2.2.2.2).
