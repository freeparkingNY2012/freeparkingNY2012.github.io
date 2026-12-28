# Drive America — Next Task (exact, claimable cold)

## 3.2.2.1 — DONE pending browser verification (v0.1.8)
Cockpit shell + per-frame needle/wheel telemetry shipped. Browser hood-cam
check still owed under #1 — record honestly, never claim from sandbox.

## Next ready leaves (claim separately, comment on the issue first)
- #10 — suspension travel remainder (4.2.2.1)
- #12 — post-processing probe (bloom)
- #28 — fixed-step frame-chunk soak test
- #25 — WebGPU capability probe (research)
- #45 — WebHID FFB research
- Key remapping + per-device profiles (7.3 backlog)
Interchange leaves: #11/#32. Oblige yourself to the canonical backlog in
TASKS.md; reconcile duplicate issues #19–#95 before claiming from them.

## Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunk crossing → #14 sweep → #3 police → #5 save/pause → #6
low-tier → #7 Pages in-browser → #4 devices.

## Historical entry (for reference)
## 3.2.2.1 — Vehicle interior/cockpit with dashboard instruments
- **Requirements:** VEH-003 · **GitHub:** #9 · **Phase:** 3 vehicles
- **Objective:** A visible cockpit in the hood/first-person camera whose
  instruments are driven by real physics state (not decorative constants).
- **Exact scope:**
  1. Pure instrument mapping helpers (speed/RPM/gear -> gauge fractions +
     warning flags) in a small module or `src/vehicles.js`-adjacent helper,
     unit-tested (clamping, redline flag, gear label incl. R/N).
  2. Cockpit shell + dash + gauge needles/bar meshes attached to the player
     car, visible only in hood camera (hidden in chase/cinematic), using
     procedural materials only (no external assets).
  3. Per-frame update from `player.rpm/speed/gear` (reuse HUD conversions).
- **Non-goals:** full manufacturer interiors, steering-wheel FFB, interior
  mirrors/passenger detail, per-vehicle bespoke cabins (one coherent shell
  scaled per vehicle is acceptable — document as such).
- **Dependencies:** vehicle mesh builder + hood camera (shipped, v0.1.0).
- **Expected files:** `src/main.js`, new pure helper module if warranted,
  `tests/core.test.js`, docs.
- **Acceptance:** mapping tests pass; hood camera shows instruments moving
  with RPM/speed in manual browser check (owed under #1 — record honestly,
  never claim from sandbox); chase camera unchanged; combined `npm test`
  passes; build + standalone gate pass.
- **Validation:** `npm test && npm run build && npm run check` + manual
  hood-camera procedure.
- **Risk & rollback:** cockpit geometry must not block the hood view or
  break chase framing; keep it a toggleable subgroup so reverting restores
  v0.1.7 visuals exactly.
- **Claim:** comment on #9 with this session branch before starting
  (AGENT_PROTOCOL §3); remove `status:ready`, add `status:claimed`.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 3.2.2.1
#10 suspension travel remainder (4.2.2.1) · #11/#32 interchanges ·
#12 post-processing probe · #28 framerate soak test · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation · key remapping
+ per-device profiles (7.3 backlog). Reconcile duplicates (#19-#95).
