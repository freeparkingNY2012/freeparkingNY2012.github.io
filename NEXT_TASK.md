# Drive America — Next Task (exact, claimable cold)

## 7.3-remainder — Per-device input profiles (calibration + keymap slots)
- **Requirements:** INP-006 (remainder) · **GitHub:** #254 (remainder) · **Phase:** 7 input
- **Objective:** Multiple named input profiles so different devices/players
  can keep separate calibration + keybinding sets; the active profile is
  applied to InputState and persisted.
- **Exact scope:**
  1. Pure helpers in `src/input.js` (or a small `src/inputProfiles.js`
     importing the shipped sanitizers): `sanitizeProfiles(raw)` ->
     { activeId, profiles: [{ id, name, calibration, keymap }] } with
     bounds (max ~6 profiles, id/name sanitized, unknown device kinds
     dropped), `defaultProfiles()` (one "Default" profile seeded from
     current settings), `profileById`, `upsertProfile`, `removeProfile`
     (never remove the last / the default fallback rules explicit).
  2. Persistence in `src/save.js`: `settings.inputProfiles` sanitized in
     migrateSave; backward compatible (missing -> default profile built
     from legacy inputCalibration/keymap so existing users keep settings).
  3. Settings UI: profile selector + rename/new/duplicate/delete (keep
     minimal: select + New + Delete), applying a profile immediately
     re-runs InputState.setCalibration/setKeymap and persists. Legacy
     calibration sliders/keymap rows edit the ACTIVE profile.
- **Non-goals:** per-device auto-detection switching mid-drive, cloud
  profiles, gamepad button remapping (axes/triggers stay), more than the
  bounded profile count.
- **Dependencies:** calibration (v0.1.7), key remapping v1 (v0.2.11).
- **Expected files:** `src/input.js` and/or `src/inputProfiles.js`,
  `src/save.js`, `src/main.js`, `index.template.html`, tests, docs.
- **Acceptance:** pure tests: sanitize garbage/bounds, legacy-settings
  migration into default profile, upsert/remove edge cases (last profile,
  active removal fallback), snapshot reflects active profile after
  switch; combined `npm test` + build + gate + verify. Physical-device
  check owed #4.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** migration must be lossless for current saves;
  reverting restores single-profile v0.2.15 behaviour.
- **Claim:** comment on #254 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 7.3-remainder
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation · merging the two physics models
(own leaf, high risk) · tunnels only if a ridge-crossing design is
specified (terrain conforms to roads today).
