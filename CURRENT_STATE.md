# Drive America — Current State (verified, no fabrications)

## Verified in this environment (Node sandbox, no browser available)
- `npm run build` ✅ → `index.html` + `dist/drive-america.html` (~800 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ 47/47 pass (determinism, physics incl. 60 s bounded top speed,
  wet/dry grip, save migration, catalogue labelling, and fixed-step frame-chunk soak)
- Bug found by tests pre-release and fixed: wheelspin cost without TCS.

## Shipped in v0.1.0 (real behaviour, traceable in REQUIREMENT_TRACEABILITY.md)
Procedural chunk-streamed world (seeded terrain, grid+interstate roads,
7 district types), 5 driveable archetype vehicles, pure-model physics with
surfaces/ABS/TCS/manual+auto gears, lane traffic, police pursuit/bust,
day-night + weather/rain/fog, 3 cameras, full menu/HUD/minimap flow,
keyboard/gamepad(rumble)/touch input, procedural WebAudio, versioned
localStorage save, quality tiers + measured auto-quality + real benchmark.

## NOT yet verified (owed, Phase 9 — never claim otherwise)
- Real-browser/device play pass (visuals, console errors, gamepad, touch).
- GitHub Pages live-URL check after merge to main.
- Long-drive chunk hitching / perf on low-end hardware.

## Known limitations
WebGL2 required · no interiors · no traffic lights/routing · no post chain
beyond ACES · suspension is visual proxy · damage/thermal systems partial ·
vehicle figures are labelled gameplay archetypes, not verified factory data.

## Branch / repo
Current session branch: `arena/344f3c61-freeparkingny2012-github-io`, reconciled to
`origin/main` at `60db74a` (v0.1.3). Deliverable for Pages: root `index.html`.
Source: `src/`, build: `tools/`. The alternate pre-reconciliation draft is preserved
locally in Git stash `alternate-foundation-before-v0.1.3-reconcile`; it is not part of
the shipped artifact.

GitHub Issues (live task records): #1 9.1.1.1 browser smoke · #2 9.1.1.2 chunks ·
#3 9.1.1.4 police loop · #4 9.1.1.5 gamepad/touch · #5 9.1.1.6 save/pause ·
#6 9.1.1.8 low-tier · #7 9.2.1.1 Pages verify · #8 6.1.2.1 traffic routing ·
#9 3.2.2.1 interiors · #10 4.2.2.1 suspension · #11 2.2.2.1 interchanges ·
#12 5.5.2.1 post-processing probe · #13 7.3.1.1 calibration UI ·
#14 9.1.1.3 feature sweep. #28 fixed-step soak is complete; #47 is the next
independent ready task while the real-browser pass (#1) remains owed.

## Parallel-branch reconciliation (PR #66, v0.1.3)
A second agent session (branch `arena/90e6cb29-…`) independently built a
bootstrap increment from the same base commit (`5a19739`) while this line
advanced v0.1.0→v0.1.2. Reconciled by merge (no work discarded silently):
- **Shipped game = this line's implementation** (`src/*.js` + three.js,
  chunk-streamed infinite world, `index.html` via `tools/build.mjs`).
  The parallel branch's alternative custom-WebGL2 shell (`src/js/renderer.js`,
  `ui.js`, `main.js`, template/CSS) was superseded and removed in the merge.
- **Retained from the parallel branch:** the complete generated requirement
  inventory `REQUIREMENT_TRACEABILITY_FULL.md` (1,669 SPEC rows, 4-digit IDs,
  `tools/gen_traceability.py`) alongside this file's curated status mapping;
  the tested pure core library `src/js/{rng,math3d,vehicles,world,physics,
  traffic,save}.js` with its suites in `tests/*.test.mjs` (BFS graph
  connectivity, surface consistency, physics determinism) — `npm test` now
  runs both suites; bootstrap docs decisions (spec-confidence labeling);
  CI workflow `.github/workflows/ci.yml`; first-wave issues #25–#55.
- Still owed (unchanged): real-browser/device pass (#1), Pages live check
  (#7) after this merge. See NEXT_TASK.md.
