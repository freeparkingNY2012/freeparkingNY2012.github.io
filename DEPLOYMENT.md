# Deployment — GitHub Pages (Drive America)

Task 8.1.2.1 · Requirement SYS-0004 · Status: documented + validated 2026-12-28.
This document describes the deployment path and what "live and offline" means
for this project. It claims a **static host serving the artifact**, nothing
more — see "Owed verification" below.

## The artifact

- The Pages site serves the root **`index.html` at repository root on
  `main`**. As of 2026-12-29, `index.html` is the hand-authored single-file
  WebGL2 game ("DA engine") — it is source, not build output. It was landed
  by the direct `deploy: publish …` commits on `main` (see CURRENT_STATE.md
  2026-12-29 and DECISIONS.md) and is self-contained (no external runtime
  references; verified by `npm run check` against it).
- The three.js procedural line builds with `npm run build` →
  `dist/drive-america.html`. `dist/` is git-ignored; the build no longer
  writes `index.html`.
- `npm run check` (`tools/check-standalone.mjs`) proves: no WebAssembly, no
  external runtime references (scripts/styles/images/fonts/fetches). It runs
  on both `dist/drive-america.html` and the committed `index.html`.
- `npm run verify` runs the full test suite, the build, the standalone gate
  on both files, and a compile-only inline-script syntax check of
  `index.html`. It does NOT prove `index.html` matches any build (it is not
  built) and it does NOT exercise gameplay — see CURRENT_STATE.md and
  LIMITATIONS.md for what is and is not verified.

## Hosting facts (as configured on GitHub)

- Pages source: **deploy from branch `main`, folder `/`** → serves the root
  `index.html` (task 1.2.2.1, SYS-004).
- `dist/` is git-ignored and is not the Pages artifact; root `index.html` is.
- Serving path: https://freeparkingny2012.github.io/ (root).
- Deploy latency: whatever Pages' usual branch rebuild takes (typically a
  couple of minutes) after a merge to `main`. No CI deploy job is required
  or wanted (non-goal of 8.2.x).

## What "offline at runtime" means here

- After the single HTML file arrives, nothing is fetched: no CDNs, no fonts,
  no images, no API calls, no Web Workers over network, no modules/imports
  over network. Save data lives in the browser's `localStorage` only
  (versioned v2 schema with migration, see save.js/ADR-006).
- Works under any static file host or `file://` that can serve a ~1 MB HTML
  page with hardware WebGL2 — the Pages URL adds no behaviour that a local
  `npm run check` cannot prove about references.

## Smoke-check recipe (read-only)

1. Fetch https://freeparkingny2012.github.io/ and confirm:
   - title/H1 "Drive America"; footer banner `Build <version> · three.js
     bundled inline (MIT) · all world/audio procedural …`;
   - garage renders the current `VEHICLES` roster (as of 2026-12-28: Heritage
     Muscle Coupe, Family Daily Sedan, American Half-Ton Pickup, 2020 C8
     Stingray (0.9, manufacturer-sourced), Sport Compact, Patrol SUV);
   - Settings shows the "Primary key bindings / Rebind" section;
   - no error page from Pages (404/405/“file not found”).
2. `npm run check` on a fresh checkout for the static-reference scan.

Results 2026-12-28 (this validation): Pages serves **Build 0.2.11-rc.1** with
post-rc.1 content already visible (half-ton pickup in garage; key-bindings
section) — see the honest caveat below. Renderer line reports ANGLE /
OpenGL ES 3.2 (1920×993). The page is fully self-describing; no missing
assets observed in the fetched markup.

> **Build-stamp caveat (honest):** the `Build …` stamp reads `0.2.11-rc.1`
> because the version was not bumped while rapid post-rc.1 merges landed
> (#344 key remap, #354 intersection resolver, #355 right-of-way + roster,
> #356 LOD policy) to avoid colliding with the in-flight v0.2.24 line in open
> PR #345 (which re-versions the package). The stamp therefore *understates*
> the served content. The stamp will catch up when the version line settles;
> until then "what is Pages serving" is answered by fetching the page, not
> by the stamp.

## No-WebGL fallback (added 2026-12-28)

`fallback-2d.html` at the repo root is the legacy v0.1.4-era 2D top-down
build, preserved verbatim for browsers where the 3D game cannot run. The
DA-engine's "WebGL2 not supported" screen links to it (since 2026-12-29). It is self-contained
(no network), older (its own feature set), and its in-game behaviour has
never had a browser pass either — label it, do not claim otherwise.
Primary product remains `index.html`.

## Rollback

Static artifact → rollback = revert the merge commit on `main` (Pages
rebuilds). No state to migrate; saves are per-browser localStorage with
tolerant migration, independent of deployment.

## Owed verification (never claim otherwise)

- Real browser/device boot + play pass of the live URL — open under #1/#7
  (Pages build is *served and self-consistent*; it has not been driven by a
  human/device in this sandbox). Visuals, audio, input, FPS, mobile — all
  unclaimed until a browser pass completes.
- The 2026-12-28 check above is a markup fetch, not a runtime measurement.
