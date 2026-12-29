# Gameplay gallery

These images are **real captures of the standalone game**, not generated
illustrations. `tools/capture-gallery.mjs` opens `index.html` in Chromium with
software WebGL, drives through the actual menus and keyboard controls, and
writes JPEG captures plus `manifest.json`.

## Refresh after a gameplay/render change

```bash
npm ci
npm run build
npm run gallery
npm run gallery:check
```

The manifest records the build version, SHA-256 of `index.html`, world seed,
capture time, browser/renderer, camera/weather/state for each shot, and any
console/page errors. A capture run fails instead of publishing a gallery if the
browser reports errors. `gallery:check` fails when the manifest no longer
matches the current standalone artifact.

To use an existing Chrome/Chromium binary instead of the bundled headless
browser, set `CHROMIUM_EXECUTABLE=/path/to/chromium`. The npm browser packages
are development dependencies only and are never included in the game bundle.

Contributors can also add their own screenshots under this directory with a
short caption and source build/seed in the manifest or a accompanying note.
Please do not commit large raw video captures or uncleared third-party assets.
