# DRIVE AMERICA — CURRENT STATE

**Version:** v0.1.0 (first playable increment)
**Date:** 2026-12-28
**Artifact:** `index.html` — 125 KB single self-contained file (no WASM, no network, no external assets)

## What works (verified)

- **Boot & capability detection** — WebGL2 → WebGL1 fallback with identical
  ES 1.00 shaders; honest platform-limitation screen if WebGL is absent.
  Menu shows detected API + GPU renderer string.
- **Main menu** over a live 3D attract scene (cinematic orbit around the
  parked car): vehicle picker (8 cars), paint colors, world-seed input with
  Regenerate, quality + weather selects, Continue (when a save exists),
  How-to-drive modal.
- **Procedural world** — deterministic from seed: winding highway with
  elevation, cross streets/intersections, roadside trees/rocks/bushes/
  buildings/signs/lamps, camera-following terrain flattened onto the road.
  Same seed ⇒ same world (Node-tested).
- **Driving** — bicycle-model physics (240 Hz substeps, deterministic):
  engine torque curve, automatic gearbox, speed-sensitive steering,
  braking + reverse gear, handbrake slides, off-road grip loss, rain grip
  reduction, suspension follows road/terrain. ABS / traction / stability
  assists toggleable in the pause menu.
- **Traffic & police** — 12 cars with car-following behavior on both
  directions; a police cruiser pursues with red/blue strobes and a
  pull-over interaction.
- **Cameras** — chase, hood, orbit (drag + wheel zoom), cinematic. `C` cycles.
- **Day/night** — sun cycle (T key or pause slider), dusk colors, night
  stars, headlights (`L`), street-light glow via emissive lamp heads.
- **Weather** — clear / overcast / rain / foggy affecting light, fog, road
  wetness darkening, and tire grip.
- **HUD** — speed (mph), gear, RPM bar, odometer, clock, weather, off-road
  warning, pursuit banner, rotating minimap with traffic + police dots,
  FPS/API/draw-call readout.
- **Audio** — synthesized engine (RPM-pitched), wind, tire skid, horn (H).
  M mutes. Starts on user gesture (Start driving).
- **Saves** — localStorage auto-save (15 s + pause + unload) with Continue.
- **Touch controls** — steer/gas/brake/handbrake buttons on coarse pointers.
- **Build** — `node build.js` → single `index.html`; GitHub Pages-ready.

## Verification evidence (this increment)

- `node --check` on all 12 modules: clean.
- Node physics/world tests: determinism (same seed identical centerline),
  acceleration (0→114 mph / 10 s Mustang-class), braking, steering yaw,
  reverse gear, rain grip effect, zero NaNs.
- Geometry audit: road/objects/sky/shadow/all 8 cars finite, indices
  in-range, road normals all +Y.
- Headless full-game smoke test (stub DOM + fake WebGL): boot → menu
  frames → Drive → throttle to 114 mph in 5th → steering → pause/resume →
  save written. **Passed.** (Caught and fixed 2 real bugs.)
- **Not yet verified in a real browser GPU** — no browser exists in the
  build sandbox. First manual check: open the published page, confirm
  shaders compile and frame rate is acceptable; see `COMPATIBILITY_MATRIX.md`.

## Known limitations (honest list)

- No shadow maps (blob shadows only); no reflections/cubemaps; no rain
  particles (rain = fog + darkening + grip); no FXAA (context MSAA instead).
- No frustum culling/LOD/instancing — whole static meshes drawn; fog caps
  visible distance. Fine at current world scale; revisit if FPS suffers.
- Traffic AI is lane-following only (no turns at intersections, no signals).
- Physics: no per-wheel load transfer detail, no slope gravity on grades,
  no damage/fuel; rain steering can over-rotate (needs tire-model tuning).
- No gamepad/wheel input yet (keyboard + touch only).
- World is one parametric road type (no distinct city grid / mountain pass
  hand-authored routes); vehicles are parametric low-poly (no interiors).
- Specs are estimates (`verified:false`), per SPEC labeling rules.

## Next increments

See `ROADMAP.md` and `TASKS.md`. Immediate candidates: real-browser
verification pass, gamepad support, intersection traffic behavior,
shadow mapping evaluation, tire-model tuning for wet grip.
