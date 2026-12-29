# DRIVE AMERICA — Release Notes

## v0.2.0 — 3D chase-camera driving game (with 2D fallback)

**Date:** 2026-12-28
**Tag:** `v0.2.0`
**Artifact:** `dist/drive-america.html` (single self-contained HTML file,
~425 KB, no WASM, no remote dependencies) — deployed as `index.html` on
GitHub Pages.

### Summary

The game is now a **3D chase-camera driving experience** over the
procedural American road network. The 3D scene is composed from the
project's render modules: a WebGL2 sky dome with sun and atmosphere,
streamed terrain chunks with distance LOD, instanced road quads snapped to
the terrain, and a parametric vehicle (body, cabin, spinning wheels) under
a smoothed chase camera, with distance fog and Lambert sun lighting.

**Guaranteed fallback:** if WebGL2 is unavailable or the 3D path fails at
init or runtime, the game switches to the Canvas 2D top-down view — the
site always shows a working game. This also resolves the grey-screen
failure mode: the module shader sources use GLSL ES 2 syntax that cannot
compile under WebGL2, so the scene defines its own ES 3.00 shaders and the
2D view covers any remaining failure.

### What's included

- All Phase 1–8 work (see v0.1.4 notes): core systems, procedural world,
  vehicle physics, UI, audio modules, performance/tier system, build
  pipeline, deployment, regression gate, and the limitations registry.
- `src/render/scene.js`: the composed 3D scene; `src/main.js`: 3D-first
  boot with 2D fallback; shared HUD overlay.

### Task IDs

The 100 leaf tasks (Phases 1–8) are complete per `TASKS.md` and
`REQUIREMENT_TRACEABILITY.md`. The 3D scene integration is post-Phase-8
polish on top of the completed task set.

### Test evidence

- `npm run gate` → exit 0:
  - `npm test`: **801/801 passing** (includes 6 new `scene` tests)
  - `npm run build`: 77 modules bundled
  - `npm run validate`: `Artifact OK` — self-contained, no WASM, no remote
    dependencies
- Mock-WebGL2 jsdom end-to-end: 3D boot, draws (sky/terrain/instanced
  roads/vehicle), runtime-failure fallback to 2D, and no-WebGL2 fallback —
  zero runtime errors.
- GitHub Pages status: `built`; served `index.html` blob verified identical
  to the built artifact.

### Known limitations

See `LIMITATIONS.md`: advanced 3D effects (shadows, post-FX, clouds,
material blending), SYS-0008 runtime tier switching, audio integration,
and traffic AI wiring are deferred; release binary asset upload is
platform-limited in the build environment.

### Artifact

`dist/drive-america.html` is committed in the repository and deployed live
at `https://freeparkingny2012.github.io/` (identical to `index.html`).

---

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
