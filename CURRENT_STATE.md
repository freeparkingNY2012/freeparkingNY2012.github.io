# Drive America — Current State (verified, no fabrications)

## Verified in this Node sandbox (no browser available here)
- Baseline restored with `npm ci`, then `npm run build` ✅ (~805 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ 21/21 pass: determinism, physics incl. bounded 60 s top speed,
  wet-vs-dry grip, load transfer, save migration, lifetime progress, and the
  new traffic-routing suite (adjacent-node shortest paths, right-hand lane
  offsets, sampled on-road routes, seeded goals, multi-turn follower run).
- GitHub Pages API reports `status: built` for main `/` at
  https://freeparkingny2012.github.io/ — that verifies deployment/serving
  configuration, **not** in-browser playability.

## Shipped through v0.1.3 (real behaviour; see REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears and longitudinal load transfer, **graph-
routed traffic with district density gating**, police pursuit/bust,
day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble)/touch input, procedural WebAudio, versioned
localStorage save with lifetime progress, quality tiers + measured-FPS
auto mode + real-render benchmark.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Real-browser/device play pass (#1–#6, #14): visuals, console errors,
  gamepad, touch, chunk-crossing feel, low-end performance.
- In-browser boot/drive confirmation on the live Pages URL (#7 remainder).

## Known limitations
WebGL2 required · no interiors · traffic signals/right-of-way/lane changes
not yet modelled (#35/#6.1.2.2) · no post chain beyond ACES · suspension
travel/damping model pending (#10 remainder) · vehicle figures are labelled
gameplay archetypes, not verified factory data.

## Branch / repo coordination
- v0.1.3 work branch: `arena/52e20a82-freeparkingny2012-github-io`
  (from main @ 73fcd6b). Deliverable for Pages: root `index.html`.
  Source: `src/`, build: `tools/`.
- Open PR #66 is a conflicting alternate v0.1.0 implementation from another
  session (43 files, no merge base with current main in this shallow clone).
  Do **not** merge it wholesale; its duplicate backlog issues (#19–#95) must
  be reconciled against TASKS.md before claiming work from them.
- Canonical current-session issues: #1–#14 validation/features; #16 closed
  by v0.1.1; #33 claimed/completed by v0.1.3 (graph routing). Next claimable
  is recorded in NEXT_TASK.md.
