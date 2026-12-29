# Current State

Verified on branch `arena/aa48883f-freeparkingny2012-github-io` (base `bd212d7` of `main`).

## What works (verified)
- `npm test`: 795/795 pass.
- `npm run build`: writes `dist/drive-america.html` and `index.html` (identical; GitHub Pages serves `index.html`). The build now always writes both, so they cannot drift.
- `npm run validate`: artifact is self-contained, no WASM, no remote dependencies.
- Browser smoke test (`tools/smoke/browser_smoke.js`, needs a Chromium binary): page loads with no console or page errors; holding W accelerates the car (verified at 67 km/h after 4 s).

## Fixed this round
- **Slow-motion on slow machines.** The loop clipped each frame to 50 ms and allowed only 8 substeps, so the car moved at roughly a quarter of real speed when frames were slow (5.5 fps in the sandbox). Frames are now simulated up to 0.25 s, with 32 substeps. Stalls longer than that are still clipped.
- **Stale committed page.** `index.html` could diverge from `dist/`. The build now writes both.

## Known problems (not yet fixed)
- The game is a 2D top-down canvas prototype. Most of SPEC.md (3D rendering, traffic and police behaviour, garage, input devices, persistence UX, benchmarking) is not implemented to the level the spec describes.
- Status docs drifted before this round: `REQUIREMENT_TRACEABILITY.md` still lists all requirements as Proposed, and the requirement counts in older docs disagree.
- No release is published for this branch.
- The browser smoke test checks load and acceleration only. It does not check steering, braking, collisions, HUD values, or the menu flow.
- `npm run verify` from earlier sessions no longer exists on this branch.
