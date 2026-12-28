# Next Task (session note, arena/848a7cf2)

Completed this session: 5.1.3.1 intersections and right-of-way (issue #293) — see CURRENT_STATE.md.

Recommended next leaf: #294 `[5.1.4.1] Traffic performance LOD` (status:ready, normal priority), or #295-#296 police tasks once their dependencies are confirmed. Before starting any leaf that touches `src/world/traffic.js`, confirm open PR #345 has merged, because it modifies that file.

Update (this branch): #294 implemented (src/traffic/lod.js + lod.test.js; 145/145) — call-site wiring (distance-scaled spawn/step, measured in browser #8) is the follow-up; #35 player-facing HUD indication remains open. PR #345 still open and untouched by this branch.

---

# Drive America — Next Task (exact, claimable cold)

## 7.3 key remapping (primary bindings v1) — DONE in this branch, pending merge
Shipped: sanitizeKeymap/rebindPrimary/keyLabel + settings capture UI +
save round-trip (tests/keymap.test.js, 123/123). Browser click-through
owed under #4. #35 agent-side right-of-way shipped in this branch (heading-axis yield + in-box blocking + scenario test) — issue stays open for player-facing HUD indication; #12 bloom probe remains.
## 7.3 key remapping (primary bindings v1) (next leaf) [archived]
- **Status:** superseded by the entry above.
- **Objective:** remappable primary keyboard bindings in src/input.js:
  DEFAULT_KEYMAP {throttle,brake,steerLeft,steerRight,handbrake} (lists,
  defaults = current KeyW/Arrows/etc.), sanitizeKeymap (valid codes only,
  dedupe, cap 3/action, first-action-wins conflicts, defaults fallback),
  rebindPrimary, keyLabel. InputState.keymap + setKeymap; snapshot/attach/
  pollGamepad consume it; defaults reproduce current behaviour exactly.
  save.js settings.keymap (+migration). Settings UI: per-action row +
  Rebind capture (next keydown, Esc cancels) + Reset.
- **Out of scope (document):** reverse/shift keys stay fixed in v1;
  per-device profiles deferred (backlog remains for that half).
- **Acceptance:** unit tests (sanitize garbage/conflicts/caps, rebind,
  labels, InputState snapshot with custom + default keymap, save
  migration round-trip); existing input tests still pass.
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

### In-flight on this branch (PR #342), pending merge + browser pass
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

### Other ready leaves after 7.3 key remapping
#12 post-processing probe · key remapping/per-device profiles
(7.3, primary-bindings v1 claimed in-flight above) · bridges/tunnels
rules (2.2.2.2). (#25 probe, #45 WebHID research, #38 C8 provenance,
#69 elevation regimes — done in PR #342 on this branch.)
