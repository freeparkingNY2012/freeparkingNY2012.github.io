# Drive America — Test Plan

## Automated (Node, runs anywhere) — `npm test`, `npm run build`, `npm run check`
Automated Node suites in `tests/core.test.js` and `tests/webgpu-probe.test.js` cover the pure core and dev-only probe helpers:
- Determinism: `mulberry32` repeatability/seed divergence; `terrainHeight`,
  `districtAt`, chunk tiling (`ROAD_SPACING*2 = CHUNK_SIZE`, negative coords).
- Physics invariants: launch acceleration, auto-shift, braking to standstill
  (no creep), 60 s full-throttle bounded top speed (finite, drag-limited),
  steering yaw integration, wet-vs-dry grip difference, torque/rpm sanity.
- Save: v1→v2 migration, garbage clamping; sim-profile assist tables.
- Vehicles: catalogue sanity + "unverified" labelling present.
- Road details: deterministic sign/barrier ownership and seams, lane offsets,
  dash phase, ramp/ribbon geometry, shared heights, LOD, and shipped wiring
  (`tests/road-details.test.js`).

One-command gate: `npm run verify` (tests + build + standalone + committed-artifact freshness, from PR #159).

Gates (`tools/check-standalone.mjs`): single file exists; no `.wasm`; no
external `<script src>`/stylesheet/`src|href` URLs; sane size; game marker.

## Manual browser pass (owed — track in TASKS phase 9)
Sandbox has no browser; the following are real-browser checks a human/agent
with a browser must run and record honestly (never fabricate results):
1. Load `index.html` from `file://` and from GitHub Pages preview.
2. Boot→Enter→Free Drive; drive 2 min (WASD), confirm no console errors.
3. Cross ≥4 chunk boundaries in each district ring; confirm streaming, no
   missing ground, no non-finite positions in HUD/minimap.
4. Garage swap vehicle; confirm the Mustang source URL/access date and
   sourced-vs-estimated labels are visible; settings seed change (world
   rebuilds); weather rain
   (grip visibly lower, rain points), fog, night headlights.
5. Speed in city >2 s ⇒ police appears; stop close/slow ⇒ one warning
   (later stops ⇒ ticket); drive off ⇒ cooldown and later re-pursuit; R
   restarts after an outcome. Record the observed scenario, not just tests.
6. Gamepad if available (steer/gas/brake/shift/rumble); touch device/emulator
   (buttons drive the car). Cameras C: chase/hood/cinematic.
7. Pause/resume; mute M; reload ⇒ save restored; Reset save ⇒ defaults.
8. Perf overlay on: numbers correlate with Settings→Run benchmark output.
9. Low-end sanity: quality Low still drives; Auto steps down under load.
10. Traffic LOD: compare high/medium/low and density changes; confirm the
   pool stays within its budget and distant updates are reduced without
   unexpected geometry pop-in. Record actual browser FPS separately.
11. Road details #270: drive past generated speed/warning signs and highway
    barriers; confirm lane/ramp marking alignment, road-facing orientation,
    ground/bridge height, both sides of boundary roads, no duplicates at chunk
    seams, and distance/chunk-lifetime culling at each quality tier. Record
    actual browser FPS separately; do not infer visual results from Node tests.
12. Dev-only WebGPU probe: with the repo dev server running, open
   `/tools/webgpu-probe.html?run=1`; record adapter/limits/format/triangle
   or a clean unsupported/error result in ADR-009. This is not a game
   playability or renderer-migration validation.
13. Dev-only WebHID research probe: open `/tools/webhid-probe.html?run=1`
   and record only already-granted device metadata or a clean unsupported/
   error result in ADR-011. Do not request devices or send torque/output
   reports; any future FFB test needs a separate hardware-safety plan.

## Performance validation
- In-game benchmark = real timed renders of live scene (no synthetic claims).
- Perf overlay FPS/ms/calls/tris come from `renderer.info` + clock (measured).
- Regression watch: build size, chunk build hitches, auto-tier oscillation.

## Distinguish value kinds (SPEC §16)
Measured (FPS, benchmark) vs simulated (physics) vs estimated (none claimed)
vs externally verified (none claimed for vehicle data) — labelled as such.

Suite note (v0.1.3): `npm test` also runs `tests/*.test.mjs` (parallel-branch
pure core: RNG/world/physics/save/vehicle suites, 31 tests).
