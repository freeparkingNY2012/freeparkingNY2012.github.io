# Drive America — Test Plan

## Automated (Node, runs anywhere) — `npm test`, `npm run build`, `npm run check`, `npm run verify`

`npm run verify` runs the complete local gate: unit tests, a fresh build, the
standalone check, before/after artifact comparison, and the committed-artifact
`git diff` check. A stale artifact fails loudly; the verifier restores its own
generated changes on failure without overwriting concurrent edits.
The combined Node suite covers the pure core and shipped-line integration tests:
- Determinism: `mulberry32` repeatability/seed divergence; `terrainHeight`,
  `districtAt`, chunk tiling (`ROAD_SPACING*2 = CHUNK_SIZE`, negative coords).
- Physics invariants: launch acceleration, auto-shift, braking to standstill
  (no creep), 60 s full-throttle bounded top speed (finite, drag-limited),
  steering yaw integration, wet-vs-dry grip difference, torque/rpm sanity.
- Save: v1→v2 migration, garbage clamping; sim-profile assist tables.
- Vehicles: catalogue sanity, estimated-archetype labelling, exactly one
  Ford-backed record with source URL/tables/conversions, and acceleration smoke
  tests for the new pickup, classic-muscle, and wagon variants.
- Grade dynamics: uphill/downhill rolling, brake holding, powered acceleration,
  and coasting resistance; audio profiles use smoothed Web Audio parameters.
- Interchange prototype: deterministic cubic ramps, road-aligned endpoints,
  finite/indexed ribbon geometry, and research-only surface lookup
  (`tests/interchange.test.js`).

The #11 geometry-generation benchmark is separate from rendered performance:

```bash
node tools/interchange-benchmark.mjs 120
```

Its output is CPU geometry generation only, not chunk FPS or GPU evidence;
see `INTERCHANGE_PROTOTYPE.md` for the recorded run and defer decision.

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
4. Garage swap vehicle; settings seed change (world rebuilds); weather rain
   (grip visibly lower, rain points), fog, night headlights.
5. Speed in city >2 s ⇒ police appears; stop ⇒ busted; R restarts.
6. Gamepad if available (steer/gas/brake/shift/rumble); touch device/emulator
   (buttons drive the car). Cameras C: chase/hood/cinematic. Do not infer torque
   FFB from rumble. Any future WebHID prototype requires the exact-device
   evidence checklist in `WEBHID_FFB_RESEARCH.md`; none was run in this sandbox.
7. Pause/resume; mute M; reload ⇒ save restored; Reset save ⇒ defaults.
8. Perf overlay on: numbers correlate with Settings→Run benchmark output.
9. Low-end sanity: quality Low still drives; Auto steps down under load.

## Performance validation
- In-game benchmark = real timed renders of live scene (no synthetic claims).
- Perf overlay FPS/ms/calls/tris come from `renderer.info` + clock (measured).
- Regression watch: build size, chunk build hitches, auto-tier oscillation.
- Interchange prototype timings in `INTERCHANGE_PROTOTYPE.md` are geometry-only;
  a real rendered chunk benchmark remains required before #32 integration.

## Distinguish value kinds (SPEC §16)
Measured (FPS, benchmark) vs simulated (physics) vs estimated (none claimed)
vs externally verified (none claimed for vehicle data) — labelled as such.

Suite note: `npm test` also runs `tests/*.test.mjs` (retained pure-core RNG,
world, physics, save, vehicle, and fixed-step validation suites) and the
`tests/unit/world/*.test.js` data-only world/streaming-policy tests and
`tests/integration/world/*.test.js` regeneration integration tests. The #234
interchange tests validate deterministic topology and elevation/clearance data
only; #244 tests validate byte-identical cache regeneration; #242 tests validate
policy radius, release, and prefetch behavior. #290 integration tests exercise
actual fixed-step physics, telemetry snapshots, invariants, deterministic
replay, and known-bad regression detection. #250 tests cover deterministic
settlement zoning, density, footprint geometry, road exclusion, and malformed
inputs. #264 tests cover heightfield vertices, normals, deterministic meshes,
and reduced far-LOD triangle counts. #252 tests cover deterministic transitions,
bounded intensity, clock wrapping, and large-step/chunked equivalence. None is
a rendered-structure, scene-management, browser, device, or driving validation.
