# Technique evaluations (SPEC §18 ledger — task 10.1.1.1)

Per-technique record: **benefit → compat → prototype → measure → decide**.
"Measure" rows honestly say *pending in-browser* where no browser was
available in the sandbox; a green Node suite is never presented as a
visual/device measurement. Browser/device checks are owed under issues
#1 (visual pass), #4 (devices), #8 (perf tiers).

## 1. Post-processing chain — bloom / SMAA / TAA (VIS-008, 5.5.2.1)
- **Benefit:** hide aliasing jaggies (MSAA already on), glow for lamps/
  brake discs/sun.
- **Compat:** needs float/half-float RTs for HDR bloom; detect via
  `EXT_color_buffer_float` / `EXT_color_buffer_half_float`.
- **Prototype:** capability PROBE only — `src/postfxProbe.js`
  `probePostFx(caps)` tiers none/smaa-only/bloom with reasons; boot
  adapter reads real GL extensions; debug panel `POSTFX` line.
  **No post pass renders** (v0.2.17).
- **Measure:** pending — probe output must be read on real devices
  (#1/#8) before any chain is built.
- **Decide:** probe-first; prototype measured in-browser before adopt.

## 2. Environment reflections (VIS-007, 5.5.1.1)
- **Benefit:** PBR paint/glass/hub reflections cheaply, no RT cost.
- **Compat:** three core equirect `scene.environment` (no examples
  modules); works WebGL2 everywhere the game runs.
- **Prototype:** procedural 512×256 equirect sky canvas from pure
  model `src/skyEnv.js` (gradient stops + sun glow by hour), repainted
  per 30-min bucket; `environmentIntensity 0.5` (v0.2.18).
- **Measure:** pending visual check in-browser (#1) — intensity/
  look unjudged in sandbox.
- **Decide:** shipped as prototype; tune intensity after #1.

## 3. Volumetric fog shafts (VIS-007, 5.5.3.1)
- **Benefit:** dusk/dawn atmosphere through fog/rain haze.
- **Compat:** true raymarch volumetrics is expensive on mobile;
  evaluation first.
- **Prototype:** pure evaluator `src/volumetricProbe.js` (duskFactor ×
  weather × quality); at `shafts` tier existing fog far plane deepens
  ≤8%×intensity; debug `VOL` line (v0.2.21). **No ray geometry.**
- **Measure:** pending in-browser (#1) — is the fog-deepening
  noticeable/pleasant at dusk+fog?
- **Decide:** evaluation/program-input only; raymarch deferred unless
  #8 perf headroom appears.

## 4. Streaming budgets vs quality tiers (PERF-001, 10.1.1.2)
- **Benefit:** objective over-budget signal during playtests.
- **Compat:** pure math over `renderer.info` + chunk count.
- **Prototype:** `src/streamBudgets.js` per-tier {triangles, calls,
  chunks}; debug `BUDGET ok|OVER` line (v0.2.19).
- **Measure:** budget numbers are **starting points**, to calibrate
  against real device FPS under #8 — not measured truths.
- **Decide:** adopted as instrumentation; recalibrate after #8.

## Standing pending measures (browser-gated, do not fake)
- #1 visual pass (reflections look, VOL effect, signal heads, cockpit)
- #4 device checks (wheel adapters, key remap, gamepad, touch)
- #8 perf tiers (budget calibration, quality step-down sanity)
