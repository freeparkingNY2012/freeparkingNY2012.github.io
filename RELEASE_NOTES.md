# Drive America — Release Notes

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


## Unreleased (branch arena/f03ee632) — Slope gravity on grades (PHY-RDS, #103)

- `stepVehicle` accepts an optional road grade (rise/run, + uphill, clamped
  ±0.35, NaN treated as flat): slope force m·g·grade always acts downhill;
  brake/handbrake hold from standstill; uphill slopes shift static load off
  the front axle. Player car in main.js samples terrain 2.5 m ahead/behind
  along heading to feed it (roads follow the terrain heightfield).
- tests/grade.test.js: up/downhill acceleration asymmetry, creep vs hold,
  load shift, clamp/NaN safety. Combined suites 68/68; build + gate pass.
- **Browser pass still owed under #1.**

## Unreleased (branch arena/f03ee632) — Interior/exterior acoustic switch (AUD-003, #43)

- GameAudio routes the engine synth through a cabin lowpass: interior
  (hood/cockpit camera) ≈ 750 Hz muffle with reduced load gain and trimmed
  wind; exterior (chase/cinematic) opens to ≈ 5.2 kHz with a wind boost.
  Camera-driven from main.js `audio.update({ interior })`.
- No audio assets added; procedural WebAudio unchanged otherwise. Build +
  standalone gate pass; 68/68 Node tests. **Listening verification owed
  under #1 (no speakers/GPU in sandbox).**

## Unreleased (branch arena/f03ee632) — Supercar roster entry → 2020 C8 manufacturer-sourced (VEH-004, #38)

- 'supercar-rwd' is now the 2020 Chevrolet Corvette Stingray (C8): mass
  1,527 kg (dry), weightFront 0.394 (60.6% rear), 369 kW/495 hp, 637 Nm,
  redline 6,600 rpm, dims 4.63×1.93×1.23 m, wheelbase 2.72 m — sourced from
  MotorTrend / Car and Driver / Road & Track (URLs in vehicles.js
  `sources`). Aero/gearing/final-drive/brakes/grip remain labelled gameplay
  estimates; entry confidence 0.9 (not 1.0) to reflect that honestly.
- tests unchanged (68/68): core catalogue test still passes (<1 confidence).

## Unreleased (branch arena/f03ee632) — Per-corner load transfer (PHY-TIR, #102)

- `createVehicleState` exposes `wheelLoads {fl,fr,rl,rr}` (fractions of total
  weight, sum 1). `stepVehicle` fills them per substep: static axle split
  (shifted by longitudinal transfer and now road grade) plus lateral
  transfer from yawRate·speed (track estimated from body width; clamped and
  renormalized). Corner loads exposed for the renderer/tire model.
- tests/wheelLoads.test.js: static split, sum-to-1 under sustained cornering,
  outside>inside + turn-direction mirror, accel-rear/brake-front shift,
  clamp/finiteness — 5 tests. Combined suites 73/73; build + gate pass.
- **Grip still keyed to axle-level loads by design (conservative v1); feeding
  per-wheel loads into the tire limit is future work.** Browser pass owed #1.

## Unreleased (branch arena/f03ee632) — Distinct elevation regimes per road type (WRL, #69)

- `roadCenterElevation()` in main.js: interstate lines (every 720 m) follow a
  long-wavelength (scale 0.0045), lower-amplitude (x0.75) profile instead of
  the raw rolling base noise; ordinary 180 m grid roads keep the base
  terrain. Pure function of (line, coordinate, seed) — renderer and physics
  agree. Origin flatten unchanged. Browser ride pass owed under #1.

## Unreleased (branch arena/f03ee632) — WebGPU probe (dev-only) + ADR-009 (VIS, #25)

- probe/webgpu.html: standalone diagnostic — feature-detects navigator.gpu,
  acquires adapter/device, logs adapter info/features/limits, submits one
  triangle, or cleanly reports unsupported with the reason. Not imported by
  the game bundle; no network refs.
- ADR-009 (DECISIONS.md): WebGL2 remains the baseline renderer; no runtime
  WebGPU numbers claimed (no browser in sandbox); go/no-go explicitly gated
  on a real-browser probe run (#25 / #1).
- tests/webgpuProbe.test.js: static checks (probe guarded, self-contained,
  ADR present). Combined suites 75/75.

## Unreleased (branch arena/f03ee632) — WebHID FFB research note (task 12.1.1.1, #45)

- RESEARCH_WEBHID_FFB.md: no-go for shipping torque FFB. WebHID is
  Chrome/Edge-only, speaks vendor HID protocols (no platform FFB API), cannot
  do USB control transfers (Thrustmaster start-up mode unreachable), Windows
  Chrome scrambles array usages (needs dynamic descriptor parsing), and real
  projects (LibreCorsa, Open Grid Racing) ship it only behind strict safety
  invariants and with per-device gaps. Sources cited. ADR-008 stands (rumble
  ≠ FFB); revisit criteria recorded. Real-wheel testing owed by whoever
  attempts it (no hardware/browser in sandbox — nothing claimed).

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
