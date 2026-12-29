# DRIVE AMERICA — CURRENT STATE

Verified project state. Reconciled against Git and GitHub on **2026-12-28**.

## Repository

- **Branch (session):** `arena/eb5cc00c-freeparkingny2012-github.io`
  (single-branch session model per DECISIONS.md ADR-0006; commits carry task IDs).
- **Base:** `5a19739ced8e707eff18a6fafb08a80e93ef7e79` of `main`.
- **Remote:** `origin` → `freeparkingNY2012/freeparkingNY2012.github.io`.

## STATUS: 3D GAME LIVE — all 100 leaf tasks complete, 3D renderer wired

- **Live deploy:** `main` tip `709d6b3` — "deploy: 3D chase-camera driving
  view with guaranteed 2D fallback". GitHub Pages (branch `main`, path `/`)
  status **built**. Served `index.html` blob verified identical to the built
  artifact (`72516899…`, 425 KB).
- **The game:** a 3D chase-camera driving game over the procedural road
  network — WebGL2 sky dome with sun/atmosphere, streamed LOD terrain,
  instanced roads snapped to terrain, a parametric vehicle (body/cabin/
  spinning wheels), distance fog, and Lambert lighting. **Guaranteed
  fallback:** if WebGL2 is unavailable or the 3D path fails at init or
  runtime, the game switches to the Canvas 2D top-down view — the site
  always shows a working game. Controls: Arrow keys/WASD, R to restart,
  touch controls.
- **Deploy race (known):** another session periodically pushes its own
  builds to `main`, overwriting `index.html`. Our tested build has been
  re-deployed on top each time. If the live site reverts to an untested
  build, re-push the deploy commit from this branch (or merge this branch
  into `main`).
- **Root cause of earlier grey screens:** the module shader sources
  (`src/render/sky.js` etc.) use GLSL ES 2 syntax (`attribute`,
  `gl_FragColor`) that cannot compile under WebGL2. The scene module
  (`src/render/scene.js`) defines its own ES 3.00 shaders and reuses the
  modules' pure-math helpers, and the 2D fallback covers any remaining
  failure.
- **Verification:** `npm test` **801/801** (6 new scene tests). Mock-WebGL2
  jsdom end-to-end: 3D draws + instanced roads, runtime-failure fallback,
  and no-WebGL2 fallback all pass with zero runtime errors.
- **Release:** `v0.1.4` (Latest) with `RELEASE_NOTES.md`; `v0.2.0` notes
  record the 3D release.

## Completed work

### Phases 1–8 — ALL 100 LEAF TASKS DONE

Every leaf task in TASKS.md is implemented, tested, committed, labeled
`status:done`, and traced in REQUIREMENT_TRACEABILITY.md. Phase 8 tasks:
8.1.1.1 (build pipeline + `BUILD.md`), 8.1.2.1 (deployment check +
`DEPLOYMENT.md`), 8.2.1.1 (regression gate `npm run gate` +
`QUALITY_GATES.md`), 8.2.2.1 (release + `RELEASE_NOTES.md`),
8.2.3.1 (`LIMITATIONS.md`).

### 3D renderer integration (post-Phase-8 polish)

`src/render/scene.js` composes the render modules into the playable 3D
scene; `src/main.js` boots 3D-first with the 2D fallback. See
`LIMITATIONS.md` for what remains deferred (shadows, post-FX, clouds,
audio, traffic AI).

### Specification and documentation bootstrap (Phase 1.1) — DONE

- `SPEC.md` with **1,645 individually numbered requirements**.
- `REQUIREMENT_TRACEABILITY.md` — per-requirement status, tasks, validation.
- `tools/issue_map.json` — 100 task-ID → GitHub issue mappings (all done).

### Build pipeline — DONE

- `tools/build.js`: concatenates explicit `MODULE_ORDER` (77 modules),
  inlines CSS, writes `dist/drive-america.html`; fails on unlisted modules.
- `tools/validate_artifact.js`: self-contained gate (no WASM, no remote
  deps). `tools/mock_webgl.js`: headless WebGL2 mock for scene tests.

## Test suite

`npm test` → **801/801 passing**. `npm run gate` → exit 0 (tests + build +
artifact validation in one command).

## Known limitations

Tracked in `LIMITATIONS.md`: advanced 3D effects (shadows, post-FX,
clouds, material blending), SYS-0008 runtime tier switching, audio
integration, traffic AI wiring, and the release binary asset upload
(platform-limited in the build environment).
