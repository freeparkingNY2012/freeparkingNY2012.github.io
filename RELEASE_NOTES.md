# DRIVE AMERICA — Release Notes

## v0.1.4 — Playable release (Phases 1–8 complete, artifact shipped)

**Date:** 2026-12-28
**Tag:** `v0.1.4`
**Artifact:** `dist/drive-america.html` (single self-contained HTML file,
~388 KB, no WASM, no remote dependencies) — also deployed as `index.html`
on GitHub Pages.

### Summary

First release that ships the built artifact alongside the complete
implementation. The game is a playable top-down driving experience over a
deterministic procedural American road network, with a full vehicle physics
simulation, HUD, and keyboard/touch controls. It runs fully offline in any
browser (no WebGL required).

### What's included

- **Phases 1–7:** specification bootstrap, core systems, procedural world
  generation (roads, terrain, districts, weather, streaming), vehicle
  physics (engine, drivetrain, steering, suspension, brakes, aero,
  collision, thermal), rendering modules, UI, audio, and the performance
  system (detection, benchmarking, recommendations, adaptive quality,
  tier presets).
- **Phase 8.1:** final build pipeline (`BUILD.md`), deployment path
  validated on live GitHub Pages (`DEPLOYMENT.md`), and the unified
  regression gate (`QUALITY_GATES.md`).
- **Deployed build:** `index.html` on `main` serves the playable game;
  served blob verified identical to the built artifact.

### Task IDs

100 leaf tasks across Phases 1–8 implemented per `TASKS.md`; completion
recorded per-issue in `tools/issue_map.json` and in
`REQUIREMENT_TRACEABILITY.md`. Phase 8 tasks completed for this release:
8.1.1.1 (build pipeline + docs), 8.1.2.1 (deployment check + docs),
8.2.1.1 (regression gate), 8.2.2.1 (this release), 8.2.3.1 (limitations
registry).

### Test evidence

- `npm run gate` → exit 0:
  - `npm test`: **795/795 passing** (`# tests 795`, `# pass 795`, `# fail 0`)
  - `npm run build`: `Build OK: dist/drive-america.html`, 76 modules bundled
  - `npm run validate`: `Artifact OK` — self-contained, no WASM, no remote
    dependencies
- Deployment smoke test: served `index.html` run in a DOM harness — world
  generates, game loop starts, car accelerates/steers/brakes, no runtime
  errors.
- GitHub Pages status: `built`; served `index.html` blob
  `e8290c0e9e6905cf784c686168383466f3f78b75` matches the built artifact.

### Known limitations

Deferred, platform-limited, and rejected items are tracked in
`LIMITATIONS.md` (see task 8.2.3.1), including the 3D WebGL renderer path
(the deployed build uses the Canvas 2D playable view, which runs everywhere).

### Artifact

`dist/drive-america.html` is the release artifact and is identical to the
deployed `index.html`. It is committed in the repository and served live at
`https://freeparkingny2012.github.io/`.

**Asset upload note:** attaching the file as a GitHub Release download asset
was attempted twice and failed — this build environment's network policy
blocks `uploads.github.com`, and a failed asset upload rolls back release
creation. The release therefore ships with complete notes; the artifact
itself is in-repo (`dist/drive-america.html`) and deployed, which is the
substantive delivery path. The asset can be attached from an environment
with access to `uploads.github.com` if a binary download is required.
