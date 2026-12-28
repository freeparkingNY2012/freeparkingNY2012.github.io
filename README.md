# Drive America

A realistic procedural American open-world driving simulator in **one
self-contained HTML file** — no WASM, no downloads, no network. Open
`index.html` in any WebGL2 browser (or visit the GitHub Pages site).

## Play
- **W/A/S/D** or arrows drive · **Space** handbrake · **C** camera ·
  **E/Q** shift (manual) · **R** reverse/restart · **Esc** pause · **M** mute
- Gamepad: stick steer, RT/LT pedals, bumpers shift (rumble only, not FFB) ·
  Touch pedals appear on mobile.
- Speed in town and a police patrol will come after you.

## What's inside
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
Docs: SPEC.md (requirements) · MASTER_PROMPT.md · AGENT_PROTOCOL.md ·
ARCHITECTURE.md · TASKS.md / NEXT_TASK.md · REQUIREMENT_TRACEABILITY.md · REQUIREMENT_TRACEABILITY_FULL.md (complete generated inventory) ·
TEST_PLAN.md · QUALITY_GATES.md · ASSET_MANIFEST.md · INTERCHANGE_PROTOTYPE.md.
