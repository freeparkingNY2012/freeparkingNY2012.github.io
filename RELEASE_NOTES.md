# Drive America — Release Notes

## v0.1.25 — Footprint-aware scatter clearance
- Fixed a measured city-placement defect: a building centre passed the old 13 m
  centreline test even though its 23.18 m × 12.99 m footprint reached the
  highway pavement. Scatter candidates now require the complete circumscribed
  footprint plus a 0.5 m margin to remain outside the road union.
- Bounds include roof overhangs and scaled trees/rocks. Deterministic cell-centre
  fallbacks replace the old fixed point, and placements are skipped if no safe
  candidate exists.
- Added pure regression coverage for the measured building and fallback sizes;
  Chromium now checks loaded scatter colliders as well as roadside records.
- Verified: **115/115 tests**, **850 KiB** standalone build, standalone gate,
  **7/7 browser scenarios**, and refreshed same-artifact gallery captures with
  zero console errors. Natural driving and physical-device validation remain
  unverified.

## v0.1.24 — Road-field surface and roadside clearance
- Added `src/roadField.js`: the renderer and physics now share the actual 11.2 m
  local and 21 m highway pavement widths, with signed pavement-edge distance at
  junctions instead of the old hard-coded 9 m centreline test.
- Roadside lights use gradient eviction and retain a 3 m shoulder plus a 6 m
  verge (9 m beyond pavement). Barriers check both ends as well as their centre.
  Signal heads keep the established 7.6 m local corner offset and widen only at
  wide junctions to leave a 1 m pavement margin; their lamps remain aligned.
- Added pure road-field and signal-clearance regressions, plus a seventh
  Chromium scenario for surface transitions and emitted prop clearance.
- Verified: **113/113 tests**, **849 KiB** standalone build, standalone gate,
  three same-artifact gallery captures, and **7/7 browser scenarios** with zero
  console errors. The captures were visually inspected; natural driving,
  physical-device checks, and live Pages playability remain unverified.

## v0.1.23 — Automated browser validation and reset hardening
- Added `npm run validate:browser` and `docs/validation/browser.json`: real
  Chromium/SwiftShader scenarios for pause/resume, standalone save reload,
  low-quality rendering, four district chunk streams, pursuit/busted/R restart,
  and reset-save. All six passed with zero console errors.
- The report explicitly labels scripted district teleports and close-range police
  setup; physical devices, natural long drives, and live Pages validation remain
  owed rather than being marked complete.
- Fixed reset-save so the outgoing session cannot bank its top speed into a
  freshly reset save. Added read-only diagnostics to the existing debug handle
  for repeatable validation.
- Refreshed stale test-plan, quality-gate, current-state, and next-task docs.

## v0.1.22 — Save hardening + active per-device input profiles
- Hardened `migrateSave`: invalid/`NaN`/infinite numeric settings fall back to
  defaults, valid zero values such as midnight are preserved, and nested default
  sections are cloned safely instead of sharing mutable objects.
- `InputState` now applies saved calibration and wheel profiles by normalized
  gamepad id, including standard pads and racing wheels. Changing settings while
  a device is active updates that device's saved profile; reset-save clears the
  complete settings state through the same migration path.
- Added regression tests for active-device profile selection/update and numeric
  save round-trips. Verified: **107/107 tests**, build + standalone gate pass.

## v0.1.21 — Real gameplay gallery + freshness gate
- Added `npm run gallery`: real Chromium/SwiftShader captures of city driving,
  the procedural cockpit, and storm/night driving from the standalone HTML.
  The run drives through actual controls and fails on browser console/page errors.
- Added `docs/gallery/` images and a manifest with build version, artifact SHA-256,
  world seed, browser/renderer, camera/weather/state, and validation results.
- Added `npm run gallery:check` and a GitHub Actions freshness workflow so stale
  README screenshots fail CI instead of silently drifting from the game build.
- Documented the repeatable contributor workflow in `docs/gallery/README.md` and
  recorded the captures in `ASSET_MANIFEST.md` as original repo output.

## v0.1.20 — Runtime highway lane changes
- Connected the lane-change helpers to `advanceRouteFollower`: agents now steer
  toward a signed passing-lane offset and smoothly return to the cruising lane.
- Runtime decisions use nearby player/traffic obstruction, a conservative clear
  gap, speed, and intersection inhibition. Manœuvres are restricted to wide
  highway lines; leaving one smoothly returns the agent to the cruising lane.
- Added follower integration coverage alongside decision and bounded-offset
  tests. Full intersection priority negotiation remains a separate backlog item.
- Verified: **105/105 tests**, build + standalone gate pass.

## v0.1.19 — Procedural cockpit and live dashboard
- Added `src/cockpitMesh.js`: a vehicle-local interior shell, seats, windshield
  pillars, steering wheel, analogue speed/RPM gauges, gear display and brake
  indicator. Needles and indicators are driven by `mapCockpitInstruments` from
  actual vehicle state, not decorative values.
- Added a dedicated `cockpit` camera and settings option while preserving the
  existing chase/hood/cinematic views. Cockpit view hides only the exterior
  shell, keeps the interior attached to suspension motion, and uses the existing
  interior audio mix.
- Save migration accepts the new camera id and rejects unknown values safely.
- Verified: **104/104 tests**, build + standalone gate, and repeated real
  Chromium/SwiftShader cockpit captures with zero console/page errors.

## v0.1.18 — Four-corner suspension travel and damping
- Added pure `src/suspension.js`: bounded four-corner spring/damper state,
  load-dependent equilibrium travel, lateral load transfer, rough-surface
  excitation, hard bump/droop stops, and renderer-friendly height/pitch/roll.
- `src/physics.js` now steps suspension at every vehicle substep and lazily
  initialises it for older/plain-object states.
- `src/main.js` separates the vehicle shell from wheel groups; body height,
  pitch, roll and wheel travel now come from the physics model instead of only
  a cosmetic lean proxy.
- Verified: **103/103 tests**, including acceleration/braking load transfer,
  cornering load, damping settling, bounds and vehicle integration. Build +
  standalone gate pass; browser visual confirmation is captured by the gallery
  workflow.

## v0.1.17 — Browser-verified road rendering + reproducible effects
- Fixed vertical road-ribbon triangle winding in `src/main.js` using pure,
  unit-tested `src/roadGeometry.js`; vertical roads were previously back-face
  culled and invisible from the chase camera. Highway barriers now sit at the
  road edges instead of the centreline.
- Procedural texture speckle/window randomness and rain initialisation now use
  seed-derived mulberry32 streams instead of `Math.random`, making a given world
  seed reproducible across loads and screenshot runs.
- Added real Chromium/SwiftShader smoke capture: boot → menu → free drive with
  zero console/page errors. This is a software-WebGL smoke result, not a claim
  that the full hardware/device validation matrix is complete.
- Test discovery now includes every `tests/*.test.js` and `tests/*.test.mjs` file
  instead of a manually maintained list.
- Verified: **99/99 tests**, build + standalone gate, and real browser smoke.

## v0.1.12 — Remappable driving keys (task 7.3.2.1, INP-006 remainder)
- `src/input.js`: `REMAPPABLE_KEY_CODES`, `DEFAULT_KEY_BINDINGS`,
  `KEY_BINDING_ACTIONS`, `sanitizeKeyBindings` (allow-list check,
  duplicate-code fallback to defaults, distinct assignments).
  `InputState` gains `bindings` + `setKeyBindings()`; `snapshot()` reads
  remapped throttle/brake/left/right/handbrake/reverse while keeping
  arrow keys as legacy alternates. Handbrake keydown/keyup and gamepad
  release respect the remapped binding. Camera/shift/pause keys in
  `src/main.js` remain fixed.
- `src/save.js` + `index.template.html` + `src/main.js`: `keyBindings`
  persisted and sanitised through migration; settings UI adds one
  `<select>` per remappable action; reset-save restores defaults.
- Verified: combined `npm test` 91/91 (3 new key-remap tests incl.
  duplicate resolution, snapshot behaviour, save migration), build +
  standalone gate pass. Physical keyboard check owed under #4/#1.

## v0.1.11 — Saved benchmark profiles (task 8.3.2.1, PERF-002)
- New pure `src/perf.js`: `sanitizeBenchmarkProfiles/Entry` (tier-valid,
  bounded, fps derived from ms when absent), immutable
  `recordBenchmarkProfile` (last measured entry per tier),
  `recommendQuality` (the previous inline step-down/up rule, extracted
  verbatim), `formatBenchmarkProfiles`.
- `runBenchmark` now records its real measurement (ms/FPS/calls at the
  target FPS) into the versioned save and appends the saved per-tier
  history to the benchmark line. No fabricated numbers — profiles only
  ever contain measured entries.
- Verified: combined `npm test` 88/88 (6 new perf tests incl. save
  migration), build + standalone gate pass. On-device FPS correlation
  remains owed under #6/#8 (9.1.1.7/9.1.1.8).

## v0.1.10 — Wheel/pedal/shifter adapters (task 7.2.2.1, INP-004)
- `src/input.js`: `classifyGamepadId` (conservative wheel-id heuristic),
  `sanitizeWheelProfile` (clamped axis/button indices + invert flags),
  `mapWheelDevice` (bounded steer/throttle/brake/handbrake/shift levels,
  axis pedals -1 rest..+1 pressed with invert, pedal/steer calibration
  reused). `InputState.pollGamepad` prefers a connected wheel-like pad
  and otherwise keeps the exact legacy standard-pad mapping; wheel
  values are pre-calibrated so `snapshot()` never double-calibrates.
- `src/save.js`: `wheelProfile` (v0.1.10 defaults = today's mapping)
  sanitised through migration; reset-save restores it too.
- Verified: combined `npm test` 82/82 (classification, clamping,
  inversion, calibration reuse, wheel-wins/edge/fallback behaviour,
  save migration), build + standalone gate pass. Physical wheel check
  owed under #4; WebHID/true torque FFB stays research under #45.

## v0.1.9 — Spatial / interior-exterior audio (task 7.4.2.1, AUD-003)
Stacked on the v0.1.8 condition/cloud increment below (same branch/PR
while GitHub write rate limits blocked PR creation).
- `src/audio.js`: pure, unit-tested mix helpers — `interiorMixForCamera`
  (hood/cockpit muffled: 650 Hz engine cutoff vs 2600 Hz chase, 3200 Hz
  cinematic), `surfaceNoiseMix` (wind from speed/off-road, separate skid
  voice from physics slip, rain scaled by interior), monotonic
  `spatialGainForDistance` with silence at 190 m, `spatialMixForSource`
  (centre pan dead ahead, signed pan by side), `rankSpatialSources`.
- WebAudio: persistent engine lowpass follows the camera with
  `setTargetAtTime` smoothing (no clicks on switch); separate wind/skid/
  rain bandpass chains; pooled positional engine voices (StereoPanner)
  for the nearest traffic cars and the active patrol car, silenced on
  pause/menu. No siren synth exists in the shipped game, so the patrol
  source is engine-only — the light bar remains visual.
- Verified: combined `npm test` 75/75 (8 new audio tests incl. a
  fake-AudioContext graph test proving hood<chase cutoff and right-side
  panning reach real nodes), build + standalone gate pass. Physical
  listen-check still owed under #1 (no browser/audio device here).

## v0.1.8 — Vehicle condition systems + cloud layer (tasks 4.9.2.1, 4.10.2.1, 3.2.2.2, 3.2.2.3, 5.3.2.3)
- `src/physics.js`: per-axle tyre temperature/wear/pressure with grip
  factors (cold/optimal/overheated bands), coolant+oil thermostat model
  (82-92 C) with overheat power derate, dirt accumulation, and a pure
  `applyImpactDamage` component model (body/suspension/steering/tyres/
  brakes/engine/cooling) whose damage derates torque, steering authority,
  braking and grip. Legacy plain-object states are lazily initialised.
- `src/main.js`: collision impacts (props + traffic) feed the damage
  model with a resolve cooldown; brake-disc emissive glow and tyre
  deformation squash are driven by physics state; dirt band + paint
  grime/roughness + nose/body damage proxy visuals; HUD condition pill
  (coolant/tyre/wear/damage). Deterministic seeded cloud layer
  (`src/clouds.js`): player-following sprites, wind drift with wrap,
  weather coverage, quality-tier density.
- Verified: combined `npm test` 67/67 (thermal convergence/derate, tyre
  heating/wear/grip curve, damage thresholds/bounds/derate, cloud
  determinism/coverage/drift-wrap), build + standalone gate pass.
  In-browser visual/drive confirmation still owed under #1 (no browser
  in the build sandbox); cockpit meshes remain in flight on #9.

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
