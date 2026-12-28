# Drive America — Next Task (exact, claimable cold)

## Next independent ready task

## 3.2.2.1 — Vehicle interior/cockpit with dashboard instruments (Issue #9)
- **Objective:** Add a simple cockpit shell and gauges driven by physics state
  (`rpm`/`speed`), visible in the hood/first-person camera.
- **Scope:** a reusable pure gauge-state helper, focused tests, and a small
  three.js cockpit/dashboard attached to the player/hood camera as appropriate.
- **Non-goals:** full manufacturer interiors or verified factory instrument data.
- **Dependencies:** the existing vehicle roster, physics state, and camera modes.
- **Expected files:** `src/cockpit.js` (or equivalent), `src/main.js`, focused
  tests, and the current state/backlog/traceability documents.
- **Acceptance:** gauges move with rpm/speed in tests and manual drive; the
  standalone single-file build remains valid. Browser observation is still owed.
- **Validation:** focused Node tests plus `npm run verify`; do not claim a visual
  pass without a real browser.
- **Risk/rollback:** keep the cockpit additive so the existing physics model and
  other camera modes remain unchanged; revert the focused change if it regresses.
- **Status:** ready (unclaimed at audit; #10 is already claimed)

## Completed in this session

### 11.1.1.2 — Verify build reproducibility locally (Issue #47) ✅
- Added `tools/verify.mjs`, `npm run verify`, and README/TEST_PLAN documentation.
- `npm run verify` passed: 57/57 tests, build, standalone gate, and artifact match.
- A deliberate stale `index.html` probe failed with the expected stale-artifact
  message (exit 1), and the original artifacts were restored.

## Claimed by the other session — do not duplicate

## 7.3.1.1 — Input calibration (Issue #13)
- Claimed on `arena/52e20a82-freeparkingny2012-github-io`; its v0.1.7 work merged
  into main as PR #160. This session leaves #13 and #35 to that contributor.

## Blocked-on-browser queue (do not fake)

#1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.
No real browser is available in this sandbox; Node tests are not a browser pass.

### Other ready leaves

#11/#32 interchanges · #12 post-processing probe · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation. Reconcile duplicate
IDs against `TASKS.md` before claiming. #28 fixed-step framerate-independence
soak is complete and retained in `tests/physics.test.mjs`; the merged combined
suite is 57/57.
