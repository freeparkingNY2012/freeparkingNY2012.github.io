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
5-car garage, procedural audio/textures — everything generated at runtime.
Vehicle figures are labelled stylised archetypes, not verified factory data.

## Develop
```bash
npm install
npm test          # pure-core unit tests (physics, determinism, saves)
npm run build     # -> dist/drive-america.html (three.js/procedural 3D line)
npm run check     # standalone gate: no WASM / no external refs
npm run verify    # tests + build + standalone/syntax gates on dist + index.html
npm run dev       # build + serve on 0.0.0.0:8080
```

Two tracks share this repo (see CURRENT_STATE.md / DECISIONS.md):

- **`index.html`** is the hand-authored single-file game Pages serves. It is
  maintained as source, not generated: `npm run build` does not create or
  overwrite it. It is gated on self-containment and inline-script parse only;
  it has no unit-test coverage of gameplay. Non-WebGL2 browsers get a link to
  the 2D fallback (`fallback-2d.html`).
- **`dist/drive-america.html`** is the built artifact of the three.js
  procedural line (`src/`, `index.template.html`), covered by `npm test`,
  the standalone gate, and determinism via esbuild.
Docs: SPEC.md (requirements) · MASTER_PROMPT.md · AGENT_PROTOCOL.md ·
ARCHITECTURE.md · TASKS.md / NEXT_TASK.md · REQUIREMENT_TRACEABILITY.md · REQUIREMENT_TRACEABILITY_FULL.md (complete generated inventory) ·
TEST_PLAN.md · QUALITY_GATES.md · ASSET_MANIFEST.md.
