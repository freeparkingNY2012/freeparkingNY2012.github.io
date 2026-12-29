# Next Task

**Goal:** make the existing driving prototype dependable before adding features.

Ordered next steps:
1. **Browser coverage of controls.** Extend `tools/smoke/browser_smoke.js` to check that steering (A/D) changes heading and that braking (S) reduces speed. Assert on the simulation state, not on pixels. Expose a read-only debug snapshot on `window` for the test, or read the HUD if that is simpler.
2. **Reconcile requirement traceability.** Regenerate `REQUIREMENT_TRACEABILITY.md` from `SPEC.md` with the current tools, and map only features that have real tests or real behaviour.
3. **Menu and flow check.** Confirm that the boot, menu, garage, and world-entry screens reach driving without a dead end. Add a browser test for it.
4. **Then** pick the next SPEC feature from `ROADMAP.md`.

Validation for every step: `npm test`, `npm run build`, `npm run validate`, and the browser smoke test with `CHROME_PATH` set.
