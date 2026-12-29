# Drive America — Release Notes


## Unreleased (branch arena/a89f3142) — Post-processing chain prototype (5.5.2.1, VIS-008)

- `src/postfx.js` (new): post-processing chain prototype. A pure
  per-quality-tier `postfxPlan` (high/medium: bloom + SMAA on; low: off)
  feeds `createPostFX`, which builds an `EffectComposer` with
  `RenderPass` + `UnrealBloomPass` + `SMAAPass`.
- `src/main.js`: a single `renderFrame()` path uses the composer when the
  tier enables it and falls back to a direct `renderer.render` otherwise;
  the chain is rebuilt on quality changes and on resize. A profiling hook
  (`window.__driveAmerica.setPostFX`) forces the chain on/off at a fixed
  quality for measurement.
- Measurement (`tools/measure-postfx.mjs`): the chain renders correctly in
  headless software WebGL (Chromium/swiftshader) and the 60 s drive soak
  is clean with it active. The software-renderer frame-time ON/OFF
  comparison is noise-dominated (~350–400 ms/frame, ~2.5–3 fps, with a
  spurious negative delta) and **does not isolate the chain cost** — a
  real-GPU measurement is owed and not available in this environment. No
  perf number is claimed.
- Verification: `npm test` 174/174 (6 new `postfx` plan tests), build +
  standalone gate pass, 60 s drive soak PASSED (zero page errors).

## Unreleased (branch arena/a89f3142) — Bridges and tunnels (2.2.2.2, WRL-003)

- `src/bridges.js` (new): deterministic, DOM-free placement rules for
  bridges and tunnels. Each 180 m road segment (axis, line, k) samples
  road-centreline terrain across the segment; a valley that dips ≥2.5 m
  below the road-end elevation qualifies for a flat bridge deck (clearance
  1.1 m above the higher end), a ridge that rises ≥2.5 m qualifies for a
  tunnel tube. A `hash2` gate keeps structures sparse and deterministic.
  `bridgeDeckHeight` returns the ramped deck surface height (approach ramps
  blend into the natural road elevation, so no cliff at the abutments).
- `src/main.js`: `groundHeight` returns the deck elevation on the road
  corridor where a bridge carries the road, so the ground mesh, road
  strips, and physics height field all follow the deck and agree by
  construction. `buildChunk` builds instanced bridge piers under decks and
  tunnel portal slabs at entrances; each structure is owned by the chunk
  containing its segment midpoint so nothing duplicates across seams.
- Verification: `npm test` 160/160, build + standalone gate pass, 60 s
  drive soak with zero page errors, `npm run verify` PASSED.

## Unreleased (branch arena/a89f3142) — Intersection resolver wiring (5.1.3.1)

- `resolveJunctionRightOfWay` in `src/traffic.js` derives each agent's
  approachId and turn from its route nodes and arbitrates right-of-way at
  unsignalized junctions through the control resolver in
  `src/traffic/intersections.js` (arrival order, right-hand rule,
  anti-deadlock waiver after 12 s). Reconciled with the v1
  `junctionYieldAgent`: v1 still detects conflict presence (and preserves
  flow-through at uncontested junctions); the resolver decides priority
  when contested. `agent.waitedSec` accumulates at held stop lines for
  the waiver.
- New test: resolver arbitration through `advanceRouteFollower` —
  conflicting approaches never occupy the junction box simultaneously and
  both eventually cross.
- Verification: `npm test` 160/160, build + standalone gate pass, 60 s
  drive soak with zero page errors.

## Unreleased (branch arena/a89f3142) — Pursuit policy adoption (5.2.2.1, #296)

- The inline speeding/bust block in `src/main.js` is replaced by the
  DOM-free pursuit state machine from `src/traffic/pursuit.js`:
  sustained speeding (2.2 s) alerts and engages the interceptor,
  close + nearly-stationary for 1.6 s busts, police >250 m behind for
  8 s escapes, and 6 s cooldown resets. `handlePursuitTransitions`
  maps stage changes onto HUD/toasts; `stepPolice` is now pure
  movement + rendering. Browser probe: sustained city speeding engages
  the pursuit HUD with zero page errors.
- Verification: `npm test` 159/159, build + standalone gate pass.

## Unreleased (branch arena/a89f3142) — Police patrol wiring (5.2.1.1, #295)

- `src/traffic/police.js` policy wired into the game: a pool of 2 ambient
  patrol cruisers spawns on the road graph (density-weighted acceptance,
  LOD far-cutoff), routes and drives like ordinary traffic via
  `stepPatrol`, obeys signals/yield/LOD (the follower skips lane-change
  and yield work at reduced fidelity), and collides gently with the
  player. Spawned in free drive and the menu backdrop; patrol ids live in
  a distinct id space so they share the per-frame LOD decision map.
  `stepPatrol` forwards `lodDetail` to the route follower.
- Drive soak (60 s with patrols active): zero page/console errors, finite
  player and HUD.
- Verification: `npm test` 159/159, build + standalone gate pass.

## Unreleased (branch arena/a89f3142) — Traffic LOD call-site wiring (5.1.4.1, #294)

- `lodPlan` wired into the traffic step in `src/main.js`: one plan per
  frame, keyed by agent id. Culled agents (beyond the tier's far
  cutoff / over the population budget) skip simulation and hide;
  reduced-fidelity agents update on their deterministic slot and skip
  lane-change and junction-yield work; spawn acceptance rejects
  candidates beyond the tier's far cutoff.
- `src/traffic.js`: `advanceRouteFollower` accepts `lodDetail` — when
  set, the overtake and unsignalized-yield blocks are skipped (signal
  compliance stays enforced).
- `src/physics.js`: `suspensionTargets` now consumes the per-corner
  `wheelLoads` (task 4.2.6.1) so lateral load transfer under steering
  produces real body roll; body roll/pitch are owned by the per-corner
  model (the per-axle travel block no longer overwrites `suspRoll`).
- Real-browser measurement (`tools/measure-frames.mjs`, headless
  Chromium + software WebGL, 960×540, max traffic density, 10 s per
  tier): LOD high 501.7 ms avg / 1133 ms p95 per frame vs LOD low
  296.2 ms avg / 567 ms p95 — ~41% avg and ~62% p95 frame-time
  reduction. Software-renderer relative numbers, not absolute GPU
  figures.
- Verification: `npm test` 159/159, build + standalone gate pass.

## Unreleased (branch arena/4c62d6b1) — Pursuit interaction policy (5.2.2.1, #296)

- New `src/traffic/pursuit.js` (DOM-free state machine, no radio/UI):
  states inactive → alerted → pursuit → busted|escaped → inactive (cooldown);
  v1 constants encoded exactly (13.5/29 m/s limits, rural exempt, 2.2 s
  sustain, 8 m bust distance, 2.2 m/s bust speed, 1.6 s bust hold with
  0.5/s decay, NEW explicit termination: police >250 m behind for 8 s ⇒
  escaped; 6 s cooldown before re-engagement). `updateSpeedingAccumulator`
  + `shouldEngagePursuit` exported; stable under oscillation (holds reset,
  cooldowns gate re-engagement; unknown stage throws).
  NOT wired into src/main.js yet — blocked on PR #345; the shipped v1
  constants are encoded as the defaults so wiring can adopt 1:1.
- tests/unit/traffic/pursuit.test.js: limits/rural, accumulator decay,
  sustained-over engage, bust/escape/partial-hold/dip-reset cases, machine
  stability (30 s wobble never alerts; busted→inactive reset; full
  lifecycle), validation — 7 tests. Combined 158/158.

## Unreleased (branch arena/4c62d6b1) — Police patrol behavior policy (5.2.1.1, #295)

- New `src/traffic/police.js` (DOM-free, policy-only): `createPatrolCar`
  (plateau route via planGridRoute/buildLaneRoute; id/kind/state='patrol'),
  `patrolSpawnOk` (density-weighted spawn acceptance), `stepPatrol`
  (delegates to the shared route follower — identical bend/signal rules as
  traffic; never exceeds targetSpeed), `patrolOnRoad`, node helper.
  **No pursuit logic** (5.2.2.1 owns that) and **no game-loop wiring yet** —
  wiring waits for the open PR #345 (touches src/main.js). Nothing claims
  runtime police patrol in a browser.
- tests/unit/traffic/police.test.js: spawn on-road at lane offsets, Manhattan
  graph adjacency of route nodes, 240 s simulated drive (never above
  targetSpeed, stays on road, route completes), seed determinism,
  acceptance probability, input validation — 6 tests. Combined 151/151.

## Unreleased (branch arena/4c62d6b1) — Project-state documents reconciled (1.1.10.1, #340)

- CURRENT_STATE.md rewritten to reconcile Git/GitHub/Pages state as of
  2026-12-28: verified Node-side results (145/145, build ~841 KiB, gate +
  verify PASS, CI green on all merged PRs), Pages fetch evidence, rc.1
  pre-release status, PR #345 duplication flagged, open items listed.
- NEXT_TASK.md rewritten to a single exact next task: #35 player-facing
  right-of-way HUD indication — blocked on PR #345's resolution (touches
  src/main.js); with explicit preceding dependency (version-line settle)
  and follow-ups (LOD wiring 5.1.4.1, resolver wiring 5.1.3.1) plus the
  standing browser-owed list.

## Unreleased (branch arena/4c62d6b1) — Regression gate documented (8.2.1.1, #332)

- QUALITY_GATES.md: the one command (`npm run verify`), CI mirror, failure
  semantics (observed: failing test ⇒ exit 1; missing artifact ⇒ exit 1;
  clean tree ⇒ verify PASS), per-release evidence-line convention. Gate
  itself was already wired in CI — this ships the doc + the recorded
  failure-mode check. Browser/device verification never claimed.

## Unreleased (branch arena/4c62d6b1) — Known-limitations registry (8.2.3.1, #335)

- LIMITATIONS.md: honest registry of verification-owed (#1/#4/#7/#8/#14),
  deferred (with issues/rows), platform-limited (#45 FFB, Pages hosting,
  release-asset egress, WebGPU probe), rejected (Godot/WASM, custom engine,
  multiplayer, fake FFB, claimed-spec cars), and debt (dual cores, legacy
  traceability file, build-stamp caveat, PR #345 duplication flagged).
- Traceability files now reference it; TASKS.md marks 8.2.3.1 ✅.

## Unreleased (branch arena/4c62d6b1) — GitHub Pages deployment check (8.1.2.1, #330)

- DEPLOYMENT.md: artifact = root index.html on main; static host, no
  build step/server/backend/cookies; offline runtime (gate proves no
  external refs/WASM); smoke-check recipe; rollback = revert merge;
  honest caveat — live stamp shows 0.2.11-rc.1 while serving post-rc.1
  content (deliberate, to avoid colliding with the v0.2.24 line in open
  PR #345). Live markup fetch 2026-12-28 recorded (build banner, garage
  incl. half-ton pickup, key-bindings section, ANGLE/OpenGL ES 3.2).
  Browser boot/play pass owed under #1 — never claimed.

## Unreleased (branch arena/4c62d6b1) — Traffic LOD policy (5.1.4.1, #294)

- New `src/traffic/lod.js` (DOM-free policy): per-frame traffic LOD —
  tier table (low/medium/high/ultra) with population budget, full- and
  far-detail distances, reduced-fidelity update stagger (deterministic
  per-id frame slots); `lodPlan` sorts by distance, keeps the nearest
  `maxActive`, culls the rest; no input mutation. Call-site wiring into
  the live spawn/step loop is a follow-up — nothing claims frame-time
  numbers until measured in a browser (#1/#8).
- tests/unit/traffic/lod.test.js: near=full fidelity, distant=reduced +
  staggering, budget cap keeps nearest, deterministic output, edge cases —
  6 tests. Combined suites 145/145.

## Unreleased (branch arena/4c62d6b1) — Roster expansion + unsignalized junction right-of-way

- src/vehicles.js (shipped game): new 'pickup-rwd' American half-ton
  pickup archetype — confidence 0.35, labelled unverified; appears in the
  garage automatically. VEHICLES.length 6.
- src/js/vehicles.js (ADR-005 roster): + Ranger (mid-size truck), Charger
  1969 (classic muscle), Outback-class AWD wagon — all `confidence:
  "estimated"`; roster now 9; schema/physics test suite green.
- Procedural body variants and spec-confidence upgrades NOT done (7.1.2.1
  owns those) — noted in TASKS.md.
- [WRL-011]: unsignalized junction right-of-way for agents —
  heading-axis competitor detection (`junctionYieldAgent`), in-box
  blocking (JUNCTION_BOX_HALF 6 m < stop line 7 m), first-to-line /
  lower-id tie-break, blocked-inside evacuation; applied only when not
  stopped on a signal phase. Scenario test: two conflicting agents never
  occupy the box simultaneously. Player-facing HUD indication NOT yet
  surfaced — #35 stays open for that half. Browser observation owed #1.

## Unreleased (branch arena/4c62d6b1) — Primary key remapping v1 (INP-006, 7.3)

- src/input.js: DEFAULT_KEYMAP {throttle, brake, steerLeft, steerRight,
  handbrake} (WASD/arrows/Space defaults reproduce current behaviour
  exactly); sanitizeKeymap (valid codes only, dedupe, cap 3/action,
  first-action-wins cross-action conflicts, empty action falls back to
  default); rebindPrimary (moves a code from other actions, sets as first
  binding); keyLabel; InputState.setKeymap + keymap consumed by snapshot/
  attach (preventDefault + handbrake now keymap-aware).
- Settings UI: per-action Rebind capture (next keydown binds, Esc cancels,
  capture-phase so driving handler never sees it), Reset-to-defaults,
  reverse/shift documented as fixed in v1, per-device profiles deferred.
- persistence: settings.keymap with migrateSave sanitize; round-trip tested.
- tests/keymap.test.js: defaults, validation, garbage/caps/conflicts,
  rebind, labels, custom-keymap snapshot + handbrake, save round-trip —
  9 tests. Combined suites 123/123; build + gate pass.
- **Browser click-through owed under #4 (no browser here).**

## Unreleased (branch arena/41ad1591) — Restore three.js line (incident 2026-12-28)

On 2026-12-28 main was force-pushed to `bd212d7` (v0.1.4-era 2D top-down
build) and release `v0.1.4` was published marked Latest with no assets.
This branch restores the full three.js tree (all content through PR #364:
key remap, LOD, right-of-way, police policy modules, docs) as a merge —
history is kept, nothing rewritten. The 2D build is preserved at
`fallback-2d.html` for browsers without WebGL, linked from the 3D build's
unavailable screen. Build stamp remains `0.2.11-rc.1` pending the version
line settling (PR #345). Browser pass still owed #1.

## v0.2.11-rc.1 — PRE-RELEASE: consolidated public build of the v0.1.3→v0.2.10 line

First published artifact since v0.1.3. This pre-release consolidates every
verified increment merged to `main` (PRs #159–#342), ships as the standalone
non-WASM `drive-america.html`, and exists precisely because in-browser
verification has never been performed in CI/sandbox — treat as provisional
until the Phase-9 browser queue passes (#1, #2, #14, #3, #5, #6, #7, #4).

**What's inside (since v0.1.3), by area:**
- World/roads: interchange ramps at-grade (#11, WRL-003); lane changes /
  overtake manoeuvre v1 (v0.2.10, 6.1.2.2.3); distinct elevation regimes per
  road type (#69); traffic signals with lamp heads (v0.1.5–v0.1.6); graph-routed
  traffic; chunk streaming (3x3, shared surface/height samplers); tree/night
  building visual fixes; soak test + verify gate (PRs #159/#338).
- Dynamics: suspension travel/damping v1 + tyre load-sensitivity grip (#10,
  v0.2.1–v0.2.2); tyre temperature/wear + engine cooling proxies (v0.2.3);
  slope gravity on grades, PHY-RDS (#103); per-corner load transfer, wheelLoads
  fl/fr/rl/rr (#102); impact damage + derates (v0.2.8, 4.10.2.1); physics
  tests incl. fixed-step chunking soak.
- Vehicles: cockpit (hood-camera dash, live needles via mapCockpitInstruments,
  wheel tracking input, warning lamps, driver-eye camera) v0.1.8; parking/HUD
  presets — six SPEC §9 presets + per-widget toggles (#261, v0.1.9); brake
  glow + tyre deformation visuals (v0.2.4); dirt layering (v0.2.6).
- Roster/provenance: 'supercar-rwd' is the 2020 Corvette Stingray (C8) with
  factory figures + cited sources (#38); aero/gearing/brakes remain labelled
  estimates (confidence 0.9); ADR-005 discipline unchanged.
- Audio: interior/exterior acoustic switch (7.4.2.1 v0.2.5; earlier branch
  variant retired); procedural WebAudio throughout.
- Ops: 6 HUD presets · saved benchmark profiles (v0.2.7) · reset-save/196;
  input calibration v0.1.7 · lifetime progress persistence.
- Research/docs: WebGPU capability probe + ADR-009 (#25; probe run owed in a
  real browser); WebHID torque FFB research — no-go, ADR-008 stands (#45);
  ADR-001..009; traceability VEH-010/PHY-008b/PHY-014/AUD-003 rows updated.

**Known limitations / owed verification (nothing fabricated):**
- No browser/GPU in the build environment — ALL in-browser passes are owed
  (#1, #2, #14, #3, #5, #6, #7, #4; WebGPU probe run). Rendering paths,
  audio mix, hood-camera view and HUD are implemented but not human-verified.
- Per-wheel loads are computed but NOT yet fed into the tire grip limit
  (axle-level grip remains by design).
- Grade sampling is heading-only (no cross-slope); police/NPCs remain flat-plane.
- Interchange ramps are at-grade v1 (no bridges/tunnels — 2.2.2.2 open).
- Pages deployment is configured (root index.html) but NOT verified in-browser.

**Test evidence (Node, this tag):** `npm test` — 113/113 · `npm run build` —
OK (~836 KiB single file) · `npm run check` — standalone gate OK (no WASM, no
external refs) · `npm run verify` — PASSED (committed artifact matches build).

**Branch reconciliation:** this line carries v0.1.4–v0.2.10 work (two parallel
session lines merged via PRs #159/#336/#338/#339/#341/#342). Parallel-session
duplicates were reconciled in v0.2.9; this pre-release exists to publish the
merged state.

## v0.1.8 — Cockpit interior + visual fixes (task 3.2.2.1, Issue #9)
- Cockpit in hood camera: dash, twin gauge faces with live needles, steering
  wheel with spokes that turns with steering, redline/brake warning lamps,
  A-pillars and mirror — all driven per-frame by `mapCockpitInstruments`
  (merged from PR #336) over real physics state. Hidden in chase/cinematic.
- Exterior detail pass: bumpers, grille, mirrors, plate, exhaust, class
  features (supercar/hatch wing, muscle hood scoop, SUV roof rails).
- World fixes: tree trunk/canopy geometry now stands on the ground instead
  of half-buried; building windows glow at night (emissive window map).
- Also integrated PR #159 content (fixed-step soak test + `npm run verify`)
  which conflicted on package.json after #336. Combined `npm test` 61/61,
  build + standalone gate pass. Manual hood-cam/browser check owed #1.

## v0.1.7 — Input calibration (task 7.3.1.1, Issue #13)
- Pure helpers in `src/input.js`: rescaled symmetric dead-zone, sign-preserving
  expo curve, bounded `sanitizeCalibration` (defaults = previous feel:
  steer DZ 0.14, pedal DZ 0, expo 1).
- Applied to gamepad steer/triggers in `InputState.snapshot` (keyboard and
  touch stay exact); persisted as `inputCalibration` in the versioned save
  with migration/clamping; four settings sliders with live values.
- Verified: combined `npm test` 59/59 (dead-zone/curve invariants,
  sanitisation, snapshot behaviour, save migration), build + gate pass.
  Physical-gamepad confirmation still owed under #4.

## v0.1.6 — Visual traffic-signal heads (task 6.1.2.2.3, Issue #35)
- Pure placement/lamp helpers in `src/traffic.js` (`signalHeadPlacements`,
  `signalLampPlacements`, `signalLampStates`): far-right-corner heads facing
  each approach, RGB lamps offset toward the driver.
- `src/main.js` instances heads/poles/lamps in urban chunks (2x2 owned
  intersections per chunk, disposed with chunks); lamp instance colours
  refresh at 4 Hz from the same `signalStateAt` phases the follower obeys,
  with bright/dim emissive-style colours (MeshBasicMaterial).
- Verified: combined `npm test` 56/56 (lamp mapping incl. never-both-green,
  placement facing/positions/determinism), build + standalone gate pass.
  In-browser visual observation still owed under #1/#14 (no browser here).

## v0.1.5 — Traffic signal behaviour (tasks 6.1.2.2.1 + 6.1.2.2.2, Issue #35)
- Pure deterministic signal phases (`signalStateAt`/`signalInfoAt` in
  `src/traffic.js`): 28 s fixed-time cycle (NS green/amber, all-red, EW
  green/amber, all-red) with per-intersection seeded offsets.
- `upcomingSignal` finds the next intersection/stop line ahead of an agent;
  `advanceRouteFollower` now brakes to the stop line on red/amber (amber
  committed only if fast+close) and proceeds on green, recording
  `signalState/Node/Distance` on the agent. Enabled in city/suburban/
  smalltown districts via the simulation clock in `src/main.js`.
- Visual signal heads follow in v0.1.6 (6.1.2.2.3). Verified at the time:
  combined `npm test` 54/54, build + standalone gate pass.

## v0.1.4 — Graph-routed traffic (task 6.1.2.1, Issue #33)
- Replaced random-turn lane following with deterministic grid-graph routing:
  seeded district-crossing goals, Manhattan node paths, right-hand lane
  waypoints (approach+exit points at intersections), and a pure waypoint
  follower extracted to `src/traffic.js` with bend braking and an off-road
  safety invariant.
- Spawn/recycle now rolls against district traffic density (city busy,
  desert sparse) with seeded retries; spawn RNG derives from world seed +
  car id + spawn serial.
- Verified: combined `npm test` 52/52 after merging PR #66 reconciliation
  (21 shipped-line core tests incl. routing + 31 retained pure-core tests),
  build + standalone gate pass.


## v0.1.3 — Parallel-branch reconciliation (PR #66)
Merge of the concurrent bootstrap increment (branch `arena/90e6cb29-…`,
based on `5a19739`) into the v0.1.2 line. Shipped game unchanged
(chunk-streamed three.js build). Added: complete generated requirement
inventory `REQUIREMENT_TRACEABILITY_FULL.md` (1,669 rows,
`tools/gen_traceability.py`), tested pure core `src/js/` + suites
(`tests/*.test.mjs`; combined `npm test` runs both suites), CI workflow,
and merged bootstrap decisions. The duplicate custom-WebGL2 shell from the
parallel branch was removed in favour of the shipped renderer.
Verification: combined `npm test`, `npm run build`, `npm run check` (see PR #66).

## v0.1.2 — Longitudinal load transfer (task 4.2.2.1, Issue #10)
- Dynamic axle loads from previous-substep acceleration (per-vehicle
  weightFront in catalogue): launch squats onto the rear axle, braking dives
  forward. Driven-axle load modulates grip limit (RWD gains bite, FWD loses
  it) and body pitch uses the loads. Unit-tested; 15/15 pass.

## v0.1.1 — Hotfix + lifetime progress (task 8.2.2.1, Issue #16)
- Fixed: v0.1.0 `startDrive` referenced `settings.progress` before the save
  schema defined it (Drive button would throw for fresh saves). Caught by
  post-merge audit of a parallel-edit race that also dropped the chunk-seam
  road de-duplication, finer ground mesh (seg 20→36) and traffic heading
  easing — all restored and verified by grep + gates.
- Added: lifetime progress persistence (distance/top-speed/drives banked
  every 5 s, on pause, vehicle swap, tab hide/unload; shown on main menu,
  pause screen and HUD odometer). Unit-tested (`bankProgress`).
- Verified: `npm test` 14/14, build + standalone gate pass.

## v0.1.0 — First playable procedural drive (single HTML)
Status: built + unit-tested + standalone-gated. Real-browser manual pass owed
(see TEST_PLAN.md); do not treat as fully validated.

### Added
- Single self-contained HTML deliverable (three.js inlined, **no WASM**, no
  network, no external assets) — works from GitHub Pages or `file://`.
- Deterministic procedural infinite world: seeded terrain, road grid with
  wider interstate lines, district rings (city/suburban/smalltown/rural/
  desert/forest/mountain), chunk streaming (3×3), procedural canvas textures
  (asphalt+markings, grass, sand, buildings, houses).
- Driveable car with pure-model physics: torque curve, auto/manual gearbox +
  reverse, ABS brakes w/ heat fade, aero+rolling drag, bicycle steering,
  surface grip (asphalt/wet/gravel/grass/sand), wheelspin + TCS, sim-depth
  profiles (arcade/assisted/simulation/hardcore).
- 5 vehicle archetypes in a garage (labelled stylised, not verified specs),
  lane-following traffic, speeding police pursuit with bust/restart.
- Day/night cycle, weather (clear/rain/fog/storm) with wet roads + rain
  particles, headlights/lamps at night, chase/hood/cinematic cameras.
- Full game flow: boot → main menu → garage/settings/how-to → driving HUD
  (speed/gear/RPM/minimap/odometer) → pause. Keyboard + gamepad (rumble) +
  touch controls. Procedural WebAudio engine/tyre/rain/collision sounds.
- Settings + versioned localStorage save (seed, vehicle, quality, assists,
  weather/time, units, audio, traffic). Quality tiers + measured-FPS auto
  mode + real-render benchmark + perf overlay.
- Bootstrap docs per MASTER_PROMPT §4, hierarchical task tree (TASKS.md),
  requirement traceability, ADRs (incl. Godot rejected: WASM-only export).

### Verification
- `npm test`: 13/13 pass. `npm run build` + `npm run check`: pass (~800 KiB).
- One real bug caught by tests pre-release: wheelspin didn't cost acceleration
  without TCS — fixed in physics model, test kept.

### Known limitations
WebGL2 required; no vehicle interiors; traffic is grid-lane following (no
traffic lights/routing); no post-processing beyond tone mapping; manual
browser/device pass still owed. See CURRENT_STATE.md.

## v0.1.8 — Vehicle cockpit with live instruments (task 3.2.2.1, issue #9)
- Hood camera is now a driver-eye camera inside a procedural cockpit:
  dash + cowl, twin analogue gauges (speed/RPM) with needles driven by
  real physics state, steering wheel that tracks steer input, centre
  console + gear lever, warning lamps (redline / brake-hot / traction),
  and a digital gear+speed display. Visible only in hood camera;
  chase/cinematic unchanged.
- Pure mapping helpers in `src/instruments.js` (rpm/speed fractions,
  needle sweep, gear labels R/N/D/manual, warning flags), unit-tested.
- Honest limit: one coherent shell scaled per vehicle (not bespoke
  manufacturer interiors); in-browser visual check still owed under #1.
- Verification (sandbox): `npm test` 66/66, build + standalone gate pass.

## v0.1.9 — Six configurable HUD presets (task 7.1.1.1, issue #261)
- SPEC §9 presets implemented as widget sets: Driving (minimal),
  Casual, Light Racing, Competitive Racing, Performance Monitoring,
  Debugging. Switch via HUD preset bar, Settings, or keys 1-6.
- Presets are starting configurations, not permanent modes: per-widget
  overrides (speedo/minimap/top-info/help/race/debug/perf) persist in
  the save (`settings.hud`) and win over preset defaults; choosing a
  preset resets overrides to its defaults.
- Race telemetry panel (session distance/top, brake %, slip, axle
  loads, steer/yaw) and Debug panel (position/heading, physics state,
  seed/chunk, render calls/tris, AI counts) fed by live state.
- Pure resolution/sanitization in `src/hudPresets.js`, unit-tested
  (incl. hostile '__proto__' preset sanitization). Verification:
  `npm test` 69/69, build + standalone gate pass; visual pass owed (#1).

## v0.2.0 — Highway interchange ramps (task 2.2.3.1, issue #11)
- Measured prototype landed in the shipped world: at every highway x
  highway crossing (720 m lattice) four curved quarter-circle ramps
  connect the centrelines (cloverleaf-lite turning connectors).
- Pure geometry in `src/interchanges.js` (arc endpoints on both
  centrelines, radius/centroid/length invariants, distance queries),
  unit-tested. Renderer builds terrain-conforming ribbons per chunk,
  partitioned by arc centroid (no cross-chunk duplicates); the same
  arcs feed `surfaceAt`/`distToRoad`, so ramps are drivable and props
  keep clear of them.
- Chunk cost (measured by construction): each ramp is 15 rows x 2
  verts / 28 tris; a chunk gains at most a few ramps (<<1% of typical
  chunk tri counts; build grew ~2 KiB).
- Honest limit: at-grade connectors v1 — grade-separated bridges and
  tunnels remain deferred (WRL-003 = Prototyped, not Implemented).
- Verification: `npm test` 72/72, build + standalone gate pass.

## v0.2.1 — Suspension travel/damping model (task 4.2.2.1 remainder, issue #10)
- Pure physics now carries per-wheel spring-damper state (compression +
  velocity) driven by dynamic axle loads and optional per-wheel ground
  heights (`env.ground`); derived body pitch/roll replace the old lean
  proxy in part (renderer blends both; traffic followers keep the proxy).
- Player loop feeds real relative ground heights at each wheel; renderer
  moves wheels by travel and pitches/rolls the body from the state.
- Honest scope: travel/damping now simulated; tyre load-sensitivity
  feedback into the grip model (the #10 remainder's second half) is NOT
  yet wired — grip still uses axle-load factors only. Documented in the
  traceability note so the leaf does not overclaim.
- Verification: `npm test` 76/76 (settle/bump/decay/squat/dive/bounds/
  legacy-state tests), build + standalone gate pass.

## v0.2.2 — Tyre load-sensitivity grip (#10 remainder completed)
- Completes the suspension/tyre remainder of 4.2.2.1: peak grip now
  falls as axle load rises above static (mu ~ load^-0.15, clamped
  0.80–1.08), folded into driven-axle grip limit and ABS brake cap;
  exposed as state.tyreSensF/R for HUD/debug.
- Resting car unchanged (unity at static loads); launch and braking
  verified still sane by tests. `npm test` 79/79, build+check pass.
- #10's scope is now fully landed (v0.1.2 load transfer, v0.2.1
  travel/damping, v0.2.2 load sensitivity). Browser pass still owed.

## v0.2.3 — Tyre temp/wear + engine cooling (task 4.9.2.1)
- Bounded thermal proxies in the pure physics (same style as the
  existing brakeTemp fade): tyre temperature relaxes toward a
  slip/scrub/speed target, lifetime wear grows with slip/scrub;
  coolant relaxes toward a throttle/rpm/airflow equilibrium with a
  low-speed heat-soak term.
- Tyres grip best in a warm window (cold −12%, overheated −18%,
  worn −18% at full wear; floor 0.65×) folded into launch grip and
  the ABS cap; coolant >0.8 derates power to a 0.7 floor (limp mode,
  never a hard fail). Race panel shows TYRE/GRIP/WEAR/COOL.
- Honest scope: arcade proxy model, not a thermal simulation;
  relaxation time constants (~3 s tyres, ~17 s coolant) are tuned
  for feel and labelled as such.
- Verification: `npm test` 84/84 (window/derate curves, heat-up,
  cruise settle, idle cool-down, standstill heat-soak, wear
  abuse-vs-gentle), build + standalone gate pass.

## v0.2.4 — Brake glow + tyre deformation visuals (task 3.2.2.2)
- Pure mappings in `src/thermalVisuals.js` (unit-tested): brake glow
  intensity/colour ramp from brakeTemp + braking/speed activity;
  tyre squash/bulge scales from suspension travel.
- Renderer: player/police cars gain brake discs with one shared
  emissive material per car (single update/frame); wheel steer groups
  scale by per-wheel deform. Traffic cars unchanged (no discs, unit
  scales) — negligible cost by construction.
- Honest scope: glow/deform are visual mappings of the same proxy
  thermal state (no new physics); real-browser look check still owed
  under #1. Dirt/damage layering (3.2.2.3) remains.
- Verification: `npm test` 88/88, build + standalone gate pass.

## v0.2.5 — Interior/exterior audio mix (task 7.4.2.1)
- Camera-dependent mix: hood (interior) muffles the engine lowpass
  (2400→650 Hz), lifts engine presence, damps wind/rain; chase is
  near-interior (0.15); cinematic fully exterior. Pure mapping
  `audioMix`/`interiorForCamera` in src/audio.js, unit-tested.
- GameAudio.update gains an optional `interior` parameter (legacy
  callers unaffected); engine filter node now stored and driven.
  Mute/volume behavior unchanged.
- Honest scope: no HRTF/panner spatialization (single-player mix is
  forward/upmix-free by design); true positional audio for traffic
  remains deferred. Browser listening check owed under #1.
- Verification: `npm test` 91/91, build + standalone gate pass.

## v0.2.6 — Dirt layering (task 3.2.2.3, dirt part)
- Pure model in `src/dirtVisuals.js` (tested): dirt accumulates from
  surface exposure (desert > grass > gravel at speed), asphalt miles
  polish it off, rain washes it faster (even parked).
- Player loop feeds surface key + speed + rain each frame; player
  paint material tints toward dusty brown (≤55% blend, colour stays
  recognisable) and roughens. Traffic/police unchanged.
- Honest scope: damage/scratches NOT included — there is no
  collision-impulse model to drive them yet, so VEH-009 is Partial,
  not Implemented. Browser look check owed under #1.
- Verification: `npm test` 93/93, build + standalone gate pass.

## v0.2.7 — Saved benchmark profiles (task 8.3.2.1)
- Pure helpers in `src/benchmarkProfiles.js` (tested): sanitize with
  hostile-input guards (garbage entries dropped, numbers clamped,
  tier fallback, 12-profile cap), add/replace/remove, apply-tier,
  format. Persisted as `settings.benchmarkProfiles` through the
  normal save migration.
- Benchmark button now saves its real measurement as a profile;
  the settings screen lists saved profiles with Apply (sets that
  measured tier, never blind 'auto') and Delete. List built via
  textContent (no HTML injection from labels).
- Honest scope: profiles store what the in-page benchmark measured
  in that session/browser only — no cross-device claims.
- Verification: `npm test` 96/96, build + standalone gate pass.

## v0.2.8 — Impact damage + handling degradation (task 4.10.2.1)
- Pure model `src/damage.js` (tested): impacts below 2 m/s free,
  cost grows with impact speed, single hit capped +0.35, saturates
  at 1.0. Grip −25% / power −30% at full damage, unity when clean.
- Wiring: prop and traffic collision sites feed pre-damp impact
  speed into playerDamage; physics consumes env.damage (launch
  wheelspin limit, power, ABS cap on low-mu surfaces — raw brake
  hardware force intentionally unaffected); paint darkens toward
  bent-dark steel; race panel shows DMG%; garage entry repairs.
- Honest scope: no mechanical failures (engine death, tyre blowout)
  and no steering pull — documented, not faked. Traffic/police cars
  take no damage in v1.
- Verification: `npm test` 99/99, build + standalone gate pass.

## v0.2.9 — Merge reconciliation with main (PRs #336/#338/#339)
- Merged origin/main (v0.1.8: canonical cockpit via src/cockpit.js +
  buildCockpit/syncCockpit, exterior trim/tree/window fixes, fixed-step
  soak test + `npm run verify` gate) into this branch.
- Duplicate cockpit resolved in favour of main's merged implementation:
  this branch's src/instruments.js, buildCockpit/updateCockpit and its
  tests were removed (no duplicate `buildCockpit` symbols; their
  tests/cockpit.test.mjs is now the covering suite). All other branch
  work (HUD presets, interchanges, suspension/thermal/damage, dirt,
  audio mix, benchmark profiles) retained and re-verified on top.
- Verification: `npm test` 94/94, build + standalone gate +
  `npm run verify` (incl. committed-artifact match) all PASS.

## v0.2.10 — Lane changes: overtake manoeuvre v1 (task 6.1.2.2.3)
- Pure follower logic in src/traffic.js: when blocked by a slower
  leader in its corridor and the opposing lane is clear of oncoming
  traffic, a follower eases laterally (2.2 m/s) into the opposing
  lane, passes, and returns. Suppressed while turning hard, at low
  speed, and near the route end.
- main.js passes the traffic agent list into the follower; legacy
  behaviour without the agents option is byte-identical (tested).
- Honest scope: single-lane-per-direction roads make this an
  overtake move, not multi-lane highway weaving; no lateral
  negotiation with the player/oncoming beyond the 75 m corridor
  check. Browser visual pass owed under #1.
- Verification: `npm test` 99/99, build + standalone + verify pass.
