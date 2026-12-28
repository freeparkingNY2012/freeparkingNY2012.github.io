# DRIVE AMERICA — CURRENT STATE

Verified project state. Reconciled against Git and GitHub on **2026-12-28**.

## Repository

- **Branch (session):** `arena/eb5cc00c-freeparkingny2012-github.io`
  (single-branch session model per DECISIONS.md ADR-0006; commits carry task IDs).
- **Base:** `5a19739ced8e707eff18a6fafb08a80e93ef7e79` of `main`.
- **Remote:** `origin` → `freeparkingNY2012/freeparkingNY2012.github.io`.

## STATUS: DEPLOYED — live site shows the playable game

- **Deploy (2026-12-28):** `main` is at `9fe75d0` "deploy: publish playable
  Drive America build (fix grey screen)". GitHub Pages serves branch `main`
  at `/`; build status **built**. `index.html` blob
  `e8290c0e9e6905cf784c686168383466f3f78b75` (398 KB) = built
  `dist/drive-america.html`.
- **Grey-screen fix:** the deployed build previously only ran a placeholder
  boot sequence in `src/main.js` that showed a loading screen and never
  started a game. `src/main.js` was rewritten to boot a real playable
  top-down driving game: deterministic procedural world (road network,
  terrain, districts/buildings), fixed-timestep vehicle physics simulation,
  Canvas 2D rendering with camera follow, HUD (speed/gear/rpm/distance/
  arrival), start/goal markers, keyboard (arrows/WASD, R restart) and touch
  controls. Committed `3a8e3d6` on the session branch.
- **Smoke test:** jsdom harness drives real animation frames — accelerates,
  steers, brakes, restarts; zero runtime errors. Full `npm test` **795/795**.

## Completed work

### Phases 1–7 — ALL DONE

All 100 leaf tasks in TASKS.md up through Phase 7 are implemented, tested,
committed, labeled `status:done`, and traced in REQUIREMENT_TRACEABILITY.md.
Final Phase 7 tasks: 7.1.1.1 (perf detect), 7.1.2.1 (perf benchmark),
7.1.3.1 (perf recommend), 7.2.1.1 (perf adaptive controller),
7.2.2.1 (tier presets).

### Specification and documentation bootstrap (Phase 1.1) — DONE

- `SPEC.md` preserved with **1,645 individually numbered requirements**
  (PROD/SYS/WRL/VEH/VIS/PHY/OPT/INP/UX/PERF/AUD/TST) via
  `tools/assign_requirement_ids.py`; assignment is idempotent.
- `REQUIREMENT_TRACEABILITY.md` generated (all requirements at status
  `Proposed`); updater tool `tools/update_traceability.py` in place.

### Build pipeline — DONE

- `tools/build.js` (dependency-free): concatenates explicit `MODULE_ORDER`
  (76 src modules, core→ui→main), inlines the stylesheet, writes
  `dist/drive-america.html`; fails if any src module is unlisted.
- `tools/validate_artifact.js`: artifact is self-contained (no WASM, no
  remote dependencies). `npm run build` + `npm run validate` both pass.

## Test suite

`npm test` → **795/795 passing** (`node --test`). Suites cover core, world,
vehicle physics, render, UI, audio, perf, and tiers.

## Remaining work

**Phase 8** (5 leaf tasks, issues ready in `tools/issue_map.json`):
8.1.1.1→329, 8.1.2.1→330, 8.2.1.1→332, 8.2.2.1→333, 8.2.3.1→335.
See NEXT_TASK.md.
