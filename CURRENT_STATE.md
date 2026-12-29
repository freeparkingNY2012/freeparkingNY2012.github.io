# Drive America — Current State (verified, no fabrications)

## Verified in this Node sandbox (no browser available here)
- Baseline restored with `npm ci`; `npm run build` ✅ (~805 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ **107/107 pass** combined suites (incl. cockpit helper, fixed-step chunking soak from PRs #336/#159, thermal/tyre/damage + cloud placement suites added v0.1.8, spatial/interior audio suite added v0.1.9, wheel-adapter suite added v0.1.10, benchmark-profile suite added v0.1.11, key-remap tests added v0.1.12, settings-preset suite added v0.1.13)
  (determinism, physics, load transfer, saves/progress, and traffic routing:
  adjacent-node shortest paths, right-hand lane offsets, sampled on-road
  routes, seeded goals, multi-turn follower completion, signal phases +
  stop-on-red/proceed-on-green, signal lamp mapping/placement) + 31 retained
  pure-core tests from `tests/*.test.mjs`.
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.1.22 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears, longitudinal load transfer and bounded four-corner suspension travel/damping with visible body/wheel movement, **graph-
routed traffic with district density gating, signal stop/go and highway lane changes
behaviour in urban districts **with synced visual signal heads**,
police pursuit/bust, procedural cockpit interior with live dashboard instruments and dedicated camera,
day-night + weather/rain/fog + deterministic cloud layer, 3 cameras, full menu/HUD/minimap flow,
vehicle condition model (coolant/oil thermostat + overheat derate, per-axle tyre temp/wear/pressure, brake fade/glow, impact damage with handling modifiers, dirt accumulation + HUD condition pill),
keyboard/gamepad(rumble, calibrated)/touch input + Gamepad-API racing-wheel adapters (profile-mapped steer/pedals/shifter edges, sanitised in save; no WebHID/torque-FFB, see #45), procedural spatial WebAudio (camera-dependent interior/exterior engine/noise mix, skid voice from slip state, pooled positional traffic/patrol engine voices — no siren synth exists, patrol source is engine-only; light bar stays visual),

versioned
localStorage save with finite numeric migration, per-device gamepad calibration profiles, lifetime progress, quality tiers + measured-FPS
auto mode + real-render benchmark with saved per-tier profiles.
Retained alongside the shipped game: the parallel branch's tested pure-core
library `src/js/{rng,math3d,vehicles,world,physics,traffic,save}.js`, the
generated 1,669-row `REQUIREMENT_TRACEABILITY_FULL.md`, and CI workflow
(from PR #66 reconciliation on main). The shipped renderer/game remains the
three.js line in `src/*.js`; consolidating the two pure cores is future work.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Software-WebGL browser smoke (#1 partial): boot, menu, free drive, visible road surfaces, zero console errors (v0.1.17). Three real gallery captures (city, cockpit, storm/night) generated from the standalone build with zero console/page errors (v0.1.21). Full real-browser/device play pass (#1–#6, #14): visuals, console errors,
  gamepad, touch, chunk-crossing feel, low-end performance.
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).

## Known limitations
WebGL2 required · full priority
negotiation not modelled (signal compliance + highway lane changes implemented) ·
no post chain beyond ACES · suspension
vehicle figures are labelled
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
