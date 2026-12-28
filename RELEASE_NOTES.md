# Drive America — Release Notes

## Unreleased — research and validation retained
- **2.2.2.1 / Issue #11:** pure four-ramp interchange prototype, focused tests,
  and Node geometry-generation benchmark. Rendered/drivable integration remains
  #32 and requires real-browser validation; WRL-003 is not marked implemented.
- **2.3.1.2 / Issue #28** and **11.1.1.2 / Issue #47:** the fixed-step soak and
  one-command verification gate are integrated with the v0.1.8 line.
- **10.1.1.3 / Issue #43:** added smoothed hood/chase engine, wind, and rain
  mixing with camera-aware filtering in the shipped audio path.
- **7.1.2.1 / Issue #38:** added one Ford-backed 2026 Mustang GT record with
  cited source fields, published US values, SI conversions, garage provenance,
  and per-field confidence; unsourced gameplay values remain estimated.
- **4.2.6.2 / Issue #103:** added signed terrain-grade gravity to the shipped
  longitudinal model, including brake holding and coasting resistance tests.
- **7.2.1.2 / Issue #40:** added estimated full-size pickup, classic muscle,
  and family wagon archetypes with procedural body variants and physics smoke
  tests; their provenance remains unverified. The combined suite is **70/70**;
  manual listening, browser, and spatial-audio acceptance remain open.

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
