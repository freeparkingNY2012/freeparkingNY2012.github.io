# Drive America — Next Task (exact, claimable cold)

## 10.1.1.3 — Interior/exterior acoustic transition (Issue #43)
- **Requirements:** AUD · **GitHub:** #43 · **Phase:** 10 advanced technique
- **Objective:** Smooth the engine/wind/rain mix between cockpit/hood and
  chase cameras without clicks or pops; retain the existing camera mix.
- **Exact scope:**
  1. Add a pure bounded approach/interpolation helper in `src/audio.js`
     for the interior factor. It must handle invalid/current/target values,
     zero/negative dt, and never overshoot the target.
  2. Keep a smoothed interior factor in `GameAudio`; advance it from the
     actual frame dt passed by `src/main.js`, then feed the existing
     `audioMix` and WebAudio `setTargetAtTime` parameters. Preserve the
     pure `audioMix` API and the hood/chase/cinematic camera mapping.
  3. Add tests for monotonic transitions, bounds, dt edge cases, and the
     existing hood/chase mapping. Do not claim audible validation from
     Node: manual listening and console checks remain owed #1/#6.
- **Non-goals:** spatialization (#43's separate 10.1.1.4), new audio
  assets, renderer changes, or changing the established mix ratios without
  a measured reason.
- **Expected files:** `src/audio.js`, `src/main.js`, `tests/core.test.js`,
  `TASKS.md`, `REQUIREMENT_TRACEABILITY.md`, `RELEASE_NOTES.md`,
  `CURRENT_STATE.md`, `NEXT_TASK.md`.
- **Acceptance:** pure transition tests + build + standalone gate + verify
  green; hood and chase produce distinct mix targets, with smooth bounded
  transitions. Manual audible difference/no-click check is explicitly owed.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** an incorrect dt or state reset could cause a jump;
  keep the helper pure and revert the audio/commit if transitions regress.
- **Claim:** comment on #43 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after acoustic transition
#25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec
validation · merging the two physics models (own leaf, high risk) ·
tunnels only with a ridge-crossing design.
