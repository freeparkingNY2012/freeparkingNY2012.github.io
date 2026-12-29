# Drive America — Current State (verified, no fabrications)

## Session 2026-12-29 (d): PR #345 converges to the split contract; pursuit + LOD live in /3d.html (v0.2.33)
- Branch merged main #375/#376 and adopted ADR-012: build writes `dist/` only;
  `3d.html` refreshed by copy and gated byte-equal (verify + CI `cmp`);
  root `index.html` is the chooser menu (#376), DA engine at `/da-engine.html`;
  neither is build output. Screenshot harness captures fresh `dist/`; CI keeps
  committing frames to `screenshots/`.
- v0.2.31 pursuit-policy adoption and v0.2.32 traffic-LOD adoption now ship
  in the served three.js build. PR #345 mergeable again after convergence.

## Session 2026-12-29 (c): choose-a-build page at / (side-by-side playtest for the maintainer)
- `/` is now a static chooser menu linking `/da-engine.html` (DA engine) and
  `/3d.html` (three.js build); keys `1`/`2` switch builds. The old hand-
  authored game file was `git mv`'d to `da-engine.html`; bytes unchanged.
  Cross-links added on both builds' menus (built game → /da-engine.html via
  `index.template.html`; DA engine → /3d.html).
- CI/verify gates updated to match: build → `dist/` only; standalone gates on
  dist, chooser (1 KB floor), da-engine.html, 3d.html; inline-script parse
  gates on `index.html` and `da-engine.html`; `3d.html` == fresh build (`cmp`).
- Verified on branch: `npm test` 158/158; `npm run verify` PASSED (tests,
  build, standalone ×4, syntax ×2, `3d.html == dist`).
- NOT verified: gameplay of either build; chooser keys `1`/`2` behavior in a
  browser (static page; 4-line script).
- CAVEAT: the `deploy: publish …` automation pushes its own `index.html` and
  can overwrite the menu (restore from git); it cannot touch
  `/da-engine.html` or `/3d.html`.
- Decision still pending (#369): which build stays at `/` after playtest.

## Session 2026-12-29 (b): side-by-side deploy — both builds live; CI contract split
- Both builds are live for the maintainer's comparison decision (#369):
  `/` = DA engine (hand-authored, maintained as source; boot panel now links
  `/3d.html`); `/3d.html` = deterministic three.js build from `src/`
  (committed copy; `npm run verify` + CI enforce `3d.html` == fresh
  `dist/drive-america.html` byte-for-byte). Cross-links in both.
- CI/verify contract split (supersedes pre-side-by-side state): the build
  writes `dist/` only and never touches `index.html`; `ci.yml`/`verify` gate
  the hand-authored `index.html` on self-containment (`check-standalone`)
  and compile-only inline-script parse (`check-inline-scripts`), NOT
  byte-equality with a build. The red-CI deploy fight is resolved without
  reverting what is live.
- Verified on branch this session: `npm test` 158/158; `npm run verify`
  PASSED (tests + build + standalone ×3 + inline-script parse + 3d.html══dist);
  `index.html` and `3d.html` both self-contained; `3d.html` byte-identical
  to a fresh build.
- NOT verified here: gameplay of either build in a real browser. The
  /3d.html gameplay claim remains #368's headless-Chromium report
  (25 mph after 6 s throttle), not independently observed. Live fetch after
  merge is required to confirm pages serve (see below).
- Decision pending (#369): which build stays at `/`.


## Session 2026-12-29 (b): side-by-side deploy — both builds live; CI contract split
- Both builds are live for the maintainer's comparison decision (#369):
  `/` = DA engine (hand-authored, maintained as source; boot panel now links
  `/3d.html`); `/3d.html` = deterministic three.js build from `src/`
  (committed copy; `npm run verify` + CI enforce `3d.html` == fresh
  `dist/drive-america.html` byte-for-byte). Cross-links in both.
- CI/verify contract split (supersedes pre-side-by-side state): the build
  writes `dist/` only and never touches `index.html`; `ci.yml`/`verify` gate
  the hand-authored `index.html` on self-containment (`check-standalone`)
  and compile-only inline-script parse (`check-inline-scripts`), NOT
  byte-equality with a build. The red-CI deploy fight is resolved without
  reverting what is live.
- Verified on branch this session: `npm test` 158/158; `npm run verify`
  PASSED (tests + build + standalone ×3 + inline-script parse + 3d.html══dist);
  `index.html` and `3d.html` both self-contained; `3d.html` byte-identical
  to a fresh build.
- NOT verified here: gameplay of either build in a real browser. The
  /3d.html gameplay claim remains #368's headless-Chromium report
  (25 mph after 6 s throttle), not independently observed. Live fetch after
  merge is required to confirm pages serve (see below).
- Decision pending (#369): which build stays at `/`.

## Session 2026-12-29 (record): direct-to-main "deploy: publish…" series; DA engine live briefly, retired via #368
- What happened: after PRs #365 (three.js restore) and #366 (slow-frame fix)
  merged, `main` accumulated ~17 direct `deploy: publish Drive America build …`
  commits (56551c8 → dadfb04; author "Drive America <drive-america@localhost>",
  co-author arena-ai-coding-agent[bot]). They replaced the built three.js
  `index.html` with a hand-authored single-file WebGL2 game ("DA engine"; inline
  module banners `// ===== src/perf/detect.js =====`, ~51 sections) whose module
  sources were never in this repository. Touch controls, live settings panel,
  traffic lane changes, gamepad support, rain weather — all shipped this way.
- Cost: CI was red on `main` from 8a50a27 through dadfb04 (runs 52419767636,
  52419992003, 52429848645, 52430473270 — failure: the "committed artifact ==
  fresh build" gate cannot pass for a hand-authored file). The DA engine had no
  tests and never had an in-repo gameplay verification; no browser binary was
  available to this build environment.
- Resolution: PR #368 ("Fix stale GitHub Pages build; remove dead touch UI
  module", merged 84d745a 2026-12-29) regenerated `index.html` from the three.js
  sources, removed dead `src/ui/app.js`. CI green on `main` (run 52430689443);
  Pages rebuilt; verify PASS reported (158 tests; deterministic build; headless
  Chromium reported 25 mph after 6 s throttle, 21 mph via on-screen GAS).
  The DA engine is no longer served; it survives only in `main` history
  (56551c8..dadfb04). No release was ever cut from those builds.
- The remediation branch for the red CI (arena/64186e6a, PR #370) was rewritten
  onto current `main` and now carries only this record + ADR-010 + the
  LIMITATIONS note. It does NOT change tooling, gates, or index.html.
- INCIDENT DEBT / decisions (tracked in #369): DA engine had no sources in-repo
  and no tests — retired, not extracted (extraction would require re-authoring
  ~51 modules). Open: policy for direct `deploy: publish` commits vs PR review;
  whether future feature work lands via PR against the three.js sources.

## Session note (branch arena/aa48883f): slow-frame driving and browser smoke test
- Three.js build (`src/main.js`): the frame cap was 0.1 s with a fixed 4 substeps, so the car ran in slow motion below ~10 fps. Frames now simulate up to 0.25 s, and substeps rise to keep each at or below 1/240 s. At normal frame rates the substep count stays at 4.
- `tools/smoke/browser_smoke.cjs` (not in `npm test`; needs a Chromium binary via `CHROME_PATH`): loads the artifact, clicks Enter then Free Drive, holds W for 6 s, and checks the HUD speed (`#speedNum`) is above 15. Last run: 16 mph, no console errors.
- Not yet measured: a before/after comparison of the frame-cap change on the 3D build, and performance at normal frame rates.
- The 2D canvas prototype was superseded by main's 3D line and is no longer changed on this branch.


## Incident 2026-12-28 — main force-pushed to the 2D build; recovery on this branch
- `main` was force-pushed to `bd212d7` ("restore playable top-down driving
  build (2D canvas, works without WebGL)", v0.1.4-era tree) and release
  `v0.1.4 — Playable release (artifact shipped)` (no assets) was published
  and marked Latest. Every merged PR through #364 was displaced from the
  main branch tip.
- Recovery here: the three.js tree was restored from
  `origin/arena/4c62d6b1-freeparkingny2012-github-io` (c13ae02 == content of
  pre-incident main); this branch re-lands it as a merge (no history
  rewrite). `index.html` rebuilt with a fallback link; `fallback-2d.html`
  preserves the legacy 2D build verbatim for no-WebGL browsers.
- Live Pages serves whatever `main` points at — the restore returns the
  3D game. The v0.1.4 release/tag remains (Latest, no assets): NOT
  modified here — needs a maintainer decision (retag / edit / prerelease).
- Open PRs against the pre-incident main (e.g. #345) are unaffected in
  content but their base comparison will shift after this merge.

# Drive America — Current State (verified, no fabrications)

_Reconciled 2026-12-28 against live Git/GitHub/Pages. Supersedes the
branch-note collage this file held (kept only as a pointer: history is
authoritative in `git log`)._

## Verified in this sandbox (Node only — no browser here)

- `npm ci` · `npm run build` ✅ (~841 KiB single file, no WASM, no external refs)
- `npm run check` ✅ standalone gate (no WASM/network refs)
- `npm test` ✅ **186/186** combined suites (Node, after v0.2.29 merge of PR #345 line) —
  determinism, physics, load transfer, saves/progress, traffic routing,
  signals (phase machine, stop-on-red, lamp/head mapping), lane changes,
  **junction yield (5.1.3.1 resolver in `src/traffic/intersections.js` +
  unsignalized competitor yield in `src/traffic.js`)**, **keymap v1**,
  **LOD policy (`src/traffic/lod.js`)**, save migration, cockpit mapping,
  vehicles/ADR-005 schema, cockpit/soak suites.
- `npm run verify` ✅ artifact match on every merged PR since rc.1.
- **Real-browser captures (CI Chromium):** `.github/workflows/screenshots.yml`
  runs `tools/screenshots.mjs` on every push (menu/garage/drive/cockpit/
  night/rain frames committed to `screenshots/`; zero page/console errors
  asserted). Partial #1 evidence — scripted input only, no human playtest.
- CI (`.github/workflows/ci.yml`, job `verify`) green on every merged PR
  this period: #342, #343, #344, #354, #355, #356, #357, #358, #359, #360.

## Shipped content (main + PR #345 line reconciled at v0.2.29; all labelled honestly)

Procedural chunk-streamed world (7 district types), shipped garage roster
7 entries: 6 archetypes (incl. American half-ton pickup + Mid-Engine
Supercar, 0.35) + manufacturer-sourced 2020 C8 `corvette-c8` (0.9); ADR-005 backlog roster `src/js` at 9 (C8-era muscle/Supra/
Model 3 + Ranger/Charger-1969/Outback wagon) — retained for the future
consolidation, NOT wired into the shipped garage. Graph-routed traffic
with district density gating, urban signal compliance + synced signal
heads, lane changes (overtake v1), unsignalized junction right-of-way
(agent-side), police pursuit/bust, cockpit with live instruments (v0.1.8),
six HUD presets (v0.1.9), day-night/weather, 3 cameras, keyboard/gamepad
(rumble, calibrated)/touch input, key remapping v1 (Rebind capture UI +
save migration), procedural WebAudio, versioned localStorage save with
lifetime progress, quality tiers + measured-FPS auto mode + benchmark.

## GitHub.io (Pages) — deployment verified read-only 2026-12-28

- https://freeparkingny2012.github.io/ serves root `index.html` from
  `main`; fetched markup shows the ANGLE/OpenGL ES 3.2 renderer line and
  post-rc.1 content (garage: half-ton pickup, C8 0.9; Settings: "Primary
  key bindings / Rebind" section). Deploy path + smoke recipe:
  `DEPLOYMENT.md`.
- **Build stamp:** main still reads `0.2.11-rc.1` while serving post-rc.1
  content; the PR #345 line bumps the combined tree to **0.2.29** at merge
  (this reconciliation) — caveat in DEPLOYMENT.md/LIMITATIONS.md until then.
- **NOT verified by driving** — boot/play/visual/FPS on the live URL
  remains owed under #1/#7 and is never claimed.

## Release

- `v0.2.11-rc.1` pre-release published 2026-12-28 (target `main`,
  `6ea2b85`). **No binary assets** (uploads.github.com unreachable from
  the build sandbox): the body states the standalone is the committed
  `index.html` at the tag, with the rebuild recipe (`npm ci && npm run
  build`, `npm run check`). Pages serves the same file.
- `RELEASE_NOTES.md` carries the v0.2.11-rc.1 entry + Unreleased sections
  for post-rc.1 increments (keymap, right-of-way, roster, LOD, deployment
  check, limitations registry, gate doc).

## Open items (honest)

- **PR #345** (v0.2.11–v0.2.29) reconciled 2026-12-29: duplicate key-remap
  implementations canonicalised to mainline's strict whitelist version
  (other branch's UI/tests adapted, both suites retained); collection ADR
  renumbered ADR-011 at v0.2.30 (mainline ADR-010 = built-artifact contract; ADR-009 = WebGPU probe). Version 0.2.30.
- **Verification-owed** #1/#4/#7/#8/#14 — no browser/device in sandbox.
- **#35** stays open for the player-facing HUD right-of-way indication;
  **#36** police outcome depth; **#12/#42** post-fx probe awaits measured
  go/no-go; **OPT-007** streaming budgets unmeasured (#8).
- **Post-#345 wiring:** pursuit policy ADOPTED in shipped loop (v0.2.31;
  escape termination + cooldown live, CI scene 08-pursuit). Traffic LOD
  ADOPTED (v0.2.32: `lodPlan` per frame at applied quality; detail1
  slot-staggered accumulated steps; detail2 deferred). Still pending:
  ambient police patrol adoption (`src/traffic/police.js` pure+tested),
  intersection resolver live wiring (unsignalized yield in
  `src/traffic.js` IS live).

## Reconciliation (what changed on 2026-12-28)

Merged: #342 (traceability + issues), #343 (v0.2.11-rc.1), #344 (key remap
v1), #354 (intersections resolver, another session), #355 (junction
yield + roster expansion), #356 (LOD policy), #357 (DEPLOYMENT.md),
#358 (full-traceability sync), #359 (LIMITATIONS.md),
#360 (QUALITY_GATES.md), #361 (state docs), #362 (police patrol policy),
#363 (pursuit policy). Issues closed this period: #330, #332, #335,
#294, #291, #292 (plus earlier #25/#38/#69/#102/#103 under #342).
#295/#296 stay open for game-loop wiring (blocked on #345's src/main.js). Duplicate parallel
work is tracked in LIMITATIONS.md ("debt").
