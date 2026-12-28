# Drive America — Next Task (exact, claimable cold)

## 6.1.2.2.3 — Lane changes (overtake v1) (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 — spaced single mutations only.
- **Objective:** pure follower lane-change in src/traffic.js. Roads are
  single-lane-per-direction (LANE_OFFSET 3.1), so v1 = overtake move:
  agent.lane {state:'in'|'out'|'passing'|'returning', lateral} mutated
  in advanceRouteFollower when options.agents supplied. Leader =
  agent ahead in corridor slower than targetSpeed; oncoming = opposite
  heading within 70 m corridor blocks the move. Lateral eases at
  ~2.2 m/s toward opposing lane (-2*LANE_OFFSET rel. heading), holds
  while passing, returns when clear. Suppress near turns (|heading
  error|>0.5) and low speed. Effective waypoint shifted laterally by
  current lateral so renderer needs no change. Export decideLaneChange
  + lateralOffsetFor for tests.
- **Acceptance:** unit tests (blocked follower initiates, oncoming
  blocks, pass completes and returns to lane, suppressions respected,
  agents without options.agents behave exactly as before); main.js
  passes traffic agents into advanceRouteFollower options.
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

### Other ready leaves after 6.1.2.2.3
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation · key remapping/per-device profiles
(7.3 backlog) · bridges/tunnels rules (2.2.2.2).
