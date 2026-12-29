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
  - 1.3.1.4 ✅ README gameplay gallery + artifact-freshness workflow (v0.1.21)

## 2 World generation
- 2.1 Determinism & terrain
  - 2.1.1.1 ✅ mulberry32 + hash2 seeded RNG [WRL-001] (tests)
  - 2.1.2.1 ✅ Value-noise terrain, origin-flat, road-centreline flattening [WRL-004] (tests)
- 2.2 Roads
  - 2.2.1.1 ✅ 180 m grid + 720 m interstate lines, terrain-following strips [WRL-002]
  - 2.2.1.2 ✅ Procedural asphalt canvas w/ edge lines + centre dashes [WRL-007]; v0.1.17 fixed vertical-strip upward winding + highway barrier placement, verified in software WebGL
  - 2.2.2.1 ⬜ Interchange ramps (prototype, measure) [WRL-003]
  - 2.2.2.2 ⬜ Bridges/tunnels placement rules [WRL-003]
- 2.3 Districts
  - 2.3.1.1 ✅ city/suburban/smalltown/rural/desert/forest/mountain [WRL-005] (tests)
- 2.4 Roadside placement
  - 2.4.1.1 ✅ Instanced buildings/houses/trees/pines/rocks/poles/lamps/barriers [WRL-006]; v0.1.25 adds grid-distance-field surface widths, gradient/footprint clearance, and wide-junction signal offsets (tests + Chromium)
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
  - 3.2.2.1 ✅ Procedural cockpit shell, steering wheel, live dash gauges/gear/brake indicators + dedicated camera [VEH-003] (v0.1.19, browser smoke)
  - 3.2.2.2 ✅ Brake glow + tyre deformation visuals [VEH-007] (v0.1.8: emissive brake discs by brakeTemp, defG squash by slip/load/damage in syncCarMesh)
  - 3.2.2.3 ✅ Dirt/damage surface layering [VEH-009] (v0.1.8: dirt band opacity + paint grime/roughness + nose/body damage proxy from physics condition state)

## 4 Dynamics
- 4.1 Mass — 4.1.1.1 ✅ spec.mass drives all forces [PHY-001]
- 4.2 Suspension — 4.2.1.1 ✅ load-based pitch + four-corner body/roll visuals [PHY-002]; 4.2.2.1 ✅ longitudinal load transfer + driven-axle grip + bounded spring/damper travel (#10, tested, v0.1.18)
- 4.3 Steering — 4.3.1.1 ✅ bicycle yaw + speed-sensitive lock [PHY-003] (tests)
- 4.4 Tyres/surfaces — 4.4.1.1 ✅ grip limit + wheelspin loss [PHY-004];
  4.4.1.2 ✅ asphalt/wet/gravel/grass/sand table [PHY-010] (tests)
- 4.5 Engine — 4.5.1.1 ✅ torque curve [PHY-005] (tests)
- 4.6 Gearbox — 4.6.1.1 ✅ auto/manual/shift/reverse [PHY-006] (tests)
- 4.7 Brakes — 4.7.1.1 ✅ force + ABS cap [PHY-007] (tests)
- 4.8 Aero — 4.8.1.1 ✅ Cd·A drag + rolling [PHY-008] (60 s test)
- 4.9 Thermal — 4.9.1.1 ✅ brakeTemp fade + coolant/oil thermostat model with overheat derate [PHY-009] (v0.1.8, tested); 4.9.2.1 ✅ tyre temp/wear/pressure per axle + engine cooling [PHY-009] (v0.1.8, tested)
- 4.10 Collision/damage — 4.10.1.1 ✅ circle push-out + speed shed [PHY-011];
  4.10.2.1 ✅ damage/failures: impact-energy accumulation + handling/performance modifiers [PHY-012] (v0.1.8, tested; debris/detached components remain future non-goals)
- 4.11 Numerics — 4.11.1.1 ✅ 120 Hz substep tests [PHY-013]

## 5 Rendering & environment
- 5.1 Renderer — 5.1.1.1 ✅ three WebGL2, ACES, MSAA [VIS-006]; 5.1.1.2 🔄 benchmark = live-render timing [SYS-007]
- 5.2 Materials/lighting — 5.2.1.1 ✅ standard materials + canvas maps [VIS-001];
  5.2.2.1 ✅ PCF soft shadows, tier-sized [VIS-002]
- 5.3 Environment — 5.3.1.1 ✅ sun cycle/day-night [VIS-003];
  5.3.2.1 ✅ fog tiers by weather [VIS-004]; 5.3.2.2 ✅ rain points [VIS-005]; 5.3.2.3 ✅ deterministic cloud layer (seeded sprites, wind drift, weather coverage) [VIS-004] (v0.1.8, placement tests)
- 5.4 Cameras — 5.4.1.1 ✅ chase/hood/cockpit/cinematic [UX-001] (cockpit added v0.1.19)
- 5.5 Advanced — 5.5.1.1 ⬜ reflections/probes prototype [VIS-007];
  5.5.2.1 ⬜ post chain prototype (bloom/SMAA) measured [VIS-008];
  5.5.3.1 ⬜ volumetrics evaluation [VIS-007]
- 5.6 Vegetation — 5.6.1.1 ✅ instanced flora density by tier [VIS-009]

## 6 Traffic & police
- 6.1 Traffic — 6.1.1.1 ✅ graph lane following (src/traffic.js) [WRL-010];
  6.1.1.2 ✅ spawn/recycle by radius + district density gate [WRL-013];
  6.1.2.1 ✅ grid-graph route planning + lane waypoints + follower (Issue #33, tested) [WRL-011];
  6.1.2.2 🔄 signals/right-of-way/lane changes [WRL-011] — 6.1.2.2.1 ✅ pure signal phase + 6.1.2.2.2 ✅ follower stop-on-red (v0.1.5, tested); 6.1.2.2.3 ✅ visual signal heads synced to phases (v0.1.6, tested mapping/placement); lane changes ✅ runtime highway overtaking/return with gap + intersection checks (v0.1.20, tested)
- 6.2 Police — 6.2.1.1 ✅ speeding detection [WRL-012];
  6.2.1.2 ✅ pursuit steering + light bar [WRL-012];
  6.2.1.3 ✅ bust when stopped by patrol; R restart [WRL-012]

## 7 Input & audio
- 7.1 Devices — 7.1.1.1 ✅ keyboard [INP-001]; 7.1.2.1 ✅ gamepad poll [INP-002];
  7.1.3.1 ✅ touch buttons [INP-003]
- 7.2 Peripherals — 7.2.1.1 ✅ rumble adapter, labelled not-FFB [INP-005];
  7.2.2.1 ✅ wheel/pedal/shifter Gamepad-API adapters (v0.1.10, tested) [INP-004]
- 7.3 Calibration — 7.3.1.1 ✅ dead-zones + expo curves + settings sliders + save migration (v0.1.7, tested) [INP-006]; 7.3.2.1 ✅ remappable driving keys + settings selects + save migration (v0.1.12, tested) [INP-006]; per-device profiles ✅ runtime normalized-id calibration/wheel mapping + active-device save updates (v0.1.22, tested)
- 7.4 Audio — 7.4.1.1 ✅ engine RPM/load synth [AUD-001];
  7.4.1.2 ✅ tyre/wind/rain/thud [AUD-002]; 7.4.2.1 ✅ spatial/interior mix (v0.1.9, tested) [AUD-003]

## 8 UX, saves, performance
- 8.1 Flow — 8.1.1.1 ✅ boot/menu/garage/settings/how/pause/HUD [UX-001];
  8.1.1.2 ✅ minimap [UX-003]; 8.1.2.1 ✅ 6 UI quick presets in settings (v0.1.16, tested) [UX-002]
- 8.2 Saves — 8.2.1.1 ✅ versioned settings/seed/vehicle migration with finite numeric sanitisation and midnight preservation [SAV-001] (tests, v0.1.22);
  8.2.2.1 🔄 lifetime distance/top-speed/drives persisted + banked (Issue #16) [SAV-002]; garage unlocks ✅ (v0.1.14, tested, derived from lifetime progress)
- 8.3 Performance — 8.3.1.1 ✅ tiers + measured auto + target FPS [PERF-001/002];
  8.3.1.2 ✅ perf overlay (FPS/ms/calls/tris) [PERF-003];
  8.3.2.1 ✅ saved benchmark profiles (v0.1.11, tested) [PERF-002]

## 9 Validation & release hardening (NEXT — browser pass owed)
- 9.1.1.1 🔄 Automated boot/drive/pause smoke passed (v0.1.25); full natural 2-minute/hardware pass still ⬜
- 9.1.1.2 🔄 Scripted four-district 3×3 chunk streams passed finite/HUD checks (v0.1.25); natural boundary driving still ⬜
- 9.1.1.3 🔄 Gallery weather/night/cockpit + low-quality sweep passed; garage/seed natural sweep still ⬜
- 9.1.1.4 🔄 Natural pursuit + scripted close-range bust/R restart passed (v0.1.25); fully natural bust still ⬜
- 9.1.1.5 ⬜ Gamepad + touch device checks (Manual 6)
- 9.1.1.6 ✅ Automated pause/save-reload/reset-save checks passed (v0.1.25; standalone file URL)
- 9.1.1.7 ⬜ Perf overlay vs benchmark correlation (Manual 8)
- 9.1.1.8 🔄 Low-tier renderer settings passed; auto-step-down soak still ⬜
- 9.1.1.9 ✅ Road-surface widths and roadside/signal/barrier/scatter-footprint clearance passed pure junction tests + automated Chromium checks (v0.1.25) [WRL-006/WRL-009]; full natural visual pass still ⬜
- 9.2.1.1 ⬜ GitHub Pages URL verification (root index.html live)
- 9.2.1.2 🔄 Automated browser report recorded in docs/validation/browser.json; full release gates remain

## 10 Advanced technique research (SPEC §§5/7 catalog)
- 10.1.1.1 ⬜ Per-technique: benefit → compat → prototype → measure → decide (§18)
- 10.1.1.2 ⬜ Texture/geometry streaming budgets evaluation [OPT-007]

## Parallel backlog retained from branch arena/90e6cb29 (PR #66)
Second task tree created concurrently; still-valid ready items (GitHub):
WebGPU probe #25 · three.js-vs-custom revisit #27 · framerate soak test #28 ✅ integrated (fixed-step chunking soak in tests/physics.test.mjs) ·
hamlet/interchange connectors #32 · graph routing #33 ✅ shipped v0.1.4 (= #8 here) ·
intersection priority/lights #35 · police outcomes #36 · manufacturer-spec
validation #38 · roster expansion #40 · AA evaluation #42 (= #12 here) ·
interior audio switch #43 · WebHID FFB research #45 · verify script #47.
Chunk streaming (their #29) is already implemented on this line — superseded.
