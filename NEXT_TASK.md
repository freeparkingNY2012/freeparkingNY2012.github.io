# Drive America — Next Task (exact, claimable cold)

Base: v0.1.11 (condition + clouds + spatial audio + wheel adapters +
saved benchmark profiles).

## 7.3.2.1 — Remappable driving keys (INP-006 remainder)
- **Requirements:** INP-006 · **Phase:** 7 input & audio
- **Objective:** the driving keys (throttle/brake/left/right/handbrake/
  reverse) are remappable in settings, persisted in the versioned save,
  and the defaults reproduce today's WASD/arrows behaviour exactly.
- **Exact scope:**
  1. Pure helpers in `src/input.js`: `DEFAULT_KEY_BINDINGS`,
     `sanitizeKeyBindings(raw)` (valid `KeyboardEvent.code` strings from
     an allow-list of plausible keys, duplicate codes resolved by
     falling back to defaults field-by-field, never throws).
  2. `InputState` gains `bindings` + `setKeyBindings()`; `snapshot()`
     throttle/brake/steer/handbrake/reverse read the bindings (both
     WASD-cluster and arrow keys remain acceptable assignments);
     blur/keyup bookkeeping uses `e.code` generically so remapped keys
     release correctly. Camera/shift/pause keys handled directly in
     `src/main.js` stay fixed — document that boundary.
  3. `src/save.js`: `keyBindings` setting sanitised through migration.
  4. Settings UI (`index.template.html` + `src/main.js` sync/read):
     one `<select>` per remappable action offering the allow-listed
     codes, wired into the existing settings save flow; reset-save
     restores defaults.
- **Non-goals:** per-device profiles, gamepad button remapping, mouse
  bindings, chord/modifier bindings, remapping camera/shift/pause.
- **Dependencies:** InputState + calibration (7.3.1.1 shipped), save
  migration pattern (shipped).
- **Expected files:** `src/input.js`, `src/save.js`, `src/main.js`,
  `index.template.html`, `tests/input.test.mjs`, docs.
- **Acceptance:** helper tests pass (defaults identity, allow-list
  rejection, duplicate resolution, remapped snapshot behaviour,
  migration); combined `npm test` passes; build + standalone gate
  pass. Physical keyboard feel check owed under #4/#1.
- **Claim:** comment on the GitHub issue for this leaf with this session
  branch before starting (AGENT_PROTOCOL §3); swap `status:ready` ->
  `status:claimed`. Do not duplicate the cockpit mesh work in flight
  under #9 (VEH-003/3.2.2.1).

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 7.3.2.1
#10 suspension travel remainder (4.2.2.1, claimed) · #11/#32 interchanges
(claimed) · #12 post-processing probe · #25 WebGPU probe · #38
manufacturer-spec validation · 8.1.2.1 UI presets · per-device profiles.
Reconcile duplicates (#19-#95, #243+ generated).
