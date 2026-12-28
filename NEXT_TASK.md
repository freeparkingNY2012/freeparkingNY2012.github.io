# Drive America — Next Task (exact, claimable cold)

Base: v0.1.9 (condition systems + clouds + spatial/interior audio).

## 7.2.2.1 — Wheel/pedal/shifter device adapters (INP-004)
- **Requirements:** INP-004 · **Phase:** 7 input & audio
- **Objective:** racing-wheel/pedal/shifter sets that present through the
  Gamepad API drive the shipped car correctly when detected, with the
  existing gamepad/keyboard/touch behaviour byte-identical when no wheel
  is present.
- **Exact scope:**
  1. Pure helpers in `src/input.js`: `classifyGamepadId(id)` (wheel-like
     id detection, case-insensitive, never throws on odd ids) and
     `mapWheelDevice(padLike, profile)` returning bounded
     `{steer, throttle, brake, handbrake, shiftUp, shiftDown}` with
     clamped/inverted axis handling and pedal calibration reuse
     (`calibratePedal`/`calibrateSteer`).
  2. Sanitised wheel profile in the versioned save (`src/save.js`):
     axis/button indices + invert flags, clamped to sane ranges, defaults
     reproducing today's `pollGamepad` mapping for standard gamepads.
  3. `InputState.pollGamepad` uses the wheel mapper only when a
     wheel-like device is the active pad; otherwise the current mapping
     is unchanged. No permission prompts, no `navigator.hid` calls
     (WebHID/FFB remains the separate #45 research leaf), no torque-FFB
     claim — rumble adapter only, as today.
- **Non-goals:** WebHID device access, true force feedback, per-device
  cloud profiles, shifter gait/H-pattern modelling beyond up/down edges.
- **Dependencies:** InputState + calibration (7.3.1.1, shipped), save
  migration pattern (shipped).
- **Expected files:** `src/input.js`, `src/save.js`, `src/main.js`
  (only if a settings control is added), `tests/core.test.js` or
  `tests/input.test.mjs`, docs.
- **Acceptance:** helper/mapper tests pass (classification, clamping,
  inversion, pedal calibration reuse, fallback identity for standard
  pads); combined `npm test` passes; build + standalone gate pass.
  Physical wheel check recorded honestly as owed under #4 when no
  device is available — never claimed from unit tests.
- **Claim:** comment on the GitHub issue for this leaf with this session
  branch before starting (AGENT_PROTOCOL §3); swap `status:ready` ->
  `status:claimed`. Do not duplicate the cockpit mesh work in flight
  under #9 (VEH-003/3.2.2.1) or the WebHID FFB research under #45.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 7.2.2.1
#10 suspension travel remainder (4.2.2.1, claimed) · #11/#32 interchanges
(claimed) · #12 post-processing probe · #25 WebGPU probe · #38
manufacturer-spec validation · key remapping + per-device profiles
(7.3 backlog) · 8.3.2.1 saved benchmark profiles. Reconcile duplicates
(#19-#95, #243+ generated).
