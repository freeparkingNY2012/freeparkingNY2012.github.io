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
  full gate passed **115/115** tests at that checkpoint; browser capture/driving
  and device validation remain owed.
- **#32 pure-world increment:** 20 deterministic curved ring/arterial connector
  roads and graph chains are implemented in the retained pure World. The full
  gate passed **119/119** tests, build, standalone gate, and artifact match
  (~**847 KiB**). Shipped three.js rendering and real ring↔arterial driving are
  still owed; this is not a browser validation claim.
- The ordinary `origin/main` merge (including PR #341) was committed as
  `0249ca0`; remapping was committed as `478252e` and pushed without force-push.

## Next independent research task

## 12.1.1.1 — WebHID torque force-feedback research (Issue #45)
- **Requirements:** INP / PHY · **Status:** GitHub issue #45 is `status:ready`;
  re-check labels before claiming. No hardware or browser evidence is available
  in this Node sandbox.
- **Objective:** Survey browser WebHID torque-force-feedback feasibility
  honestly, including permissions, device class, and safety, before any
  implementation claim.
- **Scope:** write a research note covering which devices/browsers and permission
  models are relevant, failure modes, and whether a safe prototype path exists.
  Distinguish standard Gamepad vibration (rumble) from torque FFB.
- **Non-goals:** no shipping FFB claim from rumble; no device-specific support
  assertion without hardware/browser evidence; no WebHID implementation merely
  to make the feature appear complete.
- **Acceptance:** record a go/no-go and required hardware evidence in
  `DECISIONS.md` and `COMPATIBILITY_MATRIX.md` (with a research note if useful).
- **Validation:** research deliverable reviewed in PR; no code claim without
  device evidence. Cite the sources used and preserve uncertainties.

## Deferred coordinated implementation — #32 rendered integration
The pure #32 increment is complete, but Issue #32's rendered/drivable acceptance
is not yet complete. Reconcile the retained pure World with the shipped infinite
grid before starting; do not recreate PR #341's at-grade highway ramps.
- **Objective:** integrate curved ring/arterial connectors into the actual
  shipped road renderer and driving/surface path, or document a explicit
  architecture decision if the two world models cannot be reconciled safely.
- **Acceptance:** connectors render and are drivable with `surfaceAt = road` on
  centerlines; graph remains fully connected; combined tests and standalone
  build pass. Manual ring↔arterial drive validation is owed and must not be
  claimed from the Node sandbox.
- **Non-goals:** grade-separated junction physics beyond surface/contour
  conformance; no renderer migration or physics-model rewrite without a separate
  approved task.
- **Validation:** `npm run verify` plus a real-browser drive/chunk pass when
  available. Preserve existing grid connectivity and physics behavior.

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
- **7.3.2.1:** primary keyboard remapping implemented and Node-verified; do not
  recreate it.
- **3.2.1.6 / Issue #32:** pure curved connector increment implemented and
  Node-verified; only its rendered integration remains.
- **6.1.2.2 / Issue #35:** traffic signal behavior and visual heads shipped.
- **#38/#40/#103/#43:** provenance, estimated roster expansion, grade dynamics,
  and camera audio are implemented and in review as listed above.

## Claimed by another session — do not duplicate
#10 suspension travel/damping and the upstream PR #341 systems are claimed or
merged work. Browser/device validation #1–#7 and #14 remains blocked on a real
browser; Node tests are not a browser pass.

### Other ready leaves
#12 post-processing probe (browser measurement owed) · #25 WebGPU probe
(browser/device evidence owed) · per-device profiles. Reconcile duplicate issue
IDs against this file and GitHub labels before claiming.

## GitHub handoff
- Merge commit `0249ca0` and remapping commit `478252e` are pushed. The pure #32
  increment is verified but not yet committed. No PR for this branch has been
  created yet; earlier creation attempts received GitHub's temporary secondary
  content-creation rate limit. Retry after the next commit is verified and pushed.
- Do not interpret the passing Node gate as browser, audible, visual, device,
  or rendered-FPS validation.
