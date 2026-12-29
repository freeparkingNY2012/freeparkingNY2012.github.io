# Drive America — Hierarchical Task Tree

IDs: `phase.subphase.task.leaf` (≥4 levels). Status: ✅ done in v0.1.0 ·
🔄 partial base shipped · ⬜ backlog. GitHub Issues mirror the ✅/🔄 boundary
tasks + all Phase-9 validation leaves (see repo Issues; numbers recorded in
CURRENT_STATE.md). Every leaf uses TASK_TEMPLATE.md fields when claimed.

## 1 Bootstrap & toolchain
- 1.1 Spec & decisions
  - 1.1.1.1 ✅ Evaluate Godot first; reject WASM export (ADR-001) [SYS-006]
  - 1.1.1.2 ✅ Preserve SPEC.md verbatim; assign SYS/WRL/… requirement IDs [SYS-005]
  - 1.1.1.3 ✅ Write DECISIONS.md ADR-001…008
- 1.2 Build pipeline
  - 1.2.1.1 ✅ esbuild bundle three inline → single HTML [SYS-001]
  - 1.2.1.2 ✅ Standalone gate: no .wasm/external refs (`tools/check-standalone.mjs`) [SYS-002/003]
  - 1.2.1.3 ✅ Canvas-procedural textures — zero asset files [SYS-010]
  - 1.2.2.1 ✅ Root `index.html` = Pages deliverable; .gitignore dist/node_modules [SYS-004]
  1.1.10.1 ✅ RELEASE_NOTES/CURRENT_STATE/NEXT_TASK reconciled to live state (2026-12-28) [SYS-0001]
  - 1.2.2.2 🔄 Dev server (`tools/dev.mjs`, 0.0.0.0:8080) — used for preview
- 1.3 Documentation set (MASTER_PROMPT §4)
  - 1.3.1.1 ✅ TRACEABILITY / ARCHITECTURE / DECISIONS / ROADMAP / TASKS
  - 1.3.1.2 ✅ TEMPLATE / COMPATIBILITY / ASSET_MANIFEST / TEST_PLAN / QUALITY_GATES
  - 1.3.1.3 ✅ RELEASE_NOTES v0.1.0 / CURRENT_STATE / NEXT_TASK

## 2 World generation
- 2.1 Determinism & terrain
  - 2.1.1.1 ✅ mulberry32 + hash2 seeded RNG [WRL-001] (tests)
  - 2.1.2.1 ✅ Value-noise terrain, origin-flat, road-centreline flattening [WRL-004] (tests)
- 2.2 Roads
  - 2.2.1.1 ✅ 180 m grid + 720 m interstate lines, terrain-following strips [WRL-002]
  - 2.2.1.2 ✅ Procedural asphalt canvas w/ edge lines + centre dashes [WRL-007]
  - 2.2.2.1 ✅ Interchange ramps at-grade prototype (v0.2.0, #11, tested) [WRL-003]
  - 2.2.2.2 ✅ Bridges/tunnels placement rules — `src/bridges.js` deterministic segment qualification (valley → bridge deck, ridge → tunnel tube, hash-gated sparse), `bridgeDeckHeight` surface height wired into `groundHeight` in `src/main.js` so physics and ground/road meshes follow the deck; `buildChunk` adds instanced bridge piers and tunnel portal slabs, chunk-owned by segment midpoint [WRL-003]
- 2.3 Districts
  - 2.3.1.1 ✅ city/suburban/smalltown/rural/desert/forest/mountain [WRL-005] (tests)
- 2.4 Roadside placement
  - 2.4.1.1 ✅ Instanced buildings/houses/trees/pines/rocks/poles/lamps/barriers [WRL-006]
  - 2.4.1.2 ✅ Per-chunk colliders from same placements [WRL-009]
- 2.5 Streaming
  - 2.5.1.1 ✅ 3×3 chunk window build/dispose on crossing [WRL-008]
  - 2.5.1.2 ✅ Shared groundHeight/surfaceAt for render+physics [WRL-009]

## 3 Vehicles
- 3.1 Catalogue
  - 3.1.1.1 ✅ 5 archetypes w/ confidence+unverified labels [VEH-001] (tests)
  - 3.1.2.1 ⬜ Add categories only w/ sourced-data discipline (never invented-as-verified)
- 3.2 Presentation
  - 3.2.1.1 ✅ Procedural exterior mesh (body/cab/nose/glass) [VEH-002]
  - 3.2.1.2 ✅ Emissive lights + night headlight spotlight [VEH-004]
  - 3.2.1.3 ✅ Lean/pitch suspension-visual proxy [VEH-005]
  - 3.2.1.4 ✅ Steer/spin wheels [VEH-006]
  - 3.2.1.5 ✅ Paint material per vehicle [VEH-008]
  - 3.2.2.1 ✅ Interior/cockpit/dashboard: instrument mapping (PR #336 src/cockpit.js) + cockpit meshes/steering wheel/warning lamps in hood cam (v0.1.8) [VEH-003]
  - 3.2.2.2 ✅ Brake glow + tyre deformation visuals (v0.2.4, tested) [VEH-007]
  - 3.2.2.3 🔄 Dirt layering landed (v0.2.6) [VEH-009]; damage visuals under 4.10.2.1 ✅ (v0.2.8)

## 4 Dynamics
- 4.1 Mass — 4.1.1.1 ✅ spec.mass drives all forces [PHY-001]
- 4.2 Suspension — 4.2.1.1 ✅ load-based pitch/roll visuals [PHY-002]; 4.2.2.1 ✅ longitudinal load transfer + driven-axle grip + per-wheel travel/damping + tyre load-sensitivity (#10, v0.2.1–v0.2.2, tested)
- 4.3 Steering — 4.3.1.1 ✅ bicycle yaw + speed-sensitive lock [PHY-003] (tests)
- 4.4 Tyres/surfaces — 4.4.1.1 ✅ grip limit + wheelspin loss [PHY-004];
  4.4.1.2 ✅ asphalt/wet/gravel/grass/sand table [PHY-010] (tests)
- 4.5 Engine — 4.5.1.1 ✅ torque curve [PHY-005] (tests)
- 4.6 Gearbox — 4.6.1.1 ✅ auto/manual/shift/reverse [PHY-006] (tests)
- 4.7 Brakes — 4.7.1.1 ✅ force + ABS cap [PHY-007] (tests)
- 4.8 Aero — 4.8.1.1 ✅ Cd·A drag + rolling [PHY-008] (60 s test)
- 4.9 Thermal — 4.9.1.1 ✅ brakeTemp fade proxy [PHY-009]; 4.9.2.1 ✅ tyre temp/wear + engine cooling proxies, grip derate (v0.2.3, tested)
- 4.10 Collision/damage — 4.10.1.1 ✅ circle push-out + speed shed [PHY-011];
  4.10.2.1 ✅ impact damage + grip/power derate, garage repair (v0.2.8, tested) [PHY-012]
- 4.11 Numerics — 4.11.1.1 ✅ 120 Hz substep tests [PHY-013]

## 5 Rendering & environment
- 5.1 Renderer — 5.1.1.1 ✅ three WebGL2, ACES, MSAA [VIS-006]; 5.1.1.2 🔄 benchmark = live-render timing [SYS-007]
- 5.2 Materials/lighting — 5.2.1.1 ✅ standard materials + canvas maps [VIS-001];
  5.2.2.1 ✅ PCF soft shadows, tier-sized [VIS-002]
- 5.3 Environment — 5.3.1.1 ✅ sun cycle/day-night [VIS-003];
  5.3.2.1 ✅ fog tiers by weather [VIS-004]; 5.3.2.2 ✅ rain points [VIS-005]
- 5.4 Cameras — 5.4.1.1 ✅ chase/hood/cinematic [UX-001]
- 5.1.4.1 ✅ traffic LOD policy + call-site wiring — LOD module
  (src/traffic/lod.js, tiered budgets/update stagger, population cap)
  [WRL-0048, PERF-0016]; DOM-free; wired into the traffic step: culled
  agents skip simulation, reduced-fidelity agents skip lane-change /
  junction-yield work and update on their slot, spawns beyond the tier
  far cutoff are rejected; real-browser frame-time measurement recorded
  (tools/measure-frames.mjs); issue #294
- 5.5 Advanced — 5.5.1.1 ⬜ reflections/probes prototype [VIS-007];
  5.5.2.1 🔄 post chain prototype (bloom/SMAA) — `src/postfx.js` builds an `EffectComposer` (RenderPass + UnrealBloomPass + SMAAPass) from a pure per-tier plan (`postfxPlan`: high/medium on, low off); wired into `src/main.js` via `renderFrame()`, rebuilt on quality change and resize, profiling hook `window.__driveAmerica.setPostFX`. Functional in headless software WebGL (soak clean); perf measurement owed on a real GPU — software-renderer frame-time comparison is noise-dominated [VIS-008]
  5.5.3.1 ⬜ volumetrics evaluation [VIS-007]
- 5.6 Vegetation — 5.6.1.1 ✅ instanced flora density by tier [VIS-009]

## 6 Traffic & police
- 6.1 Traffic — 6.1.1.1 ✅ graph lane following (src/traffic.js) [WRL-010];
  6.1.1.2 ✅ spawn/recycle by radius + district density gate [WRL-013];
  6.1.2.1 ✅ grid-graph route planning + lane waypoints + follower (Issue #33, tested) [WRL-011];
  6.1.2.2 🔄 signals/right-of-way/lane changes [WRL-011] — 6.1.2.2.1 ✅ pure signal phase + 6.1.2.2.2 ✅ follower stop-on-red (v0.1.5, tested); 6.1.2.2.3 ✅ visual signal heads synced to phases (v0.1.6, tested mapping/placement); lane changes (overtake v1) ✅ (v0.2.10, tested); unsignalized junction right-of-way ✅ (heading-axis competitor yield + in-box blocking, box scenario test, agent-side; player HUD indication owed) — issue stays open for the HUD/guidance half
- 6.2 Police — 6.2.1.1 ✅ speeding detection [WRL-012];
  6.2.1.2 ✅ pursuit steering + light bar [WRL-012];
  6.2.1.3 ✅ bust when stopped by patrol; R restart [WRL-012]

## 7 Input & audio
- 7.1 Devices — 7.1.1.1 ✅ keyboard [INP-001]; 7.1.2.1 ✅ gamepad poll [INP-002];
  7.1.3.1 ✅ touch buttons [INP-003]
- 7.2 Peripherals — 7.2.1.1 ✅ rumble adapter, labelled not-FFB [INP-005];
  7.2.2.1 ⬜ wheel/pedal/shifter adapters where APIs allow [INP-004]
  7.2.1.2 🔄 roster expansion [VEH] — shipped game catalogue + American
  half-ton pickup (this branch, tested); ADR-005 `src/js` roster + Ranger
  (mid-size truck), Charger 1969 (classic muscle), Outback-class AWD wagon
  (this branch, schema tests green); procedural body variants remain ⬜
- 7.3 Calibration — 7.3.1.1 ✅ dead-zones + expo curves + settings sliders + save migration (v0.1.7, tested) [INP-006]; primary key bindings v1 ✅ this branch (rebind capture UI, tested); per-device profiles ⬜ backlog
- 7.4 Audio — 7.4.1.1 ✅ engine RPM/load synth [AUD-001];
  7.4.1.2 ✅ tyre/wind/rain/thud [AUD-002]; 7.4.2.1 ✅ spatial/interior-exterior mix by camera (v0.2.5, tested) [AUD-003]

## 8 UX, saves, performance
- 8.1 Flow — 8.1.1.1 ✅ boot/menu/garage/settings/how/pause/HUD [UX-001];
  8.1.1.2 ✅ minimap [UX-003]; 8.1.2.1 ✅ six UI presets as mixable widgets (v0.1.9, #261) [UX-002]
- 8.2 Saves — 8.2.1.1 ✅ versioned settings/seed/vehicle migration [SAV-001] (tests);
  8.2.2.1 🔄 lifetime distance/top-speed/drives persisted + banked (Issue #16) [SAV-002]; garage collection/unlocks still ⬜
- 8.3 Performance — 8.3.1.1 ✅ tiers + measured auto + target FPS [PERF-001/002];
  8.3.1.2 ✅ perf overlay (FPS/ms/calls/tris) [PERF-003];
  8.3.2.1 ✅ saved benchmark profiles (v0.2.7, tested)

## 9 Validation & release hardening (NEXT — browser pass owed)
- 9.1.1.1 🔄 Browser pass: boot→drive 2 min, zero console errors — headless
  drive soak (tools/drive-soak.mjs, `npm run soak`) drives the real game for
  2 min wall-clock: zero page/console errors, finite player + HUD values.
  Human interactive pass still owed (TEST_PLAN §Manual 1–2).
- 9.1.1.2 ⬜ Chunk-crossing ×4 districts, no holes/non-finite HUD (Manual 3)
  — headless soak evidence limited to one district (software renderer ~2 fps
  caps travel distance); interactive multi-district pass still owed.
- 9.1.1.3 ⬜ Garage/settings/weather/night feature sweep (Manual 4)
- 9.1.1.4 ⬜ Police loop: speeding→pursuit→busted→R restart (Manual 5)
- 9.1.1.5 ⬜ Gamepad + touch device checks (Manual 6)
- 9.1.1.6 ⬜ Pause/save-reload/reset-save checks (Manual 7)
- 9.1.1.7 ⬜ Perf overlay vs benchmark correlation (Manual 8)
- 9.1.1.8 ⬜ Low-tier + auto-step-down sanity (Manual 9)
- 9.2.1.1 ⬜ GitHub Pages URL verification (root index.html live)
  8.2.1.1 ✅ full regression gate — `npm run verify` (+ CI); failure semantics verified; QUALITY_GATES.md [TST-0001, SYS-0001..3]
  5.1.3.1 ✅ intersection control/right-of-way — src/traffic/intersections.js
  (policy + tests) WIRED: resolveJunctionRightOfWay derives approachId/turn
  from route nodes and arbitrates priority via the control resolver
  (arrival order, right-hand rule, anti-deadlock waiver); reconciled with
  the v1 junctionYieldAgent conflict detection in advanceRouteFollower
  [WRL-0039/0040]
  5.2.1.1 ✅ police patrol behavior — src/traffic/police.js (policy + tests)
  WIRED: ambient patrol cruisers spawn on the road graph, route and drive
  like traffic, obey signals/yield/LOD, collide gently with the player;
  pool of 2 in driving + menu backdrop [WRL-0046/0047] — issue #295
  5.2.2.1 ✅ pursuit interaction — src/traffic/pursuit.js (state machine +
  termination) WIRED: inline speeding/bust block replaced by the policy
  machine; engage on alert, bust/escape transitions drive HUD + interceptor
  [WRL-0048/0049] — issue #296
  8.2.3.1 ✅ known-limitations registry — LIMITATIONS.md; traceability files reference it [SYS-0008]
  8.1.2.1 ✅ Pages deployment check — DEPLOYMENT.md + live markup fetch 2026-12-28
  (served; browser pass owed #1) [SYS-0004]
- 9.2.1.2 ⬜ Record results honestly in RELEASE_NOTES/CURRENT_STATE; bump gates

## 10 Advanced technique research (SPEC §§5/7 catalog)
- 10.1.1.1 ⬜ Per-technique: benefit → compat → prototype → measure → decide (§18)
- 10.1.1.2 ⬜ Texture/geometry streaming budgets evaluation [OPT-007]

## In-flight on branch arena/f03ee632 (pending merge + browser pass)
- 4.2.6.2 Slope gravity on grades [PHY-RDS] issue #103 (tests/grade.test.js) — grade flows via env.grade (main's env pattern adopted)
- 4.2.6.1 Per-corner load transfer [PHY] issue #102 (tests/wheelLoads.test.js) — grip stays axle-level
- 7.1.2.1 Manufacturer-source validation (2020 C8) [VEH-010] issue #38 — confidence 0.9, rest estimates
- 3.2.3.2 Distinct elevation regimes per road type [WRL] issue #69
- 1.2.1.3 WebGPU capability probe [VIS/OPT] issue #25 (probe/webgpu.html; ADR-009)
- 12.1.1.1 WebHID torque FFB research [INP] issue #45 — no-go, documented
- 7.4.2.1 / #43 interior audio — superseded by main v0.2.5; this branch's variant retired
- 1.2.1.4 Three.js inline-bundle — closed on GitHub (ADR-002/003) · 3.6.1.1 chunk seam — closed (shipped 2.5.1.1)
- 6.1.2.2 Signals — stop-on-red/proceed-on-green shipped; lane changes v1 merged (v0.2.10); unsignalized junction right-of-way implemented (agent-side, this branch, tested) — issue stays open for player-facing indication

## Parallel backlog retained from branch arena/90e6cb29 (PR #66)
Second task tree created concurrently; still-valid ready items (GitHub):
WebGPU probe #25 · three.js-vs-custom revisit #27 · framerate soak test #28 ✅ integrated (fixed-step chunking soak in tests/physics.test.mjs) ·
hamlet/interchange connectors #32 · graph routing #33 ✅ shipped v0.1.4 (= #8 here) ·
intersection priority/lights #35 · police outcomes #36 · manufacturer-spec
validation #38 · roster expansion #40 · AA evaluation #42 (= #12 here) ·
interior audio switch #43 · WebHID FFB research #45 · verify script #47.
Chunk streaming (their #29) is already implemented on this line — superseded.
