# Drive America — Current State (verified, no fabrications)

## Session note: task 5.1.3.1 (issue #293) — intersections and right-of-way
- Added `src/traffic/intersections.js` (DOM-free ESM): control classes stop/yield/signal/through/uncontrolled, right-hand rule, arrival-order priority, ETA gap checks for merges, same-tick occupancy so two conflicting vehicles are never granted together, and a deadlock waiver that cannot override occupancy.
- Added `tests/unit/traffic/intersections.test.js` (14 tests, including a 24-vehicle 4-way reference simulation asserting no conflicting vehicles share the box). Mutation check: disabling the occupancy rule fails 6 tests.
- Wired into `npm test`. `npm test`: 137/137 pass. `npm run verify`: PASS.
- WRL-0039 marked Implemented in REQUIREMENT_TRACEABILITY_FULL.md. WRL-0040 (traffic lights and signs) stays Proposed: the module accepts a signal state; signal timing and light rendering are not part of this task.
- Not yet integrated into the live traffic loop (`src/world/traffic.js` is touched by open PR #345). Integration is a follow-up after #345 merges.
- An earlier parallel bootstrap on this branch (requirement extractor, build skeleton, PRNG) duplicated main and was retired by a merge of origin/main; the branch tree now equals main plus this task.


## Branch note 2: v0.2.x reconciliation (this branch, arena/f03ee632)
Reconciled to main post-merge of PR #341 (v0.1.8..v0.2.10): main's env-object
stepVehicle signature + suspension travel/tyre-load-sensitivity kept; this
branch's grade moved to env.grade; interior/exterior audio retired in favour
of main's 7.4.2.1 v0.2.5; per-corner loads kept non-conflicting. See PR #342.

## Branch note: reconciliation to main v0.1.8 (this branch, arena/f03ee632)
This branch was bootstrapped from base 5a19739 as a parallel rebuild, then
reconciled to main (merge 6702e29). An independent cockpit implementation
built here for 3.2.2.1 was superseded by main's shipped v0.1.8 cockpit
(PR #339, commit 88fdf57) and retired from the tree (commits remain in
branch history); the tree now carries main's implementation, docs and tests
unchanged. Earlier duplicate issues #302–#334 were closed as superseded by
the canonical issue tree; duplicate parallel-session PR #341 remains open
(flagged to the user — left untouched).

## Verified in this Node sandbox (no browser available here)
- Baseline restored with `npm ci`; `npm run build` ✅ (~805 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ **99/99 pass** combined suites: shipped-line core tests (incl. HUD presets, interchange ramps, thermal, damage) + canonical cockpit helper tests (src/cockpit.js, PR #336) + fixed-step chunking soak (PR #338). NOTE v0.2.9 reconciliation: this branch's duplicate cockpit implementation (src/instruments.js) was dropped in favour of main's merged cockpit (PR #339); see RELEASE_NOTES.
  (determinism, physics, load transfer, saves/progress, and traffic routing:
  adjacent-node shortest paths, right-hand lane offsets, sampled on-road
  routes, seeded goals, multi-turn follower completion, signal phases +
  stop-on-red/proceed-on-green, signal lamp mapping/placement) + 31 retained
  pure-core tests from `tests/*.test.mjs`.
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.2.10 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears and longitudinal load transfer, **driver cockpit with live instruments (hood camera, v0.1.8), six configurable HUD presets (v0.1.9, keys 1-6), **graph-routed traffic with district density gating and signal stop/go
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
WebGL2 required · cockpit is one coherent shell (not per-model interiors) ·
lane changes / unsignalized priority modelled v1 (competitor yield + in-box blocking, agent-side) — player HUD indication not yet surfaced; signal compliance elsewhere ·
no post chain beyond ACES · vehicle figures are labelled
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
  #13 calibration by v0.1.7; #9 cockpit visuals by v0.1.8 (helper via #336).
  Next: NEXT_TASK.md.
