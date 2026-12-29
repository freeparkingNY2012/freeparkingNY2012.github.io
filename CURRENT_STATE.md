# Drive America — Current State (verified, no fabrications)

## Session 2026-12-29 (remediation, branch arena/64186e6a): direct-to-main "deploy: publish…" series; hand-authored DA-engine index.html
- What is live: after PRs #365 and #366 landed, `main` received ~17 direct
  `deploy: publish Drive America build …` commits (author "Drive America
  <drive-america@localhost>", co-authored by arena-ai-coding-agent[bot]).
  They are NOT PRs, were never CI-gated, and incrementally replaced the
  built three.js `index.html` with a hand-authored single-file WebGL2 game
  ("DA engine"; inline modules like `// ===== src/perf/detect.js =====`;
  ~51 sections). Verified via `git log`/`git show` on `origin/main`.
- CI was red on `main` from 8a50a27 through 297526f (GitHub Actions runs
  52419767636, 52419992003, 52429848645 — all failure: tests/build pass,
  the "committed artifact == fresh build" gate cannot pass for a
  hand-authored file).
- The DA-engine's module sources are NOT present in this repository (5 of
  51 section paths coincide with in-repo files, none of which match; e.g.
  `src/perf/detect.js` does not exist here). The single `index.html` is the
  only checked-in copy of that codebase. It has no unit tests and its
  gameplay has not had a browser pass in this environment (no browser
  binary available).
- What this remediation does (branch arena/64186e6a):
  - `npm run build` no longer writes `index.html`; it builds only
    `dist/drive-america.html` (three.js line, unchanged).
  - `npm run verify` = unit tests + build + standalone gate on
    `dist/drive-america.html` AND on committed `index.html` + compile-only
    inline-script syntax gate (`tools/check-inline-scripts.mjs`,
    vm.Script; body never executes).
  - CI mirrors that; the "artifact == fresh build" gate is removed.
  - `index.html`'s no-WebGL2 panel now links `fallback-2d.html` (the 2D
    drive was the pre-DA-engine behavior of that screen).
  - The DA-engine ships as source (hand-maintained); it is gated on
    self-containment + parse only. It is NOT tested and NOT claimed to be.
- Still owed / decisions pending (tracked in #369):
  whether the DA engine's sources get extracted into `src/` under tests or
  the engine is retired in favor of the three.js line; who owns the
  direct-to-main deploy flow with respect to PR review; whether `index.html`
  should eventually become a build artifact of one track or the other.
  Destructive options (replacing or force-pushing `main`) were NOT taken
  and need explicit maintainer approval.
- `dist/drive-america.html` remains the three.js build of record for that
  line; it is not what Pages serves.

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
- `npm test` ✅ **145/145** combined suites (Node) —
  determinism, physics, load transfer, saves/progress, traffic routing,
  signals (phase machine, stop-on-red, lamp/head mapping), lane changes,
  **junction yield (5.1.3.1 resolver in `src/traffic/intersections.js` +
  unsignalized competitor yield in `src/traffic.js`)**, **keymap v1**,
  **LOD policy (`src/traffic/lod.js`)**, save migration, cockpit mapping,
  vehicles/ADR-005 schema, cockpit/soak suites.
- `npm run verify` ✅ artifact match on every merged PR since rc.1.
- CI (`.github/workflows/ci.yml`, job `verify`) green on every merged PR
  this period: #342, #343, #344, #354, #355, #356, #357, #358, #359, #360.

## Shipped content (all on `main`, all labelled honestly)

Procedural chunk-streamed world (7 district types), shipped garage roster
6 entries incl. manufacturer-sourced 2020 C8 (0.9) + American half-ton
pickup (0.35); ADR-005 backlog roster `src/js` at 9 (C8-era muscle/Supra/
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
- **Build stamp reads `0.2.11-rc.1` while serving post-rc.1 content** —
  deliberate (version not bumped pending the open v0.2.24 line in PR #345);
  documented caveat in DEPLOYMENT.md and LIMITATIONS.md.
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

- **PR #345** (v0.2.11–v0.2.23, another session's branch) — duplicates the
  key-remap work merged in #344 and likely conflicts heavily on merge;
  deliberately left untouched; flagged in LIMITATIONS.md and to the
  maintainer. Version-line collision awaits its resolution.
- **Verification-owed** #1/#4/#7/#8/#14 — no browser/device in sandbox.
- **#35** stays open for the player-facing HUD right-of-way indication;
  **#36** police outcome depth; **#12/#42** post-fx probe awaits measured
  go/no-go; **OPT-007** streaming budgets unmeasured (#8).
- **#345 dependency:** LOD call-site wiring, police patrol + pursuit adoption, and wiring the
  5.1.3.1 intersection resolver into the live traffic loop should wait
  until #345's blast radius is known; `src/traffic.js` itself is untouched
  by #345.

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
