# Drive America — Next Task (exact, claimable cold)

## Next independent ready task

## 11.1.1.2 — Verify build reproducibility locally (Issue #47)
- **Objective:** Add one-command local verification mirroring CI: test + build +
  standalone + artifact-match.
- **Scope:** `tools/verify.mjs`, `npm run verify`, README/TEST_PLAN documentation.
- **Non-goals:** CI changes beyond calling the same script; gameplay changes.
- **Dependencies:** the v0.1.5 build and standalone gate.
- **Expected files:** `tools/verify.mjs`, `package.json`, `README.md`, `TEST_PLAN.md`.
- **Acceptance:** `npm run verify` passes on a clean tree and fails loudly when the
  artifact is stale.
- **Validation:** `npm run verify` exit 0; intentional stale-artifact check fails.
- **Risk/rollback:** revert the focused tooling change if verification is misleading.
- **Status:** ready

## Claimed or manual work — do not duplicate
- **#35 / 6.1.2.2.3 visual traffic-signal heads:** claimed by the other contributor
  on `arena/52e20a82-freeparkingny2012-github-io`; leave it to that session.
- **#1–#7, #14 manual/browser validation:** ready but not validated in this sandbox;
  no real browser is available. Do not infer a pass from Node tests.

### Follow-on queue

After #47, select another unclaimed ready leaf such as #9 interiors, #13 input
calibration UI, #10 suspension remainder, #11/#32 interchanges, #12 post-processing
probe, #25 WebGPU probe, #38 manufacturer-spec validation, or #45 WebHID FFB research.
#28 fixed-step framerate-independence soak is complete: `tests/physics.test.mjs`
passes within the 55/55 combined suite and no physics model change was needed.
