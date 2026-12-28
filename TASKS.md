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
  - 2.2.2.1 🔄 At-grade ramps integrated upstream (PR #341, tested); pure #11 prototype retained; #32 pure ring/arterial curved connectors implemented and tested in the retained World. ADR-011 blocks direct finite-World import/overlay; canonical-layout decision and shipped renderer/drive integration remain ⬜ [WRL-003]
  - 2.2.3.1 / Issue #234 ✅ Deterministic data-only interchange templates, bridge/tunnel elevation profiles, and validation in `src/world/interchanges.js` (5 focused tests; no rendering)
  - 2.2.2.2 🔄 Data-only bridge/tunnel placement and elevation implemented by #234; rendered structures and #32 shipped drive remain ⬜ [WRL-003]
- 2.3 Districts
  - 2.3.1.1 ✅ city/suburban/smalltown/rural/desert/forest/mountain [WRL-005] (tests)
- 2.4 Roadside placement
  - 2.4.1.1 ✅ Instanced buildings/houses/trees/pines/rocks/poles/lamps/barriers [WRL-006]
  - 2.4.1.2 ✅ Per-chunk colliders from same placements [WRL-009]
  - 2.4.3.1 / Issue #250 ✅ Deterministic district zoning and building footprint data in `src/world/districts.js` (5 focused tests; no rendering)
  - 2.4.4.1 / Issue #252 ✅ Deterministic weather transitions, bounded intensity, and day/night clock in `src/world/weather.js` (5 focused tests; state only)
- 2.5 Streaming
  - 2.5.1.1 ✅ 3×3 chunk window build/dispose on crossing [WRL-008]
  - 2.5.1.2 ✅ Shared groundHeight/surfaceAt for render+physics [WRL-009]
  - 2.3.3.1 / Issue #244 ✅ Seeded chunk regeneration, cache clearing, and byte-identical integration snapshots in `src/world/chunks.js` (4 focused tests)
  - 2.3.2.1 / Issue #242 ✅ DOM-free radius loading, distant release, and directional predictive policy in `src/world/streaming.js` (5 focused tests; no scene management)
- 4.2 Numerical validation
  - 4.2.2.1 / Issue #290 ✅ DOM-free telemetry snapshots, invariant checks, and real-physics regression scenarios in `src/vehicle/telemetry.js` (8 focused tests)
- 6.1 Traffic determinism
  - Seeded recycling and zero-timestep no-op fixed in `src/world/traffic.js` (3 focused tests)

## 3 Vehicles
- 3.1 Catalogue
  - 3.1.1.1 ✅ 9 vehicles: 8 estimated archetypes + 1 Ford-backed record w/ per-field provenance [VEH-001] (tests)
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
- 4.2 Suspension — 4.2.1.1 ✅ load-based pitch/roll visuals [PHY-002]; 4.2.2.1 ✅ longitudinal load transfer + driven-axle grip + per-wheel travel/damping + tyre load-sensitivity (#10, v0.2.1–v0.2.2, tested); 4.2.6.2 ✅ signed grade gravity + brake holding (#103, tested)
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
- 5.5 Advanced — 5.5.1.1 ⬜ reflections/probes prototype [VIS-007];
  - 3.3.1.1 / Issue #264 ✅ DOM-free heightfield mesh data, normals, and distance LOD in `src/render/terrain_mesh.js` (4 focused tests; no materials/shaders)
  5.5.2.1 ⬜ post chain prototype (bloom/SMAA) measured [VIS-008];
  5.5.3.1 ⬜ volumetrics evaluation [VIS-007]
- 5.6 Vegetation — 5.6.1.1 ✅ instanced flora density by tier [VIS-009]

## 6 Traffic & police
- 6.1 Traffic — 6.1.1.1 ✅ graph lane following (src/traffic.js) [WRL-010];
  6.1.1.2 ✅ spawn/recycle by radius + district density gate [WRL-013];
  6.1.2.1 ✅ grid-graph route planning + lane waypoints + follower (Issue #33, tested) [WRL-011];
  6.1.2.2 🔄 signals/right-of-way/lane changes [WRL-011] — 6.1.2.2.1 ✅ pure signal phase + 6.1.2.2.2 ✅ follower stop-on-red (v0.1.5, tested); 6.1.2.2.3 ✅ visual signal heads synced to phases (v0.1.6, tested mapping/placement); lane changes (overtake v1) ✅ (v0.2.10, tested)
- 6.2 Police — 6.2.1.1 ✅ speeding detection [WRL-012];
  6.2.1.2 ✅ pursuit steering + light bar [WRL-012];
  6.2.1.3 ✅ bust when stopped by patrol; R restart [WRL-012]

## 7 Input & audio
- 7.1 Devices — 7.1.1.1 ✅ keyboard [INP-001]; 7.1.2.1 ✅ gamepad poll [INP-002];
  7.1.3.1 ✅ touch buttons [INP-003]
- 7.2 Peripherals — 7.2.1.1 ✅ rumble adapter, labelled not-FFB [INP-005];
  12.1.1.1 ✅ WebHID torque-FFB research note / conditional exact-device gate
  (Issue #45, ADR-010; hardware/browser evidence still required);
  7.2.2.1 ⬜ wheel/pedal/shifter and any validated torque-FFB adapters [INP-004]
- 7.3 Calibration — 7.3.1.1 ✅ dead-zones + expo curves + settings sliders + save migration (v0.1.7, tested) [INP-006]; 7.3.2.1 ✅ primary keyboard remapping with sanitized lists, capture/cancel/reset UI, and save migration (17 focused tests + 183 full tests pass; browser pass owed); per-device profiles ⬜ backlog
- 7.4 Audio — 7.4.1.1 ✅ engine RPM/load synth [AUD-001];
  7.4.1.2 ✅ tyre/wind/rain/thud [AUD-002]; 7.4.2.1 🔄 camera interior/exterior mix + smoothed transitions (v0.2.5/#43, tested; manual listen owed); spatial audio ⬜ [AUD-003]

## 8 UX, saves, performance
- 8.1 Flow — 8.1.1.1 ✅ boot/menu/garage/settings/how/pause/HUD [UX-001];
  8.1.1.2 ✅ minimap [UX-003]; 8.1.2.1 ✅ six UI presets as mixable widgets (v0.1.9, #261) [UX-002]
- 8.2 Saves — 8.2.1.1 ✅ versioned settings/seed/vehicle migration [SAV-001] (tests);
  8.2.2.1 🔄 lifetime distance/top-speed/drives persisted + banked (Issue #16) [SAV-002]; garage collection/unlocks still ⬜
- 8.3 Performance — 8.3.1.1 ✅ tiers + measured auto + target FPS [PERF-001/002];
  8.3.1.2 ✅ perf overlay (FPS/ms/calls/tris) [PERF-003];
  8.3.2.1 ✅ saved benchmark profiles (v0.2.7, tested)

## 9 Validation & release hardening (NEXT — browser pass owed)
- 9.1.1.1 ⬜ Browser pass: boot→drive 2 min, zero console errors (TEST_PLAN §Manual 1–2)
- 9.1.1.2 ⬜ Chunk-crossing ×4 districts, no holes/non-finite HUD (Manual 3)
- 9.1.1.3 ⬜ Garage/settings/weather/night feature sweep (Manual 4)
- 9.1.1.4 ⬜ Police loop: speeding→pursuit→busted→R restart (Manual 5)
- 9.1.1.5 ⬜ Gamepad + touch device checks (Manual 6)
- 9.1.1.6 ⬜ Pause/save-reload/reset-save checks (Manual 7)
- 9.1.1.7 ⬜ Perf overlay vs benchmark correlation (Manual 8)
- 9.1.1.8 ⬜ Low-tier + auto-step-down sanity (Manual 9)
- 9.2.1.1 ⬜ GitHub Pages URL verification (root index.html live)
- 9.2.1.2 ⬜ Record results honestly in RELEASE_NOTES/CURRENT_STATE; bump gates

## 10 Advanced technique research (SPEC §§5/7 catalog)
- 10.1.1.1 ⬜ Per-technique: benefit → compat → prototype → measure → decide (§18)
- 10.1.1.2 ⬜ Texture/geometry streaming budgets evaluation [OPT-007]

## Merged upstream leaves (PR #342); browser/device passes remain owed
- 4.2.6.2 Slope gravity on grades [PHY-RDS] issue #103 (tests/grade.test.js) — `env.grade` is supported with legacy `surface.grade` fallback; finite env values take precedence
- 4.2.6.1 Per-corner load transfer [PHY] issue #102 (tests/wheelLoads.test.js) — grip stays axle-level
- 7.1.2.1 Manufacturer-source validation (2020 C8) [VEH-010] issue #38 — confidence 0.9, rest estimates
- 3.2.3.2 Distinct elevation regimes per road type [WRL] issue #69
- 1.2.1.3 WebGPU capability probe [VIS/OPT] issue #25 (probe/webgpu.html; ADR-009)
- 12.1.1.1 WebHID torque FFB research [INP] issue #45 — no-go, documented
- 7.4.2.1 / #43 interior audio — superseded by main v0.2.5; this branch's variant retired
- 1.2.1.4 Three.js inline-bundle — closed on GitHub (ADR-002/003) · 3.6.1.1 chunk seam — closed (shipped 2.5.1.1)
- 6.1.2.2 Signals — stop-on-red/proceed-on-green shipped; lane changes v1 merged (v0.2.10); priority right-of-way not found; issue stays open

## Parallel backlog retained from branch arena/90e6cb29 (PR #66)
Second task tree created concurrently; still-valid ready items (GitHub):
WebGPU probe #25 · three.js-vs-custom revisit #27 · framerate soak test #28 ✅ integrated (fixed-step chunking soak in tests/physics.test.mjs) ·
hamlet/interchange connectors #32 🔄 pure curved connectors complete; ADR-011 canonical-layout gate plus shipped renderer/drive owed · graph routing #33 ✅ shipped v0.1.4 (= #8 here) ·
intersection priority/lights #35 · police outcomes #36 · manufacturer-spec
validation #38 · roster expansion #40 · AA evaluation #42 (= #12 here) ·
interior audio switch #43 🔄 camera mix implemented (manual listening owed) · roster expansion #40 🔄 estimated variants tested · WebHID FFB research #45 ✅ documentation complete; exact-device implementation gated · verify script #47 ✅ local gate integrated.
Chunk streaming (their #29) is already implemented on this line — superseded.
