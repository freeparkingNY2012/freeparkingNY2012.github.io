# Drive America — Current State (verified, no fabrications)

## Verified in this Node sandbox (no browser available here)
- Baseline restored with `npm ci`; `npm run build` ✅ (~809 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm run verify` ✅ tests + build + standalone + stale/artifact-match gate;
  an intentional stale-artifact probe failed loudly and restored the originals.
- `npm test` ✅ **57/57 pass** combined suites: 25 shipped-line core tests
  (determinism, physics, load transfer, saves/progress, and traffic routing:
  adjacent-node shortest paths, right-hand lane offsets, sampled on-road
  routes, seeded goals, multi-turn follower completion, signal phases +
  stop-on-red/proceed-on-green, signal lamp mapping/placement) + 32 retained
  pure-core tests from `tests/*.test.mjs`, including the #28 frame-chunk soak.
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.1.6 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears and longitudinal load transfer, **graph-
routed traffic with district density gating and signal stop/go
behaviour in urban districts **with synced visual signal heads**,
police pursuit/bust,
day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble)/touch input, procedural WebAudio, versioned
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
negotiation not modelled (signal compliance only) ·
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
  v0.1.5/v0.1.6 (lane changes/right-of-way remainder in 6.1.2.2 backlog).
  Next: NEXT_TASK.md.

## Current session branch
- `arena/344f3c61-freeparkingny2012-github-io` includes the latest `origin/main`
  through `dcab92a` and retains the independent #28 soak-test commit.
- The alternate pre-reconciliation draft is preserved locally in Git stash
  `alternate-foundation-before-v0.1.3-reconcile`; it is not part of the shipped artifact.
- Duplicate issues from that alternate backlog were closed with reconciliation comments.
  The other contributor's #13 and #35 claims remain untouched. #47 verification
  tooling is implemented and locally validated; #9 is the next independent
  ready feature after this commit. Browser/device validation remains owed.
