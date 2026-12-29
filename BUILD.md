# DRIVE AMERICA — Build Process

The game ships as **one self-contained HTML file** with no backend, no WASM,
and no remote runtime dependencies (SYS-0001, SYS-0003, SYS-0004). This document
describes how the artifact is produced, validated, and deployed.

## Pipeline overview

```
src/**  (76 ES modules, core → world → render → vehicle → traffic → audio → ui → main)
   │
   ▼  node tools/build.js
dist/drive-america.html   (single file: inline CSS + inline JS bundle)
   │
   ▼  node tools/validate_artifact.js
artifact gate: self-contained, no WASM, no remote references
   │
   ▼  cp dist/drive-america.html index.html   (deploy copy)
index.html on branch main  →  GitHub Pages (branch main, path /)
```

## 1. Build — `npm run build`

`tools/build.js` is **dependency-free** (Node standard library only):

1. Reads the explicit `MODULE_ORDER` list in `tools/build.js` — the canonical
   dependency order of all 76 source modules (core → ui → main).
2. **Fails the build if any file under `src/` is missing from `MODULE_ORDER`**
   or listed more than once — the bundle can never silently drop or reorder a
   module.
3. Concatenates the modules into one IIFE bundle assigning the `DA` namespace,
   inlines `src/styles/main.css` into a `<style>` block, wraps everything in
   the `dist/drive-america.html` page shell (`#da-root` container).
4. Writes `dist/drive-america.html`.

The bundle auto-boots on `DOMContentLoaded`: it generates the procedural world
and starts the game loop (see `src/main.js`).

## 2. Validate — `npm run validate`

`tools/validate_artifact.js` gates the artifact before release:

- Exactly one self-contained HTML file.
- **No WASM** references.
- **No remote dependencies**: no `http(s)://` script/link/img/source imports,
  no external font or asset URLs.
- Expected DOM mount points and the inline bundle are present.

The build does not pass unless the validator passes.

## 3. Test — `npm test`

`node --test` over `tests/unit/**` and `tests/integration/**` (795 tests as of
the Phase 7 completion). UI tests load modules through the vm-sandbox loader
pattern; cross-realm values are JSON-normalized before comparison.

## 4. Deploy

GitHub Pages serves **branch `main`, path `/`** (legacy build, public). The
deploy copy is `index.html` at the repo root:

1. `npm run build && npm run validate`
2. `cp dist/drive-america.html index.html`
3. Commit `index.html` and push to `main` (directly or via a merge from the
   session branch). GitHub Pages rebuilds automatically; check
   `gh api repos/<owner>/<repo>/pages --jq '.status'` until it reports
   `built`.

No server, no runtime network access: the deployed file is fully offline.
See `DEPLOYMENT.md` for the full deployment checklist.

## Rebuilding after source changes

Always run the full gate before deploying:

```
npm test && npm run build && npm run validate
```
