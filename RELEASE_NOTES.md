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

## v0.2.27 — Geometry road details and distance culling (3.4.2.1, Issue #270)
- Added DOM-free `src/roadDetails.js` for deterministic roadside sign and
  highway-barrier placements, road-facing orientation, ramp/intersection
  clearance, chunk/road ownership, and quality/distance LOD selection.
- Replaced texture-only road lines with geometry markings for straight roads
  and curved ramps. Markings use the shipped road half-widths and `LANE_OFFSET`,
  retain dash phase across chunk seams, leave intersection clearance, and share
  the road ribbon sampler for terrain/bridge-conforming heights.
- Wired procedural speed/warning signs and roadside guardrails into the shipped
  chunk renderer with instanced boards/posts/barriers, axis-aware heights,
  chunk ownership, road-owner loaded-chunk checks, distance culling, and the
  existing chunk disposal path. No routing or signal policy changes were made.
- Added placement, seam, determinism, lane-alignment, dash-phase, winding,
  shared-height, barrier, chunk-lifetime, LOD, invalid-input, and shipped-wiring tests. Suite
  **161/161**; build and standalone gate pass. Measured output: HTML **906,289
  bytes** (gzip **244,012**), inline JS **888,315 bytes** (gzip **238,526**).
- Browser placement/orientation/seam/culling and FPS validation remain owed;
  the unshipped `src/render/road_details.js` schema is not claimed as wired.

## v0.2.26 — Known-limitations registry (8.2.3.1, Issue #335)
- Added `LIMITATIONS.md` covering deferred/platform-limited/partial/rejected
  requirements with rationale and revisit evidence, plus a separate
  validation-owed section for completed/prototyped features.
- Linked the registry from `REQUIREMENT_TRACEABILITY.md` and added cross-check
  tests for required IDs, rationale/reference fields, and the parallel-line
  boundary. Suite **145/145**; build and standalone gate pass. No browser or
  hardware result is inferred from the registry.

## v0.2.25 — Distance/density traffic LOD (5.1.4.1, Issue #294)
- Added DOM-free `src/trafficLod.js` with high/medium/low population caps,
  near/far fidelity profiles, deterministic nearest-entity selection, and a
  tested frame-time accumulator with capped catch-up.
- Wired the shipped traffic loop to reduced distant update/transform cadence
  and quality/density pool budgets. Geometry, materials, routing, and signals
  are unchanged; inactive pool entries remain reusable (ADR-014).
- Added policy, cadence, budget, selection, and shipped-wiring tests. Suite
  **143/143**, build + standalone gate pass. Measured output: HTML **894,211
  bytes** (gzip **239,597**), inline JS **876,237 bytes** (gzip **234,086**).
  Browser pop-in/FPS validation remains owed. #32 is reconciled as a retained
  parallel-world graph task; shipped #11 curved ramps are not duplicated.

## v0.2.24 — One-shot police outcomes and cooldown (6.3.1.2, Issue #36)
- Added pure `src/policeOutcomes.js`: pursue → stopped → outcome → cooldown,
  with a 1.6 s close/slow stop, first-warning/later-ticket accounting, and an
  8 s cooldown. Outcomes cannot duplicate for one stop; driving off or escape
  re-arms through cooldown, while cancelling a stop records nothing.
- Wired the existing police physics and speeding trigger to the state machine,
  HUD pursuit/pull-over/warning/ticket messages, and R restart. The old
  terminal-only bust path is replaced for these outcomes (ADR-013).
- Persisted sanitized warning/ticket/outcome counters and `lastOutcome` in the
  existing save schema without a version bump; active timers remain
  session-local. Added transition, migration, and shipped-wiring tests.
  Suite **138/138**, build + standalone gate pass; measured output: HTML
  **892,427 bytes** (gzip **238,982**), inline JS **874,453 bytes** (gzip
  **233,475**). Manual browser scenario remains owed.

## v0.2.23 — Field-scoped manufacturer vehicle provenance (7.1.2.1, Issue #38)
- Converted only the stable `muscle-rwd` entry to the cited 2024 Ford Mustang
  GT Fastback manual record. Ford’s EU technical specification (accessed
  2026-12-28) supplies the documented mass, power/torque, manual gearing,
  final-drive option, dimensions, wheelbase, and RWD layout (ADR-012).
- Added per-field `sourceFields`/`estimatedFields`, source URL/access date,
  trim and adaptation notes, and garage provenance text. The entry-level
  confidence is explicitly scoped to sourced fields; the other seven vehicles
  remain estimated and no manufacturer media/badge assets are copied.
- Added provenance tests plus a sourced-Mustang physics smoke test. Suite
  **132/132**; build and standalone gate pass. Measured output: HTML **888,220
  bytes** (gzip **237,571**), inline JS **870,321 bytes** (gzip **232,102**).
  Real-browser garage verification remains owed; unsupported handling values
  are not claimed as factory data.

## v0.2.22 — WebHID torque-FFB research + read-only probe (12.1.1.1, Issue #45)
- Added primary-source research in ADR-011 (WHATWG WebHID, Chrome developer
  documentation, MDN, and W3C Gamepad; accessed 2026-12-28). Decision:
  **no-go for shipping torque FFB** without a vendor-specific protocol,
  explicit consent, safe bounded commands, and real hardware/browser evidence.
  Standard Gamepad vibration remains rumble only.
- Added dev-only `tools/webhid-probe.html` + `tools/webhid-probe.js`: explicit
  `?run=1`, read-only `getDevices()` metadata inspection for already-granted
  devices, nested report-ID summaries, and clean unsupported/error reports.
  It has no device picker and no output/feature-report calls. Added safety and
  sanitization tests; suite **129/129**, game build + standalone gate pass.
- No hardware test or torque-capability claim is made. The probe page is
  served by the dev server (HTTP 200); the shipped game bundle is unchanged.

## v0.2.21 — Reproducible inline-bundle feasibility measurement (1.2.1.4, Issue #27)
- Added `tools/measure-bundle.mjs` and `npm run measure:bundle`: builds the
  real artifact (or uses `--no-build`), extracts its inline script, and
  reports exact UTF-8 and gzip byte sizes plus `index.html`/`dist` equality.
- Measured v0.2.21 output: HTML **886,734 bytes** (gzip **236,808**), inline
  JS **868,835 bytes** (gzip **231,338**). Added measurement-helper tests;
  suite **126/126**, build + standalone gate pass.
- ADR-010 keeps the inline three.js renderer for the current instancing,
  shadows, custom-shader, and post-processing feature set. The historical
  `4053a29` renderer also imports three, so no custom-WebGL2 size is claimed;
  browser load cost and a valid custom-renderer comparison remain pending.

## v0.2.20 — Dev-only WebGPU capability probe (1.2.1.3.1, Issue #25)
- Added `tools/webgpu-probe.html` + `tools/webgpu-probe.js`: explicit
  `?run=1` gating, adapter/device detection, selected limits, preferred
  canvas format, clean unsupported/error reporting, and a one-triangle
  WebGPU submission. The probe is not imported by the game bundle.
- Added pure flag/report sanitization and shader-contract tests; suite
  **124/124**, game build + standalone gate pass (about 866 KiB). The dev
  server serves the probe page with HTTP 200.
- ADR-009 keeps WebGL2 as the baseline and records that real-browser
  adapter/limits/triangle evidence and the go/no-go decision are still
  pending. No WebGPU support or performance claim is made from Node.

## v0.2.19 — Smooth interior/exterior acoustic transitions (10.1.1.3, Issue #43)
- Added pure `approachInterior` exponential smoothing in `src/audio.js`:
  bounded, monotonic, frame-rate-independent, and safe for invalid/zero/negative
  dt. `GameAudio` now keeps a smoothed interior factor and advances it using
  the actual frame `dt` from `src/main.js`.
- Existing hood/chase/cinematic mapping and `audioMix` ratios are unchanged;
  engine filter, engine gain, wind, and rain still use WebAudio
  `setTargetAtTime`. This is a transition implementation, not spatialization.
- Added transition edge-case/frame-rate tests and a GameAudio state regression
  check. Suite **121/121**; build + standalone gate pass. Bundle remains about
  866 KiB (about 0.3 KiB larger than v0.2.18).
- Manual listening for audible difference and absence of clicks/pops, plus
  console checks, remain owed in a real browser under #1/#6; no audible
  validation is claimed from Node.

## v0.2.18 — Roster expansion: pickup, classic muscle, wagon (7.2.1.2, Issue #40)
- Added three shipped archetypes: `full-size-pickup`, `classic-muscle`, and
  `wagon-suv`. All eight entries remain `confidence: 0.35` and explicitly
  labelled as stylised, unverified gameplay data; no manufacturer-spec
  confidence upgrade is claimed (#38 remains separate).
- `buildCarMesh` now supports cheap `bodyStyle` variants: an open pickup
  bed with a forward cab, a classic-muscle hood scoop/supported spoiler,
  and an extended wagon roof with rails. Existing vehicle geometry is
  unchanged; variants reuse the existing geometry/material lifecycle.
- Added shipped-catalogue schema/provenance tests and a four-second
  `stepVehicle` smoke drive for every new entry; preserved the original
  five-car regression assertions. Suite **120/120**; build + standalone
  gate pass. Bundle is about 866 KiB (about 2 KiB larger than v0.2.17).
- No new unlock thresholds were invented: catalogue ids without an
  explicit requirement retain the existing fail-open behavior. Browser
  garage/drive and draw-call checks remain owed under #1/#6.

## v0.2.17 — Opt-in post-processing prototype (5.5.2.1 remainder, Issue #12)
- Added a settings-gated EffectComposer chain: RenderPass + OutputPass,
  custom vignette/grain ShaderPass, and optional FXAA. Modes are `off`
  (default), `soft`, and `full`; `postFx` is persisted and sanitized by
  save migration. The off path still calls the plain renderer directly.
- Composer construction/render failures permanently fall back to the plain
  renderer for the session. Mode switches dispose old passes/render targets;
  resize and quality-tier changes synchronize composer size/pixel ratio.
- Pure `src/postfx.js` helpers and shader contract tests cover mode
  sanitization, pass ordering, and save fallback. Suite **118/118**;
  build + standalone gate pass. Bundle is about 864 KiB (about 18 KiB
  larger than v0.2.16), with three.js addons bundled inline.
- This is a prototype, not completion of the broader bloom/SMAA/TAA visual
  specification. Real-browser visual quality, console, and FPS measurement
  remain owed under #1/#6; no browser numbers are claimed here.

## v0.2.16 — Per-device input profiles (task 7.3 remainder, Issue #254)
- Named input profiles (max 6), each bundling its own calibration +
  keyboard bindings: pure `src/inputProfiles.js` (sanitize/upsert/
  setActive/remove with last-profile and cap rules), persisted as
  `settings.inputProfiles`.
- Migration is lossless: legacy inputCalibration/keymap seed the Default
  profile; the active profile re-syncs the legacy fields, so existing
  saves and consumers behave identically.
- Settings UI: profile selector + New (copies active) + Delete (last
  profile protected); sliders/Rebind edit the active profile; switching
  applies instantly. Tests: sanitize/caps/dedupe, upsert/remove edges,
  immutability, legacy-seed + idempotent round-trip. Suite 116/116.

## v0.2.15 — Module-line reconciliation (Phase 10 integrity, no behaviour change)
- Inventory in CURRENT_STATE.md: 17 imported feature/helper modules plus
  the entrypoint (18 files total) vs 26 unshipped parallel-line files, each
  now carrying an UNSHIPPED header banner.
- Guard test walks the bundle import graph and fails if any parallel
  module (src/js/, src/core/, src/render/, src/ui/, src/vehicle/,
  src/world/, src/audio/, src/input/) is ever pulled into the shipped
  bundle. Proven both ways (temp parallel import -> red; reverted).
- No runtime behaviour change; bundle content identical apart from the
  version string.

## v0.2.14 — Garage unlocks (task 8.2.2.1 remainder, Issue #16)
- Vehicle collection gated on lifetime progress: muscle after 1 drive,
  hot hatch at 5 lifetime miles, supercar at 110 mph lifetime top speed,
  patrol SUV at 25 lifetime miles. Daily sedan always available.
- Pure `src/unlocks.js` (status/fraction/label/fallback); garage shows
  🔒 requirement + progress and refuses locked selections; boot and
  setVehicle fall back to the first unlocked vehicle. No save change.
- Tests: thresholds at/below/above, fraction clamp, garbage progress,
  unknown-id fail-open. Suite 112/112; build + gate pass.

## v0.2.13 — Highway bridges v1 (task 2.2.2.2 bridges half, Issue #32)
- Grade separation at 720 m highway crossings: one through-highway (axis
  chosen deterministically per crossing+seed) passes over the other on a
  bridge deck (5.5 m, cosine profile, zero at span ends).
- Axis-aware heights: road ribbons use their own axis, vehicle ground
  blends axes by heading, underpass stays at grade; piers (instanced,
  chunk-owned, collidable) support the span where elevation matters.
- Ramps/merges stay at grade outside the span. Tunnels still deferred.
- Tests: axis determinism/distribution, centre peak, monotonic profile,
  corridor feather, underpass zero. Suite 110/110; build + gate pass.
  Visual check owed #1.

## v0.2.12 — Intersection priority (task 6.1.2.2 remainder, Issue #35)
- Right-of-way at intersection boxes in the traffic follower beyond stop
  lines: `priorityConflict` — committed agents (well past the line) never
  yield; a crossing rival inside the box owns it; both approaching, the
  closer to its stop line goes first (ties by agents-array index);
  same-axis and stopped-at-line rivals claim nothing.
- Follower holds at the line with the same braking cap as signals and
  fails open after 12 s of close-range holding (anti-deadlock).
  Found+fixed during testing: a yielding agent creeping on braking
  inertia must not flip to committed at the line.
- Tests: helper rules, never-share-the-box integration, both-clear,
  fail-open timing. Combined suite 108/108; build + gate pass.

## v0.2.11 — Key remapping v1 (task 7.3.2.1, Issue #254 remap half)
- Remappable primary keyboard bindings (accelerate/brake/steer/handbrake):
  `sanitizeKeymap` (valid codes, dedupe, cap 3/action, first-action-wins
  conflicts, per-action default fallback), `rebindPrimary` (prepend +
  steal-from-others), `keyLabel`; `InputState.setKeymap` consumed by
  snapshot/attach/gamepad handbrake logic. Defaults reproduce the old
  WASD/arrows/Space behaviour exactly.
- Persisted as `settings.keymap` (save migration sanitizes; hostile saves
  handled). Settings UI: per-action row with current bindings, Rebind
  capture (next keydown, Esc cancels), Reset bindings.
- Reverse (R) and gear keys stay fixed in v1; per-device profiles deferred.
- Combined suite 104/104; build + standalone gate pass. Physical-keyboard
  feel check owed under #1/#4.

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
