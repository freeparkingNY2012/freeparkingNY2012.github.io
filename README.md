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

## What's inside
Seeded infinite world (interstates, city, suburbs, desert, forest,
mountains), surface-aware driving physics, traffic, day/night + weather,
5-car garage, procedural audio/textures — everything generated at runtime.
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
