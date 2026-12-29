# Drive America

A realistic procedural American open-world driving simulator in **one
self-contained HTML file** — no WASM, no downloads, no network. Open
`index.html` in any WebGL2 browser (or visit the GitHub Pages site).

## Play
- **W/A/S/D** or arrows drive · **Space** handbrake · **C** camera (chase/hood/cockpit/cinematic) ·
  **E/Q** shift (manual) · **R** reverse/restart · **Esc** pause · **M** mute
- Gamepad: stick steer, RT/LT pedals, bumpers shift (rumble only, not FFB) ·
  Touch pedals appear on mobile.
- Speed in town and a police patrol will come after you.

## What's inside
Seeded infinite world (interstates, city, suburbs, desert, forest,
mountains), surface-aware driving physics with thermal/tyre/damage
condition model, traffic, day/night + weather + drifting clouds,
5-car garage, procedural spatial audio (interior/exterior mix, positional traffic/patrol voices)/textures — everything generated at runtime.
Vehicle figures are labelled stylised archetypes, not verified factory data.

## Gameplay gallery

Real captures from the current standalone build (regenerate with `npm run gallery`):

| City free drive | Cockpit interior |
|---|---|
| ![City free drive](docs/gallery/city-drive.jpg) | ![Cockpit interior with live gauges](docs/gallery/cockpit-drive.jpg) |

| Storm drive at night |
|---|
| ![Storm drive at night](docs/gallery/storm-night.jpg) |

The [capture manifest](docs/gallery/manifest.json) records the exact build hash,
world seed, browser, camera/weather state, and validation result. See the
[gallery guide](docs/gallery/README.md) for the repeatable capture workflow.

## Develop
```bash
npm install
npm test          # pure-core unit tests (physics, determinism, saves)
npm run build     # -> index.html + dist/drive-america.html (single file)
npm run check     # standalone gate: no WASM / no external refs
npm run dev       # build + serve on 0.0.0.0:8080
npm run gallery   # refresh real README gameplay captures (dev-only browser)
npm run gallery:check # fail if captures are stale for index.html
npm run validate:browser # real Chromium smoke scenarios + JSON report
```
Docs: SPEC.md (requirements) · MASTER_PROMPT.md · AGENT_PROTOCOL.md ·
ARCHITECTURE.md · TASKS.md / NEXT_TASK.md · REQUIREMENT_TRACEABILITY.md · REQUIREMENT_TRACEABILITY_FULL.md (complete generated inventory) ·
TEST_PLAN.md · QUALITY_GATES.md · ASSET_MANIFEST.md.
