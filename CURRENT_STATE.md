# Drive America — Current State (verified, no fabrications)

## Verified in this environment (Node sandbox, no browser available)
- `npm run build` ✅ → `index.html` + `dist/drive-america.html` (~800 KiB single file)
- `npm run check` ✅ standalone gate (no WASM, no external runtime refs)
- `npm test` ✅ 13/13 pass (determinism, physics incl. 60 s bounded top speed,
  wet<dty grip, save migration, catalogue labelling)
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
Work branch: `arena/0a2723ae-freeparkingny2012-github-io` (from main @ 5a19739).
Deliverable for Pages: root `index.html`. Source: `src/`, build: `tools/`.

GitHub Issues (live task records): #1 9.1.1.1 browser smoke · #2 9.1.1.2 chunks ·
#3 9.1.1.4 police loop · #4 9.1.1.5 gamepad/touch · #5 9.1.1.6 save/pause ·
#6 9.1.1.8 low-tier · #7 9.2.1.1 Pages verify · #8 6.1.2.1 traffic routing ·
#9 3.2.2.1 interiors · #10 4.2.2.1 suspension · #11 2.2.2.1 interchanges ·
#12 5.5.2.1 post-processing probe · #13 7.3.1.1 calibration UI ·
#14 9.1.1.3 feature sweep. Next claimable: #1 (see NEXT_TASK.md).
