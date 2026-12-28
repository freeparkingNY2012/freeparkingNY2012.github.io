# Drive America — Current State (verified, no fabrications)

## Verified in this Node sandbox (no browser available here)
- Baseline restored with `npm ci`; `npm run build` ✅ (~811 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm run verify` ✅ tests + build + standalone + stale/artifact-match gate;
  an intentional stale-artifact probe failed loudly and restored the originals.
- `npm test` ✅ **63/63 pass** combined suites: 28 shipped-line core tests
  (determinism, physics, load transfer, saves/progress, traffic routing, and
  signals), 32 retained pure-core tests from `tests/*.test.mjs` (including the
  #28 frame-chunk soak), and 3 interchange prototype tests.
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.1.7 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears and longitudinal load transfer, **graph-
routed traffic with district density gating and signal stop/go
behaviour in urban districts **with synced visual signal heads**,
police pursuit/bust,
day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble, calibrated)/touch input, procedural WebAudio,
versioned
localStorage save with lifetime progress, quality tiers + measured-FPS
auto mode + real-render benchmark.
Retained alongside the shipped game: the parallel branch's tested pure-core
library `src/js/{rng,math3d,vehicles,world,physics,traffic,save}.js`, the
generated 1,669-row `REQUIREMENT_TRACEABILITY_FULL.md`, and CI workflow
(from PR #66 reconciliation on main). The shipped renderer/game remains the
three.js line in `src/*.js`; consolidating the two pure cores is future work.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Real-browser/device play pass (#1–#6, #14): visuals, console errors,
  gamepad, touch, chunk-crossing feel, low-end performance.
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).

## Known limitations
WebGL2 required · no interiors · lane changes / full priority
negotiation not modelled (signal compliance only) · interchanges remain a
pure prototype with rendered chunk/browser validation owed ·
no post chain beyond ACES · suspension
travel/damping model pending (#10 remainder) · vehicle figures are labelled
gameplay archetypes, not verified factory data.

## Branch / repo coordination
- Main merged PR #66 (parallel bootstrap reconciliation, v0.1.3) at
  `60db74a` while this routing increment was in flight; this branch merges
  that reconciliation and ships routing as v0.1.4. Work branch:
  `arena/52e20a82-freeparkingny2012-github-io`. Pages deliverable: root
  `index.html`. Source: `src/`, build: `tools/`.
- Duplicate backlog issues #19–#95 from the parallel session must be
  reconciled against TASKS.md before claiming work from them (several map
  to the same leaves as #1–#16). Canonical: #1–#14 validation/features;
  #16 closed by v0.1.1; #33 completed by v0.1.4; #35 signal leaves by
  v0.1.5/v0.1.6 (lane changes/right-of-way remainder in 6.1.2.2 backlog);
  #13 calibration by v0.1.7.
  Next: NEXT_TASK.md.

## Current session branch
- `arena/344f3c61-freeparkingny2012-github-io` retains the independent #28 soak
  test, #47 verification gate, and #11 pure interchange prototype while merging
  `origin/main` through `1e678f0` (v0.1.7 input calibration).
- The concurrent session's detailed #9 cockpit plan is preserved in
  `NEXT_TASK.md`; this session does not claim or duplicate that work.
- The alternate pre-reconciliation draft remains in Git stash
  `alternate-foundation-before-v0.1.3-reconcile`; it is not shipped source.
- #11 records a geometry-generation measurement and defers renderer/drivable
  integration to #32; it is not a shipped interchange or browser performance pass.
- Browser/device validation and live Pages playability remain owed.
