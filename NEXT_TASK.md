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
- Latest verified code checkpoint: `fa27a2f`; `npm run verify` passed 70/70 plus
  build, standalone gate, and artifact match.

## Coordinated task — do not duplicate PR #341
PR #341 is still owned by its contributor and is actively changing. Its #10/#11
comments claim rendered suspension/interchange work that conflicts with this
branch's pure-#11 prototype and the other #10 claim. Leave it untouched and
coordinate before merging or starting the connector integration below.

## 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL · **Status:** ready, but coordinated/blocked pending
  PR #341 reconciliation; re-check labels before claiming.
- **Objective:** Replace nearest-node highway connectors with seeded curved
  connectors between ring and arterial roads.
- **Exact scope:** curved connector polylines, graph edges, and road ribbons;
  keep the existing graph connectivity test green.
- **Non-goals:** grade-separated junction physics beyond surface/contour
  conformance; no renderer migration or physics-model rewrite.
- **Dependencies:** the #11 pure geometry prototype is available for reference;
  the shipped renderer/surface/collision path still needs real integration.
- **Expected files:** world/graph and renderer modules, focused connectivity and
  surface tests, and updated traceability/validation documentation.
- **Acceptance:** connectors render and are drivable with `surfaceAt = road` on
  centerlines; graph remains fully connected; combined tests and standalone
  build pass. Manual ring↔arterial drive validation is owed and must not be
  claimed from the Node sandbox.
- **Validation:** `npm run verify` plus a real-browser drive/chunk pass when
  available. Preserve existing grid connectivity and physics behavior.
- **Risk/rollback:** keep changes additive and revert the focused connector
  change if navigation or surface consistency regresses.

## Already integrated / do not duplicate

- **3.2.2.1 / Issue #9:** cockpit mapping, hood-camera instruments, steering
  wheel, warning lamps, and exterior/world visual fixes merged through PRs
  #336 and #339 (v0.1.8).
- **2.3.1.2 / Issue #28:** fixed-step frame-chunk soak test integrated.
- **11.1.1.2 / Issue #47:** `npm run verify` integrated.
- **2.2.2.1 / Issue #11:** pure interchange prototype and geometry benchmark
  complete; rendered integration remains #32.
- **7.3.1.1 / Issue #13:** input calibration shipped in v0.1.7.
- **6.1.2.2 / Issue #35:** traffic signal behavior and visual heads shipped.

## Claimed by another session — do not duplicate

#10 suspension travel/damping remainder is claimed by the other contributor.
Browser/device validation #1–#7 and #14 remains blocked on a real browser;
Node tests are not a browser pass.

### Other ready leaves

#12 post-processing probe (browser measurement owed) · #25 WebGPU probe
(browser/device evidence owed) · #45 WebHID FFB research · key remapping and per-device profiles. Reconcile
duplicate issue IDs against this file and GitHub labels before claiming.

## GitHub handoff blocker
- The branch is pushed through `0091c06`, with a clean working tree. PR creation
  attempts received GitHub's temporary secondary content-creation rate limit;
  no PR for this branch has been created yet. Retry once after the block clears.
- Do not interpret the passing Node gate as browser, audible, visual, device,
  or rendered-FPS validation.
