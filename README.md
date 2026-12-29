# Drive America

A realistic procedural American open-world driving simulator in **one
self-contained HTML file per build** — no WASM, no downloads, no network. Open
any of them in a WebGL2 browser (GitHub Pages site):

- **`/` — build menu** (pick one; keys `1`/`2` work)
- **`/da-engine.html` — DA engine** (hand-authored single-file WebGL2 game; the deploy-loop preview)
- **`/3d.html` — three.js build** (built from `src/`; tested, deterministic)

## Play
- **W/A/S/D** or arrows drive · **Space** handbrake · **C** camera ·
  **E/Q** shift (manual) · **R** reverse/restart · **Esc** pause · **M** mute
- Gamepad: stick steer, RT/LT pedals, bumpers shift (rumble only, not FFB) ·
  Touch pedals appear on mobile.
- Speed in town and a police patrol will come after you.

## Screenshots
Real captures from headless Chromium (seeded save, scripted driving) via
`tools/screenshots.mjs`. The
[Screenshots workflow](.github/workflows/screenshots.yml) re-captures on
every push and CI commits the fresh frames back into `screenshots/` — so
this gallery is always the current build. Everyone: just push gameplay
changes (or run the workflow manually from the Actions tab) and the
gallery updates itself.

![Main menu](screenshots/01-menu.jpg)
*Main menu over the live city*

![Garage](screenshots/02-garage.jpg)
*Garage — 6 archetypes + the manufacturer-sourced Corvette C8, each labelled with its data tier*

![Day drive](screenshots/03-drive-day.jpg)
*Free drive in the city district (chase camera)*

![Cockpit camera](screenshots/04-cockpit.jpg)
*Driver cockpit camera — dash, wheel and live gauges*

![Night drive](screenshots/06-night.jpg)
*Night — lit windows and headlights*

![Rain drive](screenshots/07-rain.jpg)
*Rain — wet-asphalt grip drop*

![Pursuit — interceptor engaged](screenshots/08-pursuit.jpg)
*Pursuit — sustained speeding engages the interceptor; outrun it or lay low*

## What's inside
Seeded infinite world (interstates, city, suburbs, desert, forest,
mountains), surface-aware driving physics, traffic, day/night + weather,
7-car garage (6 archetypes + sourced Corvette C8), procedural audio/textures — everything generated at runtime.
Vehicle figures are labelled stylised archetypes, not verified factory data.

## Develop
```bash
npm install
npm test          # pure-core unit tests (physics, determinism, saves)
npm run build     # -> dist/drive-america.html (three.js build; index.html is NOT generated)
cp dist/drive-america.html 3d.html   # keep the Pages copy in sync (CI enforces)
npm run check     # standalone gate: no WASM / no external refs
npm run dev       # build + serve on 0.0.0.0:8080
```
Docs: SPEC.md (requirements) · MASTER_PROMPT.md · AGENT_PROTOCOL.md ·
ARCHITECTURE.md · TASKS.md / NEXT_TASK.md · REQUIREMENT_TRACEABILITY.md · REQUIREMENT_TRACEABILITY_FULL.md (complete generated inventory) ·
TEST_PLAN.md · QUALITY_GATES.md · ASSET_MANIFEST.md.
