# Drive America

A realistic procedural American open-world driving simulator in **one
self-contained HTML file** — no WASM, no downloads, no network. Open
`index.html` in any WebGL2 browser (or visit the GitHub Pages site).

## Gameplay

Screenshots below are captured from the real build by the headless
screenshot pipeline (`npm run screenshot`) — always the latest code,
never marketing art.

| Free drive (day) | Dusk |
|:-:|:-:|
| ![Free drive](screenshots/highway.png) | ![Dusk](screenshots/dusk.png) |

| Night | Rain (wet roads) |
|:-:|:-:|
| ![Night](screenshots/night.png) | ![Rain](screenshots/rain.png) |

| Garage |
|:-:|
| ![Garage](screenshots/garage.png) |

**Keeping screenshots current:** after every gameplay/visual change,
run `npm run screenshot` (builds the single-file deliverable, renders
it in headless Chromium with software WebGL, drives the car, and
rewrites `screenshots/*.png`). Commit the updated PNGs with the change
so the README gallery never goes stale.

## Play
- **W/A/S/D** or arrows drive · **Space** handbrake · **C** camera ·
  **E/Q** shift (manual) · **R** reverse/restart · **Esc** pause · **M** mute
- Gamepad: stick steer, RT/LT pedals, bumpers shift (rumble only, not FFB) ·
  Touch pedals appear on mobile.
- Speed in town and a police patrol will come after you.

## What's inside
Seeded infinite world (interstates, city, suburbs, desert, forest,
mountains), surface-aware driving physics, traffic, day/night + weather,
5-car garage, procedural audio/textures — everything generated at runtime.
Vehicle figures are labelled stylised archetypes, not verified factory data.

## Develop
```bash
npm install
npm test          # pure-core unit tests (physics, determinism, saves)
npm run build     # -> index.html + dist/drive-america.html (single file)
npm run check     # standalone gate: no WASM / no external refs
npm run dev       # build + serve on 0.0.0.0:8080
npm run screenshot # headless gameplay screenshots -> screenshots/*.png
```
Docs: SPEC.md (requirements) · MASTER_PROMPT.md · AGENT_PROTOCOL.md ·
ARCHITECTURE.md · TASKS.md / NEXT_TASK.md · REQUIREMENT_TRACEABILITY.md · REQUIREMENT_TRACEABILITY_FULL.md (complete generated inventory) ·
TEST_PLAN.md · QUALITY_GATES.md · ASSET_MANIFEST.md.
