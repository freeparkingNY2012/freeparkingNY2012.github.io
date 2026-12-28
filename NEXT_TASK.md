# Drive America — Next Task (exact, claimable cold)

## Manual validation priority

## 9.1.1.1 — Real-browser smoke pass (Issue #1)
- **Objective:** Prove the shipped single HTML actually plays in a real browser.
- **Scope:** Serve `index.html`; boot → Enter → Free Drive; drive with WASD; inspect
  the console; record browser/version/renderer and measured performance honestly.
- **Acceptance:** Driving HUD is reached; acceleration/steering/braking work; console
  errors are recorded; results are written to `CURRENT_STATE.md` and release notes.
- **Status:** ready, but not claimable as validated in this sandbox because no real
  browser is available. Do not infer a pass from Node tests.

## Next independent ready task

## 11.1.1.2 — Verify build reproducibility locally (Issue #47)
- **Objective:** Add one-command local verification mirroring CI: test + build +
  standalone + artifact-match.
- **Scope:** `tools/verify.mjs`, `npm run verify`, README/TEST_PLAN documentation.
- **Non-goals:** CI changes beyond calling the same script; gameplay changes.
- **Dependencies:** v0.1.3 build and standalone gate.
- **Expected files:** `tools/verify.mjs`, `package.json`, `README.md`, `TEST_PLAN.md`.
- **Acceptance:** `npm run verify` passes on a clean tree and fails loudly when the
  artifact is stale.
- **Validation:** `npm run verify` exit 0; intentional stale-artifact check fails.
- **Risk/rollback:** revert the focused tooling change if verification is misleading.
- **Status:** ready

### Follow-on queue

Real-browser/device checks (#1, #4–#6), Pages live verification (#7), then traffic
routing (#8/#33), interchanges (#11), and the other ready research tasks (#25, #38,
#45). #28 fixed-step framerate-independence soak is complete: `tests/physics.test.mjs`
passes with 47/47 combined tests and no physics model change was needed.
