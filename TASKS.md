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
  - 1.2.1.3 ✅ Canvas-procedural textures — zero asset files [SYS-010];
  - 1.2.1.3.1 🔄 WebGPU capability probe page + opt-in triangle implemented (v0.2.20, Issue #25); browser adapter/limits/triangle evidence and go/no-go pending [SYS-007/SYS-0007 alias]
  - 1.2.1.4 🔄 Three.js inline-bundle feasibility measured (v0.2.21, ADR-010); browser load-cost/custom-renderer comparison pending [SYS-007]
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
  - 2.2.1.2 ✅ Procedural asphalt canvas + geometry lane markings [WRL-007]
  - 2.2.2.1 ✅ Interchange ramps at-grade prototype (v0.2.0, #11, tested) [WRL-003]
  - 2.2.2.2 🔄 Bridges ✅ grade-separated decks at highway crossings (v0.2.13, tested); tunnels ⬜ [WRL-003]
- 2.3 Districts
  - 2.3.1.1 ✅ city/suburban/smalltown/rural/desert/forest/mountain [WRL-005] (tests)
- 2.4 Roadside placement
  - 2.4.1.1 ✅ Instanced buildings/houses/trees/pines/rocks/poles/lamps/barriers [WRL-006]
  - 2.4.1.2 ✅ Per-chunk colliders from same placements [WRL-009]
  - 3.4.2.1 🔄 Shipped geometry markings/barriers + deterministic speed/warning signs with distance culling (v0.2.27, Issue #270; implementation landed, browser smoke owed) [WRL-007/WRL-0030/WRL-0027]
- 2.5 Streaming
  - 2.5.1.1 ✅ 3×3 chunk window build/dispose on crossing [WRL-008]
  - 2.5.1.2 ✅ Shared groundHeight/surfaceAt for render+physics [WRL-009]

## 3 Vehicles
- 3.1 Catalogue
  - 3.1.1.1 ✅ 8 entries: 7 estimated archetypes + 1 field-scoped Ford Mustang GT source record (v0.2.23, #38) [VEH-001]
  - 3.1.2.1 ✅ expanded with pickup/classic-muscle/wagon estimated archetypes + procedural variants (v0.2.18, tested); #38 manufacturer sourcing shipped v0.2.23 with field-scoped provenance [VEH-001]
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
- 5.1 Renderer — 5.1.1.1 ✅ three WebGL2, ACES, MSAA [VIS-006]; 5.1.1.2 🔄 benchmark = live-render timing [SYS-007]; 5.1.4.1 ✅ distance/density traffic LOD + tier budgets (v0.2.25, #294) [WRL-013]
- 5.2 Materials/lighting — 5.2.1.1 ✅ standard materials + canvas maps [VIS-001];
  5.2.2.1 ✅ PCF soft shadows, tier-sized [VIS-002]
- 5.3 Environment — 5.3.1.1 ✅ sun cycle/day-night [VIS-003];
  5.3.2.1 ✅ fog tiers by weather [VIS-004]; 5.3.2.2 ✅ rain points [VIS-005]
- 5.4 Cameras — 5.4.1.1 ✅ chase/hood/cinematic [UX-001]
- 5.5 Advanced — 5.5.1.1 ⬜ reflections/probes prototype [VIS-007];
  5.5.2.1 🔄 post chain prototype — vignette + grain + optional FXAA implemented (v0.2.17, default off, tested); bloom/SMAA and real-browser measurement remain [VIS-008];
  5.5.3.1 ⬜ volumetrics evaluation [VIS-007]
- 5.6 Vegetation — 5.6.1.1 ✅ instanced flora density by tier [VIS-009]

## 6 Traffic & police
- 6.1 Traffic — 6.1.1.1 ✅ graph lane following (src/traffic.js) [WRL-010];
  6.1.1.2 ✅ spawn/recycle by radius + district density gate [WRL-013];
  6.1.2.1 ✅ grid-graph route planning + lane waypoints + follower (Issue #33, tested) [WRL-011];
  6.1.2.2 🔄 signals/right-of-way/lane changes [WRL-011] — 6.1.2.2.1 ✅ pure signal phase + 6.1.2.2.2 ✅ follower stop-on-red (v0.1.5, tested); 6.1.2.2.3 ✅ visual signal heads synced to phases (v0.1.6, tested mapping/placement); lane changes (overtake v1) ✅ (v0.2.10, tested); intersection priority/right-of-way ✅ box-occupancy + arrival order + fail-open timeout (v0.2.12, tested) — 6.1.2.2 complete
- 6.2 Police — 6.2.1.1 ✅ speeding detection [WRL-012];
  6.2.1.2 ✅ pursuit steering + light bar [WRL-012];
  6.2.1.3 ✅ pursuit + R restart; 6.3.1.2 ✅ one-shot warning/ticket outcomes + cooldown/re-arm (v0.2.24, #36) [WRL-012]

## 7 Input & audio
- 7.1 Devices — 7.1.1.1 ✅ keyboard [INP-001]; 7.1.2.1 ✅ gamepad poll [INP-002];
  7.1.3.1 ✅ touch buttons [INP-003]
- 7.2 Peripherals — 7.2.1.1 ✅ rumble adapter, labelled not-FFB [INP-005];
  7.2.2.1 ⬜ wheel/pedal/shifter adapters where APIs allow [INP-004]
- 7.3 Calibration — 7.3.1.1 ✅ dead-zones + expo curves + settings sliders + save migration (v0.1.7, tested) [INP-006]; key remapping ✅ primary bindings v1 (sanitizeKeymap/rebindPrimary/keyLabel + Settings rebind UI, v0.2.11, tested); per-device profiles ✅ named input profiles (calibration+keymap slots, legacy-seeded migration, Settings selector, v0.2.16, tested)
- 7.4 Audio — 7.4.1.1 ✅ engine RPM/load synth [AUD-001];
  7.4.1.2 ✅ tyre/wind/rain/thud [AUD-002]; 7.4.2.1 🔄 spatial/interior-exterior mix + smoothed camera transitions (v0.2.5/v0.2.19, pure tests; manual listening owed) [AUD-003]

## 8 UX, saves, performance
- 8.1 Flow — 8.1.1.1 ✅ boot/menu/garage/settings/how/pause/HUD [UX-001];
  8.1.1.2 ✅ minimap [UX-003]; 8.1.2.1 ✅ six UI presets as mixable widgets (v0.1.9, #261) [UX-002]
- 8.2 Saves — 8.2.1.1 ✅ versioned settings/seed/vehicle migration [SAV-001] (tests);
  8.2.2.1 ✅ lifetime distance/top-speed/drives persisted + banked (Issue #16) + garage collection unlocks gated on lifetime progress (v0.2.14, tested) [SAV-002];
  8.2.3.1 ✅ known-limitations registry + cross-check (v0.2.26, Issue #335)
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

## Parallel backlog retained from branch arena/90e6cb29 (PR #66)
Second task tree created concurrently; still-valid ready items (GitHub):
WebGPU probe #25 🔄 (dev probe + ADR-009; browser evidence pending) · three.js-vs-custom revisit #27 🔄 (ADR-010 size measurement; custom baseline/load cost pending) · framerate soak test #28 ✅ integrated (fixed-step chunking soak in tests/physics.test.mjs) ·
hamlet/interchange connectors #32 (reconciled: shipped #11 ramps exist; nearest-node graph belongs to retained unshipped world) · graph routing #33 ✅ shipped v0.1.4 (= #8 here) ·
intersection priority/lights #35 · police outcomes #36 ✅ v0.2.24 · manufacturer-spec
validation #38 ✅ field-scoped Ford entry v0.2.23 · roster expansion #40 · AA evaluation #42 (= #12 here) ·
traffic LOD #294 ✅ v0.2.25 · interior acoustic transition #43 🔄 (pure smoothing shipped v0.2.19; manual listen owed) · WebHID FFB research #45 🔄 (ADR-011 + read-only probe v0.2.22; shipped torque FFB no-go, hardware evidence pending) · verify script #47.
Chunk streaming (their #29) is already implemented on this line — superseded.
