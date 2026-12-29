# Drive America

A procedural American open-world driving simulator in **one self-contained
HTML file** — no WASM, no downloads, no network. Open `index.html` in a
supported browser (or visit the GitHub Pages site).

## Latest gameplay (main)

Real browser captures from the latest standalone `main` build at
[`bd212d7`](https://github.com/freeparkingNY2012/freeparkingNY2012.github.io/commit/bd212d72df956f4551fd9897788e8632454cf839).
The current main artifact uses a Canvas 2D top-down view; these are actual
gameplay frames, not mockups or stock images.

| Start | Driving | Turning |
| --- | --- | --- |
| ![Drive America start](docs/screenshots/latest-main-start.png) | ![Drive America driving](docs/screenshots/latest-main-driving.png) | ![Drive America turning](docs/screenshots/latest-main-turning.png) |

The gallery tracks `main` at the exact commit recorded in
[`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md); branch-specific instructions
below apply to this checkout and may differ until it is reconciled with main.
Refresh the gallery in the same PR as gameplay or rendering changes.

## Play (this branch)
- **W/A/S/D** or arrows drive · **Space** handbrake · **C** camera ·
  **E/Q** shift (manual) · **R** reverse/restart · **Esc** pause · **M** mute
- Gamepad: stick steer, RT/LT pedals, bumpers shift (rumble only, not FFB) ·
  Touch pedals appear on mobile.
- Speed in town and a police patrol will come after you.

## What's inside this branch
Seeded infinite world (interstates, city, suburbs, desert, forest,
mountains), surface-aware driving physics, traffic, day/night + weather,
9-car garage, procedural audio/textures — everything generated at runtime.
Vehicle figures are labelled by provenance: eight estimated archetypes plus one
Ford-backed 2026 GT record; unsourced gameplay values remain estimated.

## Develop
```bash
npm install
npm test          # pure-core unit tests (physics, determinism, saves)
npm run build     # -> index.html + dist/drive-america.html (single file)
npm run check     # standalone gate: no WASM / no external refs
npm run verify    # tests + build + standalone + stale/artifact-match gate
npm run dev       # build + serve on 0.0.0.0:8080
```

### Refresh gameplay screenshots
With a local Chrome/Chromium and the optional `puppeteer-core` tooling:

```bash
npm install --no-save puppeteer-core
CHROME_PATH=/path/to/chrome npm run screenshots -- --ref origin/main
# Or capture this checkout instead:
CHROME_PATH=/path/to/chrome npm run screenshots -- --ref HEAD
```

See [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md) for the source manifest,
capture rules, and refresh checklist.

Docs: SPEC.md (requirements) · MASTER_PROMPT.md · AGENT_PROTOCOL.md ·
ARCHITECTURE.md · TASKS.md / NEXT_TASK.md · REQUIREMENT_TRACEABILITY.md ·
REQUIREMENT_TRACEABILITY_FULL.md (complete generated inventory) · TEST_PLAN.md ·
QUALITY_GATES.md · ASSET_MANIFEST.md · INTERCHANGE_PROTOTYPE.md.
