# Drive America — Current State (verified, no fabrications)

## Verified in this Node sandbox (no browser available here)
- `npm ci` restored the locked development dependencies; `npm run build` passes
  (~806 KiB single file).
- `npm run check` passes the standalone gate (no WASM, no external runtime refs).
- `npm test` passes **55/55** combined tests, including traffic routing/signals and
  the #28 fixed-step frame-chunk soak test.
- GitHub Pages API reported `status: built` for main `/` before this merge. That is
  deployment configuration evidence only, not in-browser playability validation.

## Shipped through v0.1.5 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads, 7 district
types), driveable archetype vehicles, pure-model physics with surfaces/ABS/TCS,
manual+auto gears and longitudinal load transfer, graph-routed traffic with district
density gating and signal stop/go behaviour in urban districts, police pursuit/bust,
day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble)/touch input, procedural WebAudio, versioned localStorage
save with lifetime progress, quality tiers + measured-FPS auto mode + real-render
benchmark.

Retained alongside the shipped game: the tested pure-core library
`src/js/{rng,math3d,vehicles,world,physics,traffic,save}.js`, the generated
1,669-row `REQUIREMENT_TRACEABILITY_FULL.md`, and CI workflow from PR #66. The
shipped renderer/game remains the three.js line in `src/*.js`; consolidating the two
pure cores is future work.

## Session branch and reconciliation
- Current session branch: `arena/344f3c61-freeparkingny2012-github-io`.
- This branch includes the latest `origin/main` traffic work through `dd1fb6a` and
  the independent #28 soak-test commit. No alternate branch was created or pushed.
- The alternate pre-reconciliation draft is preserved locally in Git stash
  `alternate-foundation-before-v0.1.3-reconcile`; it is not part of the shipped artifact.
- The duplicate issues created from that alternate backlog were closed with a
  reconciliation comment. Canonical issues and the other contributor's claims were
  left intact. Issue #35 is claimed by the other session and is not taken by this one.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Real-browser/device play pass (#1–#6, #14): visuals, console errors, gamepad,
  touch, chunk-crossing feel, low-end performance.
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).

## Known limitations
WebGL2 required · no interiors · no *visual* traffic-light heads yet
(6.1.2.2.3; phase+stop behaviour shipped) · lane changes not modelled · no post
chain beyond ACES · suspension travel/damping model pending (#10 remainder) ·
vehicle figures are labelled gameplay archetypes, not verified factory data.

## Live task records
Canonical validation/feature issues #1–#14 remain as recorded in `NEXT_TASK.md`.
#28 is complete in this session; #47 is the next independent ready task. #35 remains
claimed by the other contributor. See `TASKS.md` for the hierarchical tree.
