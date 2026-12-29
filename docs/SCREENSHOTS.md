# README gameplay screenshots

## Current evidence

The README gallery shows real browser captures of the latest standalone
`main` artifact, not stock images, AI-generated imagery, or mocked gameplay.

- **Source ref:** `origin/main`
- **Source commit:** `bd212d72df956f4551fd9897788e8632454cf839`
- **Artifact:** `index.html` from that commit (Canvas 2D top-down gameplay)
- **Capture:** headless Chromium, 1280×720, keyboard input only; no game state
  was injected
- **Browser errors:** none in the final capture
- **Machine-readable evidence:** `screenshots/manifest.json`

| Frame | File |
| --- | --- |
| Start / stationary vehicle | `screenshots/latest-main-start.png` |
| Driving under throttle | `screenshots/latest-main-driving.png` |
| Turning under throttle | `screenshots/latest-main-turning.png` |

These images document the Canvas 2D build at the source commit above. They do
not claim that the branch's older Three.js renderer has the same appearance.

## Refresh after gameplay or rendering changes

Contributors should refresh the gallery in the same pull request as gameplay
or rendering changes so the README does not silently go stale.

1. Fetch the latest `main` and choose the artifact to capture. Use
   `--ref origin/main` for latest main, or `--ref HEAD` for the current
   checkout's standalone artifact.
2. Install the optional browser tooling; it is not needed for the normal
   build or test suite:

   ```bash
   npm install --no-save puppeteer-core
   ```

3. Point to a local Chrome/Chromium executable and run the capture command:

   ```bash
   CHROME_PATH=/path/to/chrome npm run screenshots -- --ref origin/main
   ```

   The script reads `index.html` from the requested Git ref, opens it locally,
   waits for the real game, sends ArrowUp/ArrowRight input, and writes the
   three PNGs plus `manifest.json` under `docs/screenshots/`.
4. Review the images and manifest, including `browserErrors`, then commit the
   README, documentation, images, and capture script together. Do not commit
   captures from a different commit without updating the source metadata.

## Capture rules

- Use actual rendered gameplay; never substitute stock or generated images.
- Record the exact source commit and keep `manifest.json` with the images.
- Do not describe the Canvas 2D fallback as a 3D/WebGL validation pass.
- If a browser is unavailable, leave the refresh as an explicit owed task
  rather than presenting an old screenshot as newly verified.

## Observed visual follow-up

An exploratory high-speed capture from the same source commit showed the
speed and gear HUD labels overlapping at approximately 129 km/h. This is a
visual QA issue in that build, not something the screenshot workflow fixes;
it remains queued for a rendering/HUD correction and browser re-check.
