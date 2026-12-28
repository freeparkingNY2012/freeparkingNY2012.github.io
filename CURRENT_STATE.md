# Drive America — Current State (verified, no fabrications)

## Second upstream merge checkpoint (PR #344)
- Ordinary-merged `origin/main` `5f0761e` (primary key remapping v1) after PR
  #346 initially reported a conflict. The duplicate remapping implementations
  were consolidated: the branch's capture UI, stale-key clearing, independent
  handbrake sources, and broader validation are retained; upstream persistence
  tests and its `rebindPrimary(action, code, map)` call form remain compatible.
- Current merged gate: `npm test` **183/183**, `npm run verify` passed,
  including build, standalone/no-WASM/no-network checks, and artifact match at
  **849 KiB**. PR **#346** is open; no browser, device, manual-listening, or
  real-drive validation is claimed.

## Current #32 architecture checkpoint
- ADR-011 records the canonical-layout decision: the finite pure World's
  elliptical ring/arterial connectors will not be imported, replaced into, or
  overlaid on the shipped infinite grid without a separately scoped redesign.
  The existing at-grade highway ramps remain a separate feature. Issue #32 is
  still open: shipped ring/arterial rendering, connected curved routing, and a
  real-browser ring↔arterial drive are not claimed. The retained pure-World
  geometry, graph BFS connectivity, and shared `surfaceAt` tests remain valid.
  At the pre-merge documentation checkpoint, `npm test` passed **158/158** and
  `npm run verify` passed (build, standalone/no-WASM/no-network gate, and
  artifact match at **847 KiB**). No browser or manual ring↔arterial drive was run.

## First upstream merge checkpoint (PRs #342/#343)
- Ordinary-merged `origin/main` at `6ea2b85` (PRs #342/#343) into this branch;
  no force-push or history rewrite was used. Upstream per-corner loads and
  v0.2.11-rc.1 changes are retained alongside this branch's pure-world/data
  modules and ADR-011.
- Resolved the grade merge by supporting both `env.grade` (current caller API)
  and legacy `surface.grade`, with `env.grade` taking precedence when finite.
  Added a regression test for that compatibility path.
- Merged verification: `npm test` **173/173** and `npm run verify` passed
  (build, standalone/no-WASM/no-network gate, and artifact match at **848 KiB**).
  No browser or manual driving pass is claimed from these Node results.

## Branch note 2: v0.2.x reconciliation (this branch, arena/f03ee632)
Reconciled to main post-merge of PR #341 (v0.1.8..v0.2.10): main's env-object
stepVehicle signature + suspension travel/tyre-load-sensitivity kept; upstream
`env.grade` is retained alongside the legacy `surface.grade` fallback;
interior/exterior audio uses main's 7.4.2.1 v0.2.5; per-corner loads are kept.
See PR #342 and the current merge checkpoint above.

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
- Baseline restored with `npm ci`; `npm run build` ✅ (~822 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ **108/108 pass** after the ordinary PR #341 merge: shipped-line
  core tests (HUD presets, interchange ramps, thermal, damage), canonical
  cockpit helper tests, fixed-step soak, retained pure-core tests, plus
  provenance, signed-grade, expanded-roster, and camera-acoustic coverage.
- `npm run build` + `npm run check` ✅ standalone gate (~841 KiB single file).
- Historical primary-keyboard-remapping checkpoint: `npm run verify` ✅ **115/115
  tests**, build, standalone/no-WASM/no-network gate, and artifact match;
  regenerated standalone artifact is approximately **847 KiB**. The seven
  focused remapping tests cover defaults, malformed data, conflicts/caps,
  rebinding/labels, custom snapshots, input-source handbrake separation, and
  save round-trips. Browser capture/UI and driving validation remain owed.
- Pure-world #32 increment: **119/119 tests** pass, including 20 deterministic
  curved ring/arterial connector road/graph chains and dense shared-`surfaceAt`
  centerline probes. `npm run verify` also passes build, standalone gate, and
  artifact match (~**847 KiB**). This is pure-core coverage only; shipped
  three.js rendering and a real ring↔arterial drive remain owed.
- Issue #234 data-only interchange generation is implemented in
  `src/world/interchanges.js`: deterministic diamond/cloverleaf templates,
  bridge/tunnel elevation and grade samples, explicit grade-separated crossing
  records, road-graph elevation input, and validation. At the #234 checkpoint
  the complete suite was **124/124** tests; the focused #234 suite is **5/5**,
  plus an 800-template seeded sweep with zero failures. This is topology/
  elevation data only, not rendered structures or a driving-surface integration.
- Issue #244 deterministic chunk regeneration is implemented in
  `src/world/chunks.js`: seeded loader context, targeted `regenerate`,
  `regenerateAll`, and `clearCache`. The focused integration suite is **4/4**,
  including byte-identical snapshots after regeneration and cache clearing;
  its checkpoint complete suite was **128/128** tests.
- Issue #242 predictive streaming policy is implemented in
  `src/world/streaming.js`: radius neighborhoods, distant release, directional
  prefetching, duplicate-load prevention, and deterministic snapshots. The
  focused suite is **5/5**; its checkpoint complete suite was **133/133** tests.
  This is a policy layer only; scene management remains caller-owned.
- Issue #290 telemetry and validation is implemented in
  `src/vehicle/telemetry.js`: immutable runtime snapshots, bounded recording,
  physical invariant/stream checks, and fixed-step scenario recording. Focused
  real-physics tests are **8/8**, including known-bad regression detection;
  the current complete suite is **144/144** tests. No telemetry UI is included.
- Traffic recycling now uses the seeded RNG and zero-duration updates are a
  no-op; its three focused regression tests pass.
- Issue #250 data-only district/building placement is implemented in
  `src/world/districts.js`: deterministic settlement zoning, per-district RNG
  streams, density controls, rotated footprints, and road-corridor exclusion.
  Focused tests are **5/5**, including malformed geometry and blocked-road
  regressions; the current complete suite is **149/149** tests. No building
  rendering or browser validation is claimed.
- Issue #264 DOM-free terrain mesh/LOD data is implemented in
  `src/render/terrain_mesh.js`: heightfield positions, smooth normals, triangle
  indices, deterministic chunk meshes, and distance-based LOD selection. Focused
  tests are **4/4**, including reduced far-LOD triangle counts; the current
  complete suite is **153/153** tests. No materials, shaders, or browser render
  validation is claimed.
- Issue #252 weather/time state is implemented in `src/world/weather.js`:
  seeded clear/rain/fog/snow transitions, bounded intensity parameters, and a
  wrapping day/night clock with deterministic large-step/chunked equivalence.
  Focused tests are **5/5**, including a 2,000-step bounded sweep; the current
  complete suite is **158/158** tests. This is state only, not weather rendering
  or physics effects. Its issue-listed WRL-0046..0049 IDs currently map to
  police rows in the full traceability file and need ID reconciliation.
- Issue #45 WebHID research is documented in ADR-010 and
  `WEBHID_FFB_RESEARCH.md`: conditional exact-device prototype only, with
  security, protocol, fail-to-zero, and hardware-evidence gates. No WebHID
  adapter or device/browser compatibility claim is made; gamepad rumble remains
  explicitly distinct from torque FFB.
- Issue #38 is in review: the roster includes one Ford-backed 2026 Mustang GT
  record with source URL, source tables, conversions, and per-field confidence;
  all other archetypes remain explicitly estimated.
- Issue #43 is in review with manual audible/browser acceptance still owed.
- Issue #103 is in review: signed terrain grade feeds the shipped longitudinal
  physics model for player and police vehicles. Brake holding and rolling
  behavior are tested; visual/device acceptance is not claimed.
- Issue #40 is in review: three additional estimated body archetypes and their
  procedural mesh variants are implemented; browser visual inspection remains
  owed.
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.2.10 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 9 driveable vehicles (8 estimated archetypes + 1 Ford-backed
2026 GT record), pure-model physics with surfaces/ABS/TCS/manual+auto gears,
longitudinal load transfer, per-wheel suspension travel, thermal/damage proxies,
**driver cockpit with live instruments (hood camera, v0.1.8), six configurable
HUD presets (v0.1.9, keys 1-6), at-grade interchange ramps (PR #341), and
**graph-routed traffic with district density gating and signal stop/go
behaviour in urban districts **with synced visual signal heads**,
police pursuit/bust,
day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble, calibrated)/touch input, saved primary keyboard
remapping (reverse/shift fixed in v1), procedural WebAudio, versioned
localStorage save with lifetime progress, quality tiers + measured-FPS
auto mode + real-render benchmark.
Retained alongside the shipped game: the parallel branch's tested pure-core
library `src/js/{rng,math3d,vehicles,world,physics,traffic,save}.js`, including
the #32 pure curved ring/arterial connector increment (renderer integration
still separate), the
generated 1,669-row `REQUIREMENT_TRACEABILITY_FULL.md`, and CI workflow
(from PR #66 reconciliation on main). The shipped renderer/game remains the
three.js line in `src/*.js`; consolidating the two pure cores is future work.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Real-browser/device play pass (#1–#6, #14): visuals, console errors,
  gamepad, touch, chunk-crossing feel, low-end performance.
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).

## Known limitations
WebGL2 required · cockpit is one coherent shell (not per-model interiors) ·
lane changes / full priority
negotiation not modelled (signal compliance only) ·
no post chain beyond ACES · vehicle figures are labelled by provenance;
unsourced gameplay values remain estimated · spatial audio and full mechanical
failure simulation remain deferred · #32 curved connectors are pure-core only
until the shipped renderer integration and browser drive pass are completed ·
no universal WebHID torque-FFB adapter is shipped; exact-device research and
hardware evidence remain required (ADR-010) · #234 interchange structures are
  data-only; rendered bridge/tunnel geometry and driving integration remain owed.

## Branch / repo coordination
- Recent pushed commits include `7567957` (pure #32 connectors), `8d162ab`
  (#45 WebHID research), `ddef241` (PR-blocker handoff), `a9b9a14`
  (#234 data-only interchanges), and #244/#242 checkpoints; see `git log` for
  the current tip. A PR-creation attempt after `8d162ab` was rejected by GitHub
  with `GraphQL: was submitted too quickly (createPullRequest)`; no new PR was
  created. Retry only after the temporary limit clears and check for an existing
  PR first.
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

## Current session branch
- `arena/344f3c61-freeparkingny2012-github-io` ordinarily merges main through
  v0.2.10, including PR #341's HUD, suspension, thermal, damage, benchmark, and
  at-grade ramp systems. No force-push or history rewrite was used.
- This session retains the #11 pure interchange prototype and its measurement;
  upstream also contains the separately reviewed at-grade ramp integration.
  Further #32 connector work must be reconciled rather than duplicated.
- #32 adds 20 seeded cubic ring/arterial connectors to the retained pure World:
  road ribbons, graph chains, deterministic geometry, and shared surface
  queries are tested; the shipped renderer remains a separate integration.
- #234 adds deterministic data-only interchange templates and bridge/tunnel
  elevation profiles in `src/world/interchanges.js`; it does not render or
  integrate structures into the shipped driving surface.
- #43 adds smoothed hood/chase engine, wind, and rain mixing in the shipped
  audio path; manual listening and spatial audio remain separate/owed.
- Primary keyboard remapping is implemented in `src/input.js`, `src/save.js`,
  `src/main.js`, and the settings template: sanitized lists, conflict handling,
  capture/cancel/reset UI, and save migration. Reverse/shift remain fixed;
  per-device profiles and browser/device validation remain owed.
- Browser/device validation and live Pages playability remain owed.
