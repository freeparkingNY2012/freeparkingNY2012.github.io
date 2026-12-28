# DRIVE AMERICA — ARCHITECTURE

Single-file HTML5 driving game. No engine runtime, no WASM, no network
after load. Static hosting (GitHub Pages). See `DECISIONS.md` for rationale
(Godot evaluated first, web export rejected on the WASM veto).

## Module map (build order = load order)

| File | Role | Browser-only? |
|---|---|---|
| `src/core/rng.js` | mulberry32 seeded RNG + string-seed hash | No — Node-tested |
| `src/core/math.js` | clamp/lerp/smoothstep/angle helpers | No |
| `src/core/noise.js` | seeded value noise 1D/2D + fBm | No |
| `src/core/world.js` | `generateWorld(seed)`: centerline, cross streets, roadside objects, `sampleTerrain`, bounds, spawn | No |
| `src/core/vehicles.js` | 8-car catalog (mass, torque, gears, aero, tires), `verified` flags | No |
| `src/core/vehicle.js` | `createVehicleState` / `stepVehicle`: bicycle model, 240 Hz substeps, gearbox, assists, suspension, surface grip | No |
| `src/render/gl.js` | context factory (WebGL2→WebGL1), ES 1.00 program compile, buffers, mat4 lib | Yes (WebGL) |
| `src/render/meshes.js` | MeshBuilder + procedural geometry: cars (parametric), wheels, road ribbon, roadside props, sky dome, blob shadow, road spatial grid | No (pure data) |
| `src/render/view.js` | scene renderer: shaders (lit/road/emissive/shadow + sky), camera-following terrain, sun/sky/fog palettes, traffic/player/police drawing, camera modes | Yes |
| `src/input/input.js` | keyboard state + smoothed driving controls, touch flags | Yes (DOM events) |
| `src/audio/audio.js` | WebAudio synth: engine, wind, skid, horn | Yes (WebAudio) |
| `src/main.js` | game controller: boot/menu flow, fixed-step loop, traffic + police AI, HUD, minimap, localStorage saves, pause/settings | Yes |
| `src/template.html` | full UI markup + CSS (menu, HUD, pause, help, touch) | — |
| `build.js` | inlines all modules into `src/template.html` → root `index.html` | Node |

Design rule: `src/core/` and geometry builders are DOM-free so physics,
generation, and geometry are **testable in Node** (see `TEST_PLAN.md`).
Only `view.js`, `input.js`, `audio.js`, and `main.js` touch browser APIs.

## Data flow

```
seed (menu input)
  → world.generateWorld        (centerline, cross streets, objects, terrain fn)
  → view.loadWorld             (road mesh, props mesh, road grid, terrain)
  → vehicles.getVehicle        (player spec + color)
  → vehicle.createVehicleState (at world.spawn)
  → traffic init along centerline (s-arclength param) + police unit

per frame (driving):
  input.update(dt)             (smoothed throttle/brake/steer, touch)
  vehicle.stepVehicle ×N       (120 Hz outer accumulator → 240 Hz substeps)
  traffic/police update        (car-following, pursuit, respawn window)
  view.render(frame)           (sky → terrain → road → props → blob shadows
                                → traffic → police → player)
  HUD + minimap + autosave(15 s)
```

## Key algorithms

- **World**: centerline integrated from curvature noise; elevation from two
  noise octaves; cross streets every ~520 m; objects scattered with
  intersection-biased buildings. Deterministic per seed (tested).
- **Terrain**: camera-following 97² grid (density by quality), heights from
  `sampleTerrain`, blended to road elevation within 44 m of the centerline
  (spatial hash grid lookup) so the ribbon never clips.
- **Vehicle**: longitudinal (engine torque × gear ratio → wheel force,
  drag, rolling resistance, engine braking, brake force, reverse gear)
  + lateral bicycle model (slip angles, load-capped tire forces, yaw),
  speed-sensitive steering, ABS/TCS/stability assists, spring suspension
  to road/terrain height, weather grip scaling.
- **Traffic**: param by arc-length `s`; lane offsets ±½·halfWidth (right-hand
  traffic); gap-based car following; respawn window around the player.
  Police: pursuit speed control behind the player, strobing light bar,
  pull-over detection.
- **Lighting**: analytic sun from time-of-day; palettes for
  night/dawn/day/dusk × weather; exp² fog; headlight cone in the fragment
  shader; blob shadows; emissive lamps/vehicle lights at night.

## Performance posture (OPT/PERF)

- Draw calls ≈ 50–70/frame (whole-world static meshes + per-car parts).
- Whole road/props meshes drawn each frame; fog distance hides the far
  field. Quality presets: pixel-ratio caps (1 / 1.5 / 2), terrain
  resolution/spacing, fog density.
- Known limits (tracked in `REQUIREMENTS.md`): no frustum culling or LOD
  meshes yet, blob shadows instead of shadow maps, no instancing
  (WebGL1-safe), no dynamic resolution scaling. See `ROADMAP.md`.

## Persistence

`localStorage['drive-america-save-v1']`: seed, vehicle, color, pose,
speed, time-of-day, weather, quality, odometer. Written on pause, every
15 s while driving, and `beforeunload`. Continue button appears when a
save exists.
