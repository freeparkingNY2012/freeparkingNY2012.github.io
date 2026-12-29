# Browser validation

`npm run validate:browser` builds on the standalone `index.html` and runs real
Chromium/SwiftShader scenarios. The latest report is `browser.json`.

Covered automatically: pause/resume, save reload, low-quality renderer settings,
road-surface transitions and emitted roadside/signal/barrier clearance (including
barrier endpoints), scatter-collider footprints, four district chunk streams,
speeding pursuit and bust/R restart, and reset-save. The report records zero console errors and the exact
artifact SHA-256. Pure tests separately cover 324 signal heads and 972 lamps.

The district checks use scripted road-grid teleports, and the bust check uses a
close-range police setup after a natural pursuit. They are smoke tests, not
claims of natural long-distance driving or physical gamepad/touch/hardware
validation. Those remain in TASKS.md phase 9.

Run after gameplay changes:

```bash
npm run build
npm run validate:browser
npm run gallery          # refresh the README captures for the same build
npm run gallery:check
```
