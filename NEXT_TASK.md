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
- The ordinary `origin/main` merge (including PR #341) is being reconciled.
  Current merged source passes **108/108** tests and the standalone gate at
  approximately **841 KiB**; run the full artifact-match gate after the merge
  commit before recording a final verified checkpoint.

## Next independent implementation task

## 7.3 key remapping (primary bindings v1) (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
- **Objective:** remappable primary keyboard bindings in src/input.js:
  DEFAULT_KEYMAP {throttle,brake,steerLeft,steerRight,handbrake} (lists,
  defaults = current KeyW/Arrows/etc.), sanitizeKeymap (valid codes only,
  dedupe, cap 3/action, first-action-wins conflicts, defaults fallback),
  rebindPrimary, keyLabel. InputState.keymap + setKeymap; snapshot/attach/
  pollGamepad consume it; defaults reproduce current behaviour exactly.
  save.js settings.keymap (+migration). Settings UI: per-action row +
  Rebind capture (next keydown, Esc cancels) + Reset.
- **Out of scope (document):** reverse/shift keys stay fixed in v1;
  per-device profiles deferred (backlog remains for that half).
- **Acceptance:** unit tests (sanitize garbage/conflicts/caps, rebind,
  labels, InputState snapshot with custom + default keymap, save
  migration round-trip); existing input tests still pass.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.

## Coordinated upstream work — do not duplicate
PR #341 is merged into `origin/main` (upstream `120c002`). Its HUD presets,
suspension travel/load sensitivity, thermal/cooling proxies, dirt/damage,
benchmark profiles, audio mix, and at-grade interchange ramps are now upstream
work. This branch also retains the pure #11 prototype in `src/interchange.js`;
further #32 connector work must be reconciled with the upstream ramps rather
than duplicated.

## 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL · **Status:** ready, but coordinated with the merged
  upstream ramp implementation; re-check labels before claiming.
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
- **3.2.2.1 / Issue #9:** canonical cockpit mapping and hood-camera instruments
  merged through PRs #336/#339; PR #341's duplicate instruments implementation
  was removed during upstream reconciliation.
- **2.3.1.2 / Issue #28** and **11.1.1.2 / Issue #47:** fixed-step soak and
  one-command verification gate integrated.
- **2.2.2.1 / Issue #11:** pure interchange prototype and geometry benchmark
  retained; upstream PR #341 separately integrated at-grade ramps.
- **7.3.1.1 / Issue #13:** input calibration shipped in v0.1.7.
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
- No PR for this branch has been created yet; earlier creation attempts received
  GitHub's temporary secondary content-creation rate limit. Retry after the
  ordinary merge is committed and verified.
- Do not interpret the passing Node gate as browser, audible, visual, device,
  or rendered-FPS validation.
