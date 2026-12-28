# Drive America — Next Task (exact, claimable cold)

## Browser/device evidence queue — 9.1.1.x / #1 / #4 / #8 (next, gated)
- **Status:** BLOCKED on a real browser/device — cannot be completed
  from the sandbox. Do NOT fake results. When a human/agent with a
  browser picks this up, run in order: 9.1.1.1 boot→drive 2 min zero
  console errors · 9.1.1.2 chunk-crossing ×4 districts · 9.1.1.3
  garage/settings/weather/night sweep · 9.1.1.4 police loop ·
  9.1.1.5 gamepad+touch · 9.1.1.6 pause/save/reset · 9.1.1.7 perf
  overlay vs benchmark · 9.1.1.8 low-tier sanity · 9.2.1.1 Pages URL
  · 9.2.1.2 record results honestly. Feed findings into the
  technique ledger measures (TECHNIQUE_EVALUATIONS.md).
- **Code backlog state:** exhausted pending browser evidence.
  Remaining ⬜: 2.2.2.2 bridges/tunnels (blocked — no road-grade
  model exists; do not fake placement-only output) and the browser
  queue above. Signal phases already implement junction ROW at
  signalized intersections (shipped v0.1.5/v0.1.6); unsignalized
  priority is a design-risk leaf for after browser playtesting.
- **GitHub housekeeping owed:** follow-up PR for v0.2.11+ still needs
  creating when anti-spam lifts (branch pushed; PR creation refused
  repeatedly 2026-12-28 — spaced single mutations only). Issue
  closes #9/#261/#11 likewise. v0.2.23 folds main PRs #342/#343
  (their v0.2.11-rc.1 consolidation) into this branch's v0.2.22 line.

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

### Merged via main PR #342/#343 (folded into this line at v0.2.23); browser pass still owed
- 4.2.6.2 Slope gravity on grades [PHY-RDS] (#103): stepVehicle env.grade
  (clamped ±0.35, NaN-safe); m·g·grade slope force; brake/handbrake hold at
  standstill; climbs shift static axle load rearward; player feeds
  heading-referenced terrain grade. tests/grade.test.js.
- 4.2.6.1 Per-corner load transfer (#102): state.wheelLoads{fl,fr,rl,rr}
  (sum 1, renormalized); grip stays axle-level by design. tests/wheelLoads.test.js.
- 7.1.2.1 One manufacturer-sourced vehicle (#38): supercar-rwd → 2020
  Corvette Stingray (C8), factory figures with cited sources in vehicles.js
  (MotorTrend/C&D/R&T); aero/gearing/brakes remain labelled estimates;
  confidence 0.9.
- 3.2.3.2 Distinct elevation regimes per road type (#69): interstates use
  long-wavelength 0.75x amplitude (roadCenterElevation, scale 0.0045);
  grid roads keep base terrain.
- 1.2.1.3 WebGPU capability probe (#25): probe/webgpu.html dev-only;
  ADR-009 committed (WebGL2 stays baseline; no runtime numbers claimed).
- 12.1.1.1 WebHID torque FFB research (#45): no-go, documented in
  RESEARCH_WEBHID_FFB.md; ADR-008 stands.
- 7.4.2.1 / #43: interior/exterior acoustic switch — SUPERSEDED on this
  branch by main's v0.2.5 (interiorForCamera/audioMix pure helpers,
  tested). This branch's earlier cabin-filter variant was removed in the
  v0.2.x reconciliation.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Older "ready leaves" — now done (merged v0.2.23)
#12 post-processing probe (v0.2.17) · #25 WebGPU probe + #45 WebHID research
+ #38 C8 sourced vehicle + #69 elevation regimes + #102 per-corner loads +
#103 slope gravity (main PRs #342/#343, folded in v0.2.23) · key remapping
(v0.2.11) + per-device profiles (v0.2.16) (7.3) · reflections v0.2.18 ·
budgets v0.2.19 · volumetrics eval v0.2.21 · §18 ledger v0.2.22.
Still blocked: bridges/tunnels rules (2.2.2.2 — no road-grade model).
