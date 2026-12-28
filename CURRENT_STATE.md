# DRIVE AMERICA — CURRENT STATE

**Last verified:** this session on branch `arena/f03ee632-freeparkingny2012-github-io`.
**Verification method:** all `tests/*.test.mjs` run under Node 22; headless smoke
test executes the shipped bundle with a fake DOM/WebGL2 (boot → 40 menu frames →
60 drive frames, zero exceptions). Browser-visual validation pending the live
preview (no headless browser available in this environment) — renderer is
Implemented, not yet Validated in a real GPU browser.

## What exists and runs

**v0.2.0 (this release) — first drivable increment.**
- `index.html` — ONE self-contained file, 140 KB, no external requests, no WASM.
  GitHub Pages-ready (static, no server logic).
- Deterministic procedural world: noise-based terrain (gentle American hills),
  infinite grid of local streets + arterials every 4th line + a noise-curved
  scenic highway, with hashed segment density for organic variety.
- Vehicle physics: bicycle model, per-axle friction circles, combined-slip
  clamps, quasi-static load transfer, speed-sensitive steering, automatic
  gearbox, engine torque curve, fixed 120 Hz timestep. Headless-validated.
- 5 vehicles (muscle / daily / supercar / sport wagon / sports coupe),
  public-reference-derived, confidence-tagged `estimated`.
- WebGL2 renderer: forward PBR-lite, hemisphere ambient + sun, Blinn spec,
  exp2 fog, single 2K PCF shadow map, MSAA 4x + ACES tonemap + vignette/grain,
  procedural sky (gradient + sun + fbm clouds), ACES output transform.
- World streaming: terrain tiles cached/incrementally built, static mesh
  (roads draped on terrain with procedural lane markings, buildings with
  lit windows, trees) rebuilt on 40 m movement.
- Game flow: menu → garage (5 cars) → settings (quality/assists/presets/audio)
  → DRIVE → pause. 6 experience presets, 4 simulation-depth profiles.
- Persistence: versioned localStorage (vehicle, quality, preset, assists,
  volume, seed). Reset available in settings.
- Adaptive quality: honest runtime auto-tier measurement (drops tier if
  frame time unsustainable). Audio synthesized procedurally (WebAudio).
- Touch controls (drag-steer + GAS/BRAKE) on touch devices.

## Test evidence (this session)

| Suite | Result |
|-------|--------|
| tests/determinism.test.mjs | 8/8 PASS |
| tests/physics.test.mjs | 11/11 PASS |
| tests/packaging.test.mjs | 18/18 PASS |
| tests/selfcontained.test.mjs | 17/17 PASS |
| tests/nowasm.test.mjs | 7/7 PASS |
| tests/smoke.test.mjs (headless boot + frames) | 11/11 PASS |

Physics validated: stationary stability, monotonic braking, grip limit,
fixed-step convergence (<0.35 m over 1 s at 120 vs 240 Hz), off-road grip.

## Known gaps (tracked, not hidden)

- Traffic & police AI (WRL-3.3) — not yet implemented (Phase 3.6).
- Damage beyond cosmetic bar + speed loss; weather gameplay effects;
  slipstreams, skid marks, brake glow.
- Renderer unverified on real GPUs (no headless GL in this environment);
  WebGL2 only, no WebGL1 fallback yet.
- Godot browser export rejected for shipping (WASM) — ADR-0006.
- Full VIS/PHY/OPT catalogs: items scheduled in Phases 4/5/7, labeled
  Deferred/Implemented honestly in REQUIREMENT_TRACEABILITY.md.
- GitHub Pages deployment validated only after merge to main + pages build.

## Next action

See NEXT_TASK.md — continue Phase 2.3 input polish (deadzones in game),
Phase 3.3 lane centerline nav graph (used by traffic), Phase 3.6 civilian
traffic, Phase 5.6 weather. Per protocol, this project does not stop.
