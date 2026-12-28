# Drive America — Next Task (exact, claimable cold)

## Next independent ready task

## 11.1.1.2 — Verify build reproducibility locally (Issue #47)
- **Objective:** Add one-command local verification mirroring CI: test + build +
  standalone + artifact-match.
- **Scope:** `tools/verify.mjs`, `npm run verify`, README/TEST_PLAN documentation.
- **Non-goals:** CI changes beyond calling the same script; gameplay changes.
- **Dependencies:** the v0.1.6 build and standalone gate.
- **Expected files:** `tools/verify.mjs`, `package.json`, `README.md`, `TEST_PLAN.md`.
- **Acceptance:** `npm run verify` passes on a clean tree and fails loudly when the
  artifact is stale.
- **Validation:** `npm run verify` exit 0; intentional stale-artifact check fails.
- **Risk/rollback:** revert the focused tooling change if verification is misleading.
- **Status:** ready

## Claimed by the other session — do not duplicate

## 7.3.1.1 — Input calibration (Issue #13)
- Claimed on `arena/52e20a82-freeparkingny2012-github-io` after v0.1.6.
- Scope: dead-zone rescaling, exponential response curves, calibration sanitisation,
  save migration, gamepad/pedal application, and settings sliders.
- This session leaves #13 and #35 to that contributor.

## Blocked-on-browser queue (do not fake)

#1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.
No real browser is available in this sandbox; Node tests are not a browser pass.

### Other ready leaves

#9 interiors · #10 suspension travel remainder · #11/#32 interchanges ·
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation. Reconcile duplicate IDs against `TASKS.md` before
claiming. #28 fixed-step framerate-independence soak is complete and retained in
`tests/physics.test.mjs`; the merged combined suite is 57/57.
