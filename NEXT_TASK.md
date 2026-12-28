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
  closes #9/#261/#11 likewise.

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

### Other ready leaves after 10.1.1.2
#12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation · key remapping/per-device profiles
(7.3 backlog) · bridges/tunnels rules (2.2.2.2).
