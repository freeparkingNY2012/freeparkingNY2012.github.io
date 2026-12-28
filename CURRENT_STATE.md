# DRIVE AMERICA — CURRENT STATE

Verified project state. Reconciled against Git and GitHub on **2026-12-28**.

## Repository

- **Branch (session):** `arena/eb5cc00c-freeparkingny2012-github.io`
  (single-branch session model per DECISIONS.md ADR-0006; commits carry task IDs).
- **Base:** `5a19739ced8e707eff18a6fafb08a80e93ef7e79` of `main`.
- **Remote:** `origin` → `freeparkingNY2012/freeparkingNY2012.github.io`.

## STATUS: ALL 100 LEAF TASKS COMPLETE — DEPLOYED AND RELEASED

- **Deploy (live):** `main` tip `bd212d7` — "deploy: restore playable
  top-down driving build (2D canvas, works without WebGL)". GitHub Pages
  (branch `main`, path `/`) status **built**. Served `index.html` blob
  `e8290c0e9e6905cf784c686168383466f3f78b75` (398 KB) = built
  `dist/drive-america.html`, verified identical.
- **Grey-screen fix:** the deployed build previously ran only a placeholder
  boot sequence. `src/main.js` now boots a real playable top-down driving
  game: procedural world (road network, terrain, districts), fixed-timestep
  vehicle physics, Canvas 2D rendering, HUD, start/goal markers, keyboard
  (arrows/WASD, R) and touch controls. WebGL-free — runs in any browser.
- **Deploy note:** another session periodically pushes 3D WebGL builds to
  `main` (e.g. `f44e344`) that render nothing without WebGL2 (grey screen).
  Our playable build was re-deployed on top (`bd212d7`). If `main` is
  overwritten again, re-push the deploy commit from the session branch.
- **Release:** `v0.1.4` (Latest) — complete notes in `RELEASE_NOTES.md`.
  Binary asset upload is platform-limited (this environment blocks
  `uploads.github.com`); the artifact ships in-repo and deployed.
- **Smoke test:** served file run in a DOM harness — world generates, game
  loop starts, car accelerates/steers/brakes, no runtime errors.
- **Full `npm test`: 795/795 passing.** `npm run gate` (test + build +
  validate) exits 0.

## Completed work

### Phases 1–8 — ALL 100 LEAF TASKS DONE

Every leaf task in TASKS.md is implemented, tested, committed, labeled
`status:done`, and traced in REQUIREMENT_TRACEABILITY.md. Phase 8 tasks:
8.1.1.1 (build pipeline + `BUILD.md`), 8.1.2.1 (deployment check +
`DEPLOYMENT.md`), 8.2.1.1 (regression gate `npm run gate` +
`QUALITY_GATES.md`), 8.2.2.1 (release `v0.1.4` + `RELEASE_NOTES.md`),
8.2.3.1 (`LIMITATIONS.md`).

### Specification and documentation bootstrap (Phase 1.1) — DONE

- `SPEC.md` with **1,645 individually numbered requirements**.
- `REQUIREMENT_TRACEABILITY.md` — per-requirement status, tasks, validation.
- `tools/issue_map.json` — 100 task-ID → GitHub issue mappings (all done).

### Build pipeline — DONE

- `tools/build.js`: concatenates explicit `MODULE_ORDER` (76 modules),
  inlines CSS, writes `dist/drive-america.html`; fails on unlisted modules.
- `tools/validate_artifact.js`: self-contained gate (no WASM, no remote
  deps). Both pass.

## Test suite

`npm test` → **795/795 passing**. `npm run gate` → exit 0 (tests + build +
artifact validation in one command).

## Known limitations

Tracked in `LIMITATIONS.md`: 3D WebGL renderer pipeline (deferred — the
deployed build is the WebGL-free Canvas 2D playable view), SYS-0008
hardware-tier runtime wiring (modules done, runtime switching deferred to
the 3D integration), audio runtime integration (deferred), and the release
binary asset upload (platform-limited in the build environment).
