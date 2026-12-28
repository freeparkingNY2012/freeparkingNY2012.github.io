# Drive America — Next Task (exact, claimable cold)

## 5.5.1.1 — Environment reflections prototype (next leaf)
- **Status:** unclaimed. Re-check GitHub before starting; mutations
  were anti-spam-refused 2026-12-28 (incl. PR creation) — spaced
  single mutations only. NOTE: follow-up PR for v0.2.11+ still needs
  creating when the anti-spam limit lifts (branch pushed, main@120c002
  merged back in at 2429c33).
- **Objective:** procedural equirect sky canvas (gradient horizon +
  sun glow blob, generated in code like other canvas textures) wired
  as scene.environment for PBR reflections on paint/glass/hub
  materials (three core supports equirect env maps directly; no
  examples modules). environment intensity kept modest; day/night
  handled by regenerating/tinting on time-of-day bucket change ONLY
  if cheap, else static daytime env documented as v1 limit.
- **Acceptance:** texture builder pure-ish tested where separable
  (gradient stops builder in a small module src/skyEnv.js:
  skyGradientStops(hour) -> color stops, tested day/night/monotone);
  main.js applies scene.environment + envMapIntensity on car
  materials; no per-frame allocation; browser look check owed #1.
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
