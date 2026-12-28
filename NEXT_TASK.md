# Drive America — Next Task (exact, claimable cold)

## 5.5.2.1-probe / issue #12 — Post-processing capability probe (next leaf, probe-scoped)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
  NOTE: check main for parallel-agent merges first (fetch + log).
- **Objective:** honest capability probe (no fake post chain): pure
  module src/postfxProbe.js with probePostFx(caps) deciding
  viability of a future bloom/SMAA pass from injected capabilities
  {webgl2, floatRT, halfFloatRT, maxTextureSize, dpr, mobile,
  rendererInfo} -> {viable, tier:'none'|'smaa-only'|'bloom', reasons[]};
  collectCaps(renderer) adapter in main.js reading real GL extensions;
  result shown in the debug panel + boot log line. NO rendering change
  in this leaf — the probe informs the later measured prototype.
- **Acceptance:** unit tests (decision table incl. no-webgl2, no-float,
  low-tier mobile caps, garbage caps safe); probe output visible in
  debug overlay; docs mark VIS-008 as probed-not-implemented.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.

## Done since this file was written
- 3.2.2.1 cockpit (#9) v0.1.8 (main PR #339; this branch's duplicate
  instruments.js implementation dropped in the v0.2.9 reconciliation) ·
  7.1.1.1 HUD presets (#261) v0.1.9 · 2.2.3.1 interchange ramps (#11)
  v0.2.0 · 4.2.2.1 suspension travel/damping + tyre load-sensitivity
  (#10) v0.2.1–v0.2.2 · 4.9.2.1 tyre temp/wear + engine cooling v0.2.3 ·
  3.2.2.2 brake glow + tyre deformation v0.2.4 · 7.4.2.1 audio mix
  v0.2.5 · 3.2.2.3 dirt layering v0.2.6 · 8.3.2.1 benchmark profiles
  v0.2.7 · 4.10.2.1 impact damage v0.2.8 · soak test + verify gate via
  main PR #338 (#28/#47). All on PR #341 (pending review/merge).
  Issues #9/#261/#11 closes were anti-spam-refused 2026-12-28 — retry
  spaced, once each. NOTE: main's proposed 4.2.2.1-remainder leaf is
  already superseded by this branch's v0.2.1/v0.2.2 implementation.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after #12 probe
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation · key remapping/per-device profiles
(7.3 backlog) · bridges/tunnels rules (2.2.2.2).
