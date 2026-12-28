# Drive America — Next Task (exact, claimable cold)

## Current review queue
- **#38 / 7.1.2.1:** Ford-backed Mustang record with per-field provenance;
  implementation and Node verification complete, review pending.
- **#40 / 7.2.1.2:** three estimated roster body variants with physics smoke
  tests; browser visual inspection remains owed.
- **#103 / 4.2.6.2:** signed grade gravity and brake-holding tests complete;
  browser/device acceptance remains owed.
- **#43 / 10.1.1.3:** smoothed camera audio implemented; manual listening,
  click/pop, and console-error acceptance remains owed.
- **7.3.2.1 — primary keyboard remapping:** implemented with sanitized key
  lists, conflict handling, capture/cancel/reset UI, and save migration. The
  latest full `npm run verify` passes **115/115** tests, build, standalone
  gate, and artifact match (~**847 KiB**). Browser capture/driving and device
  validation remain owed; reverse/shift are fixed and per-device profiles are
  deferred.
- The ordinary `origin/main` merge (including PR #341) was committed as
  `0249ca0` and pushed without force-pushing. Its pre-remap verification was
  **108/108** tests at approximately **841 KiB**.

## Next independent implementation task

## 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL · **Status:** GitHub issue #32 is `status:ready`.
  Re-check labels before claiming; #11 and #10 are separately `status:claimed`
  and must not be duplicated.
- **Objective:** Replace nearest-node highway connectors with seeded curved
  connectors between ring and arterial roads.
- **Exact scope:** curved connector polylines, graph edges, and road ribbons;
  keep the existing graph connectivity test green.
- **Non-goals:** grade-separated junction physics beyond surface/contour
  conformance; no renderer migration or physics-model rewrite; do not recreate
  PR #341's already-merged at-grade highway-to-highway ramps.
- **Dependencies:** the #11 pure geometry prototype is available for reference;
  upstream PR #341's at-grade ramps are separate. The shipped renderer/surface/
  collision path still needs real integration for ring↔arterial connectors.
- **Expected files:** world/graph and renderer modules, focused connectivity and
  surface tests, and updated traceability/validation documentation. Audit the
  current road graph first because the upstream ramp module is not a complete
  ring/arterial implementation.
- **Acceptance:** connectors render and are drivable with `surfaceAt = road` on
  centerlines; graph remains fully connected; combined tests and standalone
  build pass. Manual ring↔arterial drive validation is owed and must not be
  claimed from the Node sandbox.
- **Validation:** `npm run verify` plus a real-browser drive/chunk pass when
  available. Preserve existing grid connectivity and physics behavior.
- **Risk/rollback:** keep changes additive and revert the focused connector
  change if navigation or surface consistency regresses.

## Coordinated upstream work — do not duplicate
PR #341 is merged into `origin/main` (upstream `120c002`). Its HUD presets,
suspension travel/load sensitivity, thermal/cooling proxies, dirt/damage,
benchmark profiles, audio mix, and at-grade interchange ramps are now upstream
work. This branch also retains the pure #11 prototype in `src/interchange.js`;
further #32 connector work must be reconciled with the upstream ramps rather
than duplicated.

## Already integrated / do not duplicate
- **3.2.2.1 / Issue #9:** canonical cockpit mapping and hood-camera instruments
  merged through PRs #336/#339; PR #341's duplicate instruments implementation
  was removed during upstream reconciliation.
- **2.3.1.2 / Issue #28** and **11.1.1.2 / Issue #47:** fixed-step soak and
  one-command verification gate integrated.
- **2.2.2.1 / Issue #11:** pure interchange prototype and geometry benchmark
  retained; upstream PR #341 separately integrated at-grade ramps.
- **7.3.1.1 / Issue #13:** input calibration shipped in v0.1.7.
- **7.3.2.1:** primary keyboard remapping implemented and Node-verified as
  listed above; do not recreate it.
- **6.1.2.2 / Issue #35:** traffic signal behavior and visual heads shipped.
- **#38/#40/#103/#43:** provenance, estimated roster expansion, grade dynamics,
  and camera audio are implemented and in review as listed above.

## Claimed by another session — do not duplicate
#10 suspension travel/damping and the upstream PR #341 systems are claimed or
merged work. Browser/device validation #1–#7 and #14 remains blocked on a real
browser; Node tests are not a browser pass.

### Other ready leaves
#12 post-processing probe (browser measurement owed) · #25 WebGPU probe
(browser/device evidence owed) · #45 WebHID FFB research · per-device profiles.
Reconcile duplicate issue IDs against this file and GitHub labels before claiming.

## GitHub handoff
- The ordinary merge commit `0249ca0` is pushed. No PR for this branch has been
  created yet; earlier creation attempts received GitHub's temporary secondary
  content-creation rate limit. Retry after the remapping commit is verified and
  pushed.
- Do not interpret the passing Node gate as browser, audible, visual, device,
  or rendered-FPS validation.
