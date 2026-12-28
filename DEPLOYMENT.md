# DRIVE AMERICA — Deployment

The game is deployed as a **static site on GitHub Pages** with no server, no
build step on the host, and no runtime network access (SYS-0004).

## Hosting configuration

- **Host:** GitHub Pages (`https://freeparkingNY2012.github.io/`)
- **Source:** branch `main`, path `/` (legacy build, public)
- **Artifact:** `index.html` at the repository root — the deploy copy of the
  built `dist/drive-america.html` (see `BUILD.md`).

## Why this works under static hosting

- **Artifact placement:** the entire game is a single HTML file at the site
  root, so Pages serves it directly at `/` with no rewrite rules.
- **No server dependencies:** no backend, no SSR, no server-side config. The
  file is plain static HTML/CSS/JS.
- **Offline behavior:** all CSS and JS are inlined; there are no external
  scripts, fonts, images, or fetch calls. The artifact validator
  (`tools/validate_artifact.js`) enforces this — the build fails if any remote
  reference is introduced. The game runs with the network fully offline.

## Deployment procedure

1. Build and validate:
   ```
   npm test && npm run build && npm run validate
   ```
2. Publish the artifact:
   ```
   cp dist/drive-america.html index.html
   git add index.html && git commit -m "deploy: ..."
   git push origin main
   ```
   (When deploying from a session branch, merge the branch into `main` and
   push `main` — GitHub Pages cannot be repointed via the API with a
   restricted token.)
3. Wait for the Pages rebuild and confirm:
   ```
   gh api repos/freeparkingNY2012/freeparkingNY2012.github.io/pages --jq '.status'
   ```
   Status must report `built` (or `deployed`).
4. Verify the served artifact matches the built file:
   ```
   gh api "repos/freeparkingNY2012/freeparkingNY2012.github.io/contents/index.html?ref=main" --jq '.sha'
   git hash-object dist/drive-america.html
   ```
   The blob SHAs must match.

## Verified deployment (2026-12-28)

- `main` tip: `bd212d7` — "deploy: restore playable top-down driving build
  (2D canvas, works without WebGL)".
- Pages status: `built`.
- Served `index.html` blob: `e8290c0e9e6905cf784c686168383466f3f78b75`
  (398,075 bytes), identical to the built artifact.
- Smoke-tested the served file in a DOM harness: world generates, the game
  loop starts, the car accelerates/steers/brakes — no runtime errors.

## Notes

- The deployed build is the Canvas 2D playable game. It runs in any browser
  without WebGL, which keeps the static-host deployment robust.
- Pages rebuilds automatically on every push to the serving branch; a build
  that is still `building` serves the previous artifact until it completes.
