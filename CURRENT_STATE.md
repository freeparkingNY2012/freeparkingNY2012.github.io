# Drive America — Current State (verified, no fabrications)

## Verified in Node + headless Chromium
- Baseline restored with `npm ci`; `npm run build` ✅ (~850 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ **115/115 pass** combined suites (incl. cockpit helper, fixed-step chunking soak from PRs #336/#159, thermal/tyre/damage + cloud placement suites added v0.1.8, spatial/interior audio suite added v0.1.9, wheel-adapter suite added v0.1.10, benchmark-profile suite added v0.1.11, key-remap tests added v0.1.12, settings-preset suite added v0.1.13)
  (determinism, physics, load transfer, saves/progress, and traffic routing:
  adjacent-node shortest paths, right-hand lane offsets, sampled on-road
  routes, seeded goals, multi-turn follower completion, signal phases +
  stop-on-red/proceed-on-green, signal lamp mapping/placement) + 31 retained
  pure-core tests from `tests/*.test.mjs`.
- GitHub Pages API reported `status: built` for main `/` before this merge
  (https://freeparkingny2012.github.io/) — deployment configuration only,
  **not** in-browser playability.

## Shipped through v0.1.25 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Road/surface consistency (v0.1.24, footprint refinement in v0.1.25): `src/roadField.js` shares the rendered
11.2 m local and 21 m highway widths with physics, uses signed pavement-edge
distance at junctions, and gradient-clears roadside props. Lights retain a 3 m
shoulder plus a 6 m verge (9 m beyond pavement); signal heads retain the local
7.6 m corner layout and widen only where needed for a 1 m pavement margin.
Pure tests cover 324 signal heads and 972 lamps; the Chromium report checks
emitted light, signal, and barrier records, including barrier endpoints.
Scatter placement now uses the complete procedural footprint (including roof
overhangs and scaled vegetation) plus a 0.5 m margin, with deterministic safe
cell-centre fallbacks instead of a fixed potentially-on-road point. A measured
city building that reached the highway pavement is covered by a regression and
by the browser collider checks.

Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears, longitudinal load transfer and bounded four-corner suspension travel/damping with visible body/wheel movement, **graph-
routed traffic with district density gating, signal stop/go and highway lane changes
behaviour in urban districts **with synced visual signal heads**,
police pursuit/bust, procedural cockpit interior with live dashboard instruments and dedicated camera,
day-night + weather/rain/fog + deterministic cloud layer, 4 cameras (chase/hood/cockpit/cinematic), full menu/HUD/minimap flow,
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
- Automated Chromium/SwiftShader suite (`npm run validate:browser`, v0.1.25): pause/resume, standalone save reload, low-quality renderer settings, road-surface/roadside-clearance and scatter-collider checks, four scripted district chunk streams, natural pursuit + scripted close-range bust/R restart, and reset-save all passed with zero console errors. Report: `docs/validation/browser.json`. Three real gallery captures are refreshed by the same-artifact workflow; natural and physical-device validation remains separate.
- Still owed: natural 2-minute drive and chunk-boundary feel, garage/seed/weather natural sweep, fully natural police bust, physical gamepad/touch/device checks, perf/benchmark correlation, auto-step-down soak, and live GitHub Pages in-browser confirmation (#1–#8, #14).
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).

## Known limitations
WebGL2 required · full priority negotiation not modelled (signal compliance + highway lane changes implemented) · no post chain beyond ACES · vehicle figures are labelled gameplay archetypes, not verified factory data.

## Branch / repo coordination
- Main merged PR #66 (parallel bootstrap reconciliation, v0.1.3) at
  `60db74a` while this routing increment was in flight; this branch merges
  that reconciliation and ships routing as v0.1.4. Work branch:
  `arena/dffabef2-freeparkingny2012-github-io`. Pages deliverable: root
  `index.html`. Source: `src/`, build: `tools/`.
- Duplicate backlog issues #19–#95 from the parallel session must be
  reconciled against TASKS.md before claiming work from them (several map
  to the same leaves as #1–#16). Canonical: #1–#14 validation/features;
  #16 closed by v0.1.1; #33 completed by v0.1.4; #35 signal leaves by
  v0.1.5/v0.1.6 (lane changes/right-of-way remainder in 6.1.2.2 backlog);
  #13 calibration by v0.1.7.
  Next: NEXT_TASK.md.
