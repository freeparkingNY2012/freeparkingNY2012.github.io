# Drive America — Next Task (exact, claimable cold)

## 5.5.2.1 — Post-processing prototype (measured)
- **Requirements:** VIS-008 · **GitHub:** #12 · **Phase:** 5.5 advanced visuals
- **Objective:** Prototype a post chain (vignette + optional FXAA) behind a
  settings toggle (default OFF), with honest measurement guidance.
- **Exact scope:**
  1. Use three/addons EffectComposer + RenderPass + ShaderPass with a
     small custom final shader (vignette + subtle grain); FXAA pass
     optional behind the same toggle. All post imports must stay inside
     the shipped line (module-boundary guard test must stay green).
  2. Composer creation is fail-safe: any construction/render exception
     falls back to the plain renderer path permanently for the session.
  3. Settings toggle `postFx` (persisted, sanitized in migrateSave);
     resize handling for composer.setSize; pixel-ratio capped for the
     post chain. HUD/overlay DOM unaffected (canvas-only effect).
  4. Record honestly in docs: bundle builds + gate passes here; actual
     visual quality and FPS cost are measured only in a real browser
     (#1/#6) — do not claim numbers from this sandbox.
- **Non-goals:** bloom/SMAA (separate leaves if wanted), volumetrics,
  reflections/probes (5.5.1.1/5.5.3.1), changing default look.
- **Expected files:** `src/main.js` (render loop + settings), maybe
  `src/postfx.js` (pure toggle/sanitize helpers + shader strings),
  `src/save.js`, `index.template.html`, tests for the pure helpers, docs.
- **Acceptance:** pure-helper tests (sanitize/toggle defaults); build +
  gate + verify green; with toggle off the render path is byte-identical
  behaviour to v0.2.16. Browser visual/FPS measurement owed #1/#6.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** addon imports increase bundle size — report the
  delta honestly; removing the toggle/composer restores v0.2.16 path.
- **Claim:** comment on #12 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 5.5.2.1
#25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec
validation · merging the two physics models (own leaf, high risk) ·
garage tuning unlocks · tunnels only with a ridge-crossing design.
