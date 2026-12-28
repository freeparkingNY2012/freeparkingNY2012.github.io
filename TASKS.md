# DRIVE AMERICA — TASK TREE

Deeply nested decomposition (≥4 levels in all major epics). IDs are stable;
GitHub Issues mirror leaf tasks. Status: ✅ done in v0.1.0 · 🔜 next ·
⏳ queued · 🛑 deferred with rationale · 🚫 rejected.

## 1. Project foundation
- 1.1 Documentation system
  - 1.1.1 Requirement catalog with stable IDs (1629 reqs) ✅
    - 1.1.1.1 Parser (`tools/gen-requirements.js`) — SPEC §3–16 bullets → IDs ✅
    - 1.1.1.2 SPEC §17 prefix scheme (VIS/OPT/PHY/WRL/VEH/INP/UX/PERF/SYS/AUD/SIM) ✅
  - 1.1.2 Traceability matrix (req → task → impl → test → status) ✅
  - 1.1.3 Architecture + decision records ✅
- 1.2 Repository & release pipeline
  - 1.2.1 Single-file build (`build.js` inlines 12 modules → `index.html`) ✅
  - 1.2.2 GitHub Pages serving root `index.html` ✅
  - 1.2.3 Release process (tag + GitHub Release + artifact) ✅
    - 1.2.3.1 v0.1.0 first playable ✅

## 2. Technology evaluation
- 2.1 Godot evaluation (MASTER_PROMPT §5: evaluate first)
  - 2.1.1 HTML5 export analysis ✅ → requires WASM module + multi-file payload
  - 2.1.2 Veto decision recorded (ADR-001) ✅
- 2.2 Browser-native renderer evaluation
  - 2.2.1 WebGL2 path (preferred) ✅
  - 2.2.2 WebGL1 fallback, shared ES 1.00 shaders ✅
  - 2.2.3 Capability detection + quality tiers ✅
    - 2.2.3.1 Runtime caps line (API/renderer/max texture) in menu ✅
    - 2.2.3.2 Honest no-WebGL screen ✅

## 3. Procedural world generation (WRL-*)
- 3.1 Determinism core
  - 3.1.1 Seeded RNG (mulberry32 + FNV string hash) ✅
  - 3.1.2 Value-noise 1D/2D + fBm ✅
- 3.2 Road network
  - 3.2.1 Primary centerline (curvature + elevation noise) ✅
  - 3.2.2 Cross streets / intersections every ~520 m ✅
  - 3.2.3 Parametric road types (lanes param: 2-lane rural ↔ 4-lane highway) ✅
    - 3.2.3.1 Lane-count parameterization ✅
    - 3.2.3.2 Elevation regimes (flat→mountain via noise amplitude) ⏳
  - 3.2.4 Real-world road replication mode 🛑 deferred (SPEC §3.2 optional; needs data pipeline)
  - 3.2.5 Bridges/tunnels/overpasses 🛑 deferred
  - 3.2.6 City grid generation ⏳
- 3.3 Terrain & roadside
  - 3.3.1 Shared `sampleTerrain(x,z)` sampler ✅
  - 3.3.2 Road-elevation flattening (spatial grid, 44 m blend) ✅
  - 3.3.3 Vegetation/rock placement (seeded scatter) ✅
  - 3.3.4 Buildings/signs/lamps placement ✅
    - 3.3.4.1 Intersection-biased buildings ✅
    - 3.3.4.2 Named-route sign content ⏳

## 4. Vehicles & physics (VEH-*, PHY-*)
- 4.1 Vehicle catalog
  - 4.1.1 Eight real-car templates, SI units, `verified:false` flags ✅
  - 4.1.2 Parametric mesh builder (muscle/sports/supercar/truck classes) ✅
  - 4.1.3 Traffic car variants (3 templates × palette) ✅
  - 4.1.4 Police cruiser + light bar ✅
- 4.2 Dynamics
  - 4.2.1 Bicycle-model core (longitudinal + lateral) ✅
  - 4.2.2 Powertrain
    - 4.2.2.1 Engine torque curve + redline limiter ✅
    - 4.2.2.2 Automatic gearbox (geometric ratios, shift logic) ✅
    - 4.2.2.3 Reverse gear ✅
    - 4.2.2.4 Manual gearbox mode ⏳ (physics stub exists; UI pending)
  - 4.2.3 Tires & surfaces
    - 4.2.3.1 Load-capped slip model ✅
    - 4.2.3.2 Surface grip (road/off-road) ✅
    - 4.2.3.3 Weather grip scaling (rain) ✅
      - 4.2.3.3.1 Wet over-rotation tuning 🔜 (`NEXT_TASK` #3)
  - 4.2.4 Assists: ABS ✅ · traction ✅ · stability ✅
  - 4.2.5 Vertical suspension (spring to road/terrain) ✅
  - 4.2.6 Advanced systems
    - 4.2.6.1 Per-wheel load transfer ⏳
    - 4.2.6.2 Slope gravity on grades ⏳
    - 4.2.6.3 Thermal model (brake/engine temps — basic stub) ⏳
    - 4.2.6.4 Aero lift/downforce ⏳
- 4.3 Damage, fuel, wear 🛑 deferred (post-MVP)

## 5. Rendering (VIS-*)
- 5.1 GL core + shader program (lit / road / emissive / shadow modes) ✅
- 5.2 Sky & sun
  - 5.2.1 Time-of-day sun path + palettes ✅
  - 5.2.2 Gradient sky + sun disc/glow ✅
  - 5.2.3 Night stars ✅
  - 5.2.4 Clouds ⏳
- 5.3 Terrain + road rendering ✅ (road markings in fragment shader)
- 5.4 Props rendering (merged static mesh) ✅
  - 5.4.1 Distance culling / LOD ⏳
  - 5.4.2 Instancing (WebGL2 only) ⏳
- 5.5 Vehicle rendering ✅ (spinning/steering wheels, lights, blob shadows)
- 5.6 Shadows
  - 5.6.1 Blob shadows ✅
  - 5.6.2 Shadow-map prototype + perf measurement 🔜
- 5.7 Weather rendering
  - 5.7.1 Fog/overcast/rain palettes + wet road darkening ✅
  - 5.7.2 Rain particles ⏳
  - 5.7.3 Snow/ice surfaces 🛑 deferred
- 5.8 Anti-aliasing: context MSAA ✅ · FXAA ⏳
- 5.9 Reflections (cubemap/SSR) 🛑 deferred (perf budget)

## 6. Traffic & police AI
- 6.1 Lane following + car-following gaps ✅
- 6.2 Intersection behavior (turning, yielding) 🔜
- 6.3 Police pursuit + pull-over ✅
  - 6.3.1 Pursuit speed control ✅
  - 6.3.2 Pull-over dialogue/banner ✅
  - 6.3.3 Escalating pursuit / roadblocks ⏳

## 7. Input (INP-*)
- 7.1 Keyboard (WASD/arrows, smoothed steering) ✅
- 7.1.1 Touch controls ✅
- 7.2 Gamepad & wheel FFB 🔜 (Gamepad API; FFB platform-limited)
  - 7.2.1 Gamepad mapping + deadzones 🔜
  - 7.2.2 Force feedback 🛑 platform-limited (no standard web FFB API)

## 8. UX / UI (UX-*)
- 8.1 Menu flow (seed/vehicle/paint/quality/weather) ✅
- 8.2 HUD (speed/gear/RPM/odo/clock/weather) ✅
- 8.3 Minimap (rotating, traffic + police dots) ✅
- 8.4 Cameras: chase ✅ hood ✅ orbit ✅ cinematic ✅ · interior ⏳ · rear-view mirror ⏳
- 8.5 Pause menu + settings + assists ✅
- 8.6 Save/continue (localStorage) ✅
- 8.7 Photo mode (cinematic cam + drag orbit) ✅-lite · dedicated mode ⏳

## 9. Audio (AUD-*)
- 9.1 Synthesized engine ✅
- 9.2 Wind + skid + horn ✅
- 9.3 Music/radio 🛑 deferred (licensing — procedural ambient loop could substitute)

## 10. Performance & tiers (PERF-*, OPT-*)
- 10.1 Quality presets (pixel ratio, terrain density, fog) ✅
- 10.2 Dynamic resolution scaling ⏳
- 10.3 Benchmark mode ⏳
- 10.4 Frustum culling + chunked props ⏳

## 11. Validation
- 11.1 Node logic tests (determinism, accel/brake/steer/reverse/grip) ✅
- 11.2 Headless smoke test (fake GL boot→drive→pause→save) ✅
- 11.3 Geometry audit (finiteness, indices, normals) ✅
- 11.4 Real-browser matrix verification 🔜 (first: `12.1.1`)
  - 11.4.1 Chrome/Edge (ANGLE) 🔜
  - 11.4.2 Firefox 🔜
  - 11.4.3 Safari (WebGL2 maturity) 🔜

## 12. Releases
- 12.1 v0.1.0 — first playable single-file build ✅
  - 12.1.1 Real-browser verification pass 🔜 (immediate next — see NEXT_TASK.md)
- 12.2 v0.2.0 — gamepad + intersection AI + wet tuning ⏳
- 12.3 v1.0 — feature-complete vs SPEC acceptance (§19) ⏳
