# Drive America — Next Task (current after v0.1.25)

Base: `arena/dffabef2-freeparkingny2012-github-io`, v0.1.25. Verified gates:
115/115 Node tests, standalone build/check, real gallery captures, and the seven
scenario automated Chromium smoke report in `docs/validation/browser.json`.

## Ready feature backlog
1. **2.2.2.1 / 2.2.2.2 — interchange ramps and bridge/tunnel placement rules
   [WRL-003]**. Prototype pure road-graph geometry first, then connect it to
   chunk rendering, surface/collision data, and traffic routing. Measure before
   claiming a finished interchange.
2. **4.2 / VIS advanced techniques — measured prototypes only**: reflections or
   post-chain evaluation [VIS-007/VIS-008], with compatibility and frame-time
   results before integration.
3. **Manufacturer-sourced roster expansion [VEH-001]**: add categories only with
   provenance and confidence labels; never present invented figures as verified.

## Validation still owed (do not fabricate)
Natural two-minute drive and chunk-boundary feel; garage/seed/weather natural
sweep; fully natural police bust; physical gamepad/touch/wheel checks; perf
overlay vs benchmark correlation; auto-step-down soak; live GitHub Pages
in-browser confirmation. See `docs/validation/browser.json` for the exact
automated scope and `TEST_PLAN.md` for the manual checklist.

After every gameplay/render change, run `npm test`, `npm run build`,
`npm run gallery`, `npm run gallery:check`, and `npm run validate:browser`.
