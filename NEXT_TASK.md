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
  focused implementation checkpoint passed **115/115** tests; browser
  capture/driving and device validation remain owed.
- **#32 pure-world increment:** 20 deterministic curved ring/arterial connector
  roads and graph chains are implemented in the retained pure World. The full
  gate passed **119/119** tests, build, standalone gate, and artifact match
  (~**847 KiB**). Shipped three.js rendering and real ring↔arterial driving are
  still owed; this is not a browser validation claim.
- **#234 / 2.2.3.1:** deterministic data-only interchange templates, bridge/tunnel
  elevation profiles, crossing validation, and road-graph elevation input are
  implemented in `src/world/interchanges.js`. Focused tests are **5/5**, its
  checkpoint full suite was **124/124**, and an 800-template seeded sweep has
  zero failures. No
  rendering or shipped driving-surface integration is claimed.
- **#244 / 2.3.3.1:** seeded chunk regeneration, targeted `regenerate`,
  `regenerateAll`, and `clearCache` are implemented in `src/world/chunks.js`.
  Focused integration tests are **4/4**, including byte-identical snapshots
  after regeneration and cache clearing; current full suite **128/128**.
- **#242 / 2.3.2.1:** DOM-free radius loading, distant release, directional
  predictive policy, duplicate-load prevention, and deterministic snapshots
  are implemented in `src/world/streaming.js`. Focused tests **5/5**, current
  full suite **133/133**; scene management remains caller-owned.
- **#290 / 4.2.2.1:** DOM-free telemetry snapshots, bounded recording,
  invariant/stream validators, and fixed-step scenario recording are implemented
  in `src/vehicle/telemetry.js`. Focused real-physics tests **8/8**, including
  known-bad regression detection; current full suite **144/144**. No UI.
- **Traffic determinism:** seeded recycling and zero-timestep no-op are fixed;
  3 focused regression tests pass.
- **#250 / 2.4.3.1:** deterministic district zoning and building footprint
  placement are implemented in `src/world/districts.js`, with road-corridor
  exclusion and density controls. Focused tests **5/5**, current full suite
  **149/149**. This is data only; no building rendering is claimed.
- **#264 / 3.3.1.1:** DOM-free terrain mesh positions, normals, indices, and
  distance LOD are implemented in `src/render/terrain_mesh.js`. Focused tests
  **4/4**, current full suite **153/153**; no materials/shaders or browser render
  validation is claimed.
- **#252 / 2.4.4.1:** seeded weather transitions, bounded intensity, and
  day/night clock are implemented in `src/world/weather.js`. Focused tests
  **5/5**, current full suite **158/158**. State only; its WRL ID mapping needs
  reconciliation with the existing police rows.
- **#45 WebHID research:** ADR-010 and `WEBHID_FFB_RESEARCH.md` record a
  conditional exact-device path and evidence requirements. Documentation only;
  no WebHID implementation, wheel compatibility, or hardware/browser test is
  claimed. Review pending.

## Next engineering task — #32 shipped connector integration

## 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL-003 · **Status:** pure curved connector geometry and
  shared surface tests exist; the shipped renderer/driving acceptance remains
  open. Reconcile with upstream at-grade ramps before editing.
- **Objective:** integrate the retained pure World's curved ring/arterial
  connectors with the actual shipped road renderer and driving/surface path, or
  record a safe architecture decision if the finite and infinite grids cannot
  be reconciled.
- **Acceptance:** connectors render and are drivable in the shipped game, with
  `surfaceAt = road` along centerlines and connected graph/routing behavior.
- **Validation:** `npm run verify` plus a real-browser ring↔arterial drive pass
  when available. Node tests alone are not a rendered-drive pass.

## Completed data-only tasks — do not duplicate
- **#232 intersection generation:** GitHub labels the issue `status:done`.
  No local implementation or PR was found in this checkout; reconcile any
  upstream implementation before starting it again.
- **#244 deterministic regeneration**, **#242 predictive streaming policy**, and
  **#250 district/building placement**: implemented and tested as described
  above; do not recreate those helpers.

## Deferred coordinated implementation — #32 rendered integration

### 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL-003 · **Status:** re-check GitHub labels before claiming;
  the pure geometry portion has been implemented on this branch, but the issue's
  rendered/drivable acceptance remains open. Reconcile with Issue #234's ready
  overlapping interchange scope and upstream PR #341 before editing.
- **Objective:** integrate the pure World's curved ring/arterial connector roads
  with the actual shipped road renderer and driving/surface path, or record an
  explicit architecture decision if the finite pure World and infinite shipped
  grid cannot be reconciled safely.
- **Scope:** preserve deterministic seeded curved road ribbons, corresponding
  graph edges/nodes, and `surfaceAt = road` along centerlines. Keep existing full
  graph BFS connectivity green. Distinguish the retained pure World,
  `src/interchange.js` prototype, and shipped infinite-grid ramps.
- **Non-goals:** grade-separated junction physics beyond surface/contour
  conformance; duplicating PR #341's merged at-grade highway ramps; renderer or
  physics-model rewrite without a separately approved task.
- **Acceptance:** connectors render and are drivable in the shipped game, with
  road surfaces on their centerlines and connected graph/routing behavior;
  combined tests and standalone build pass.
- **Validation:** `npm run verify` plus a real-browser chunk/visual/ring↔arterial
  drive pass when available. Manual driving validation must not be claimed from
  Node tests. Current pure-core surface tests are not a rendered-drive pass.

## Completed research — do not duplicate #45
The WebHID research deliverable is complete in `DECISIONS.md` (ADR-010),
`COMPATIBILITY_MATRIX.md`, `REQUIREMENT_TRACEABILITY.md`, and
`WEBHID_FFB_RESEARCH.md`. It concludes:
- standard Gamepad effects are rumble, not steering torque;
- WebHID requires secure context, explicit permission, and device-specific
  protocols; a generic adapter is not currently justified;
- a future prototype requires exact hardware/browser evidence, descriptor and
  protocol review, bounded serialized writes, fail-to-zero lifecycle, and
  OS-driver conflict handling.

Any future torque-FFB implementation is a new device-specific task gated by that
evidence. Do not reopen #45 merely to restate the research or to equate rumble
with FFB.

## Deferred coordinated implementation — upstream overlap
PR #341 is merged into `origin/main` (upstream `120c002`). Its HUD presets,
suspension travel/load sensitivity, thermal/cooling proxies, dirt/damage,
benchmark profiles, audio mix, and at-grade interchange ramps are now upstream
work. The pure #11 prototype remains in `src/interchange.js`. Further #32 work
must be reconciled with the upstream ramps rather than duplicated.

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
- **3.2.1.6 / Issue #32:** only the pure curved connector increment is complete;
  rendered integration remains deferred below, not the next task.
- **2.2.3.1 / Issue #234:** data-only interchange/elevation generation is
  complete and tested; do not recreate the module or confuse it with rendering.
- **2.3.3.1 / Issue #244:** deterministic chunk regeneration and cache-clear
  integration tests are complete; do not duplicate the helper.
- **2.3.2.1 / Issue #242:** radius/release/predictive streaming policy and its
  focused tests are complete; do not duplicate the policy layer.
- **4.2.2.1 / Issue #290:** telemetry recording, invariants, and regression
  scenarios are complete; do not duplicate the module or tests.
- **2.4.3.1 / Issue #250:** district/building placement data is complete; do not
  duplicate the module or confuse it with rendering.
- **3.3.1.1 / Issue #264:** DOM-free terrain mesh/LOD data is complete; do not
  duplicate the module or claim a rendered pass from its tests.
- **2.4.4.1 / Issue #252:** weather/time state is complete as a pure state
  module; do not confuse it with weather rendering or physics effects.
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
- Ordinary upstream merge `0249ca0` (PR #341), keyboard remapping `478252e`,
  and pure connector `7567957` commits are on this branch; no force-push was
  used. The WebHID research documents are a docs-only follow-up. The latest
  gate passes **158/158** tests, build, standalone gate, and artifact match.
- No open PR for this branch was present when checked. A PR-creation attempt
  after `8d162ab` failed with `GraphQL: was submitted too quickly
  (createPullRequest)`; no new PR was created. Earlier attempts also received
  GitHub's temporary secondary content-creation rate limit. Do not blindly
  retry; check `gh pr list --head` before any later attempt to avoid a duplicate.
- Do not interpret the passing Node gate as browser, audible, visual, device,
  rendered-FPS, or torque-FFB validation.
