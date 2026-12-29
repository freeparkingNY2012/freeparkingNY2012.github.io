# Drive America — Test Plan

## Automated (Node, runs anywhere) — `npm test`, `npm run build`, `npm run check`
13 unit tests in `tests/core.test.js` cover the pure core:
- Determinism: `mulberry32` repeatability/seed divergence; `terrainHeight`,
  `districtAt`, chunk tiling (`ROAD_SPACING*2 = CHUNK_SIZE`, negative coords).
- Physics invariants: launch acceleration, auto-shift, braking to standstill
  (no creep), 60 s full-throttle bounded top speed (finite, drag-limited),
  steering yaw integration, wet-vs-dry grip difference, torque/rpm sanity.
- Save: v1→v2 migration, garbage clamping; sim-profile assist tables.
- Vehicles: catalogue sanity + "unverified" labelling present.

One-command gate: `npm run verify` (tests + build + standalone + committed-artifact freshness, from PR #159).

Gates (`tools/check-standalone.mjs`): single file exists; no `.wasm`; no
external `<script src>`/stylesheet/`src|href` URLs; sane size; game marker.

## Automated browser smoke (v0.1.25)
`npm run validate:browser` runs real Chromium/SwiftShader scenarios and writes
`docs/validation/browser.json`. It covers pause/resume, standalone save reload,
low-quality rendering, road-surface transitions and emitted roadside/signal/
barrier clearance (including barrier endpoints), scatter-collider footprints,
four scripted district chunk streams, natural pursuit plus scripted close-range
bust/R restart, and reset-save. Teleport/police setup is explicitly labelled in the report; this is
not a physical-device or full manual playtest. Pure tests separately cover 324
signal heads and 972 lamps across local, highway, and mixed junctions.

## Manual browser pass (remaining — track in TASKS phase 9)
The following still require natural play or physical hardware and must be run
and recorded honestly (never fabricate results):
1. Load `index.html` from `file://` and from GitHub Pages preview.
2. Boot→Enter→Free Drive; drive 2 min (WASD), confirm no console errors.
3. Cross ≥4 chunk boundaries in each district ring; confirm streaming, no
   missing ground, no non-finite positions in HUD/minimap.
4. Garage swap vehicle; settings seed change (world rebuilds); weather rain
   (grip visibly lower, rain points), fog, night headlights.
5. Speed in city >2 s ⇒ police appears; stop ⇒ busted; R restarts.
6. Gamepad if available (steer/gas/brake/shift/rumble); touch device/emulator
   (buttons drive the car). Cameras C: chase/hood/cockpit/cinematic.
7. Pause/resume; mute M; reload ⇒ save restored; Reset save ⇒ defaults.
8. Perf overlay on: numbers correlate with Settings→Run benchmark output.
9. Low-end sanity: quality Low still drives; Auto steps down under load.

## Performance validation
- In-game benchmark = real timed renders of live scene (no synthetic claims).
- Perf overlay FPS/ms/calls/tris come from `renderer.info` + clock (measured).
- Regression watch: build size, chunk build hitches, auto-tier oscillation.

## Distinguish value kinds (SPEC §16)
Measured (FPS, benchmark) vs simulated (physics) vs estimated (none claimed)
vs externally verified (none claimed for vehicle data) — labelled as such.

Suite note (v0.1.3): `npm test` also runs `tests/*.test.mjs` (parallel-branch
pure core: RNG/world/physics/save/vehicle suites, 31 tests).
