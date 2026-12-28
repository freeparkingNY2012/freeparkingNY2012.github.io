# Drive America — Next Task (exact, claimable cold)

## Concurrent session plan — cockpit (not claimed by this session)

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
- **Claim:** comment on #9 with the claiming session branch before starting
  (AGENT_PROTOCOL §3); remove `status:ready`, add `status:claimed`.

## Completed by this session

### 11.1.1.2 — Verify build reproducibility locally (Issue #47) ✅
- Added `tools/verify.mjs`, `npm run verify`, and README/TEST_PLAN documentation.
- The normal command passed tests, build, standalone gate, and artifact match.
- A deliberate stale-artifact probe failed with the expected error and restored
  the original artifacts. #28's fixed-step soak remains in `tests/physics.test.mjs`.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 3.2.2.1
#10 suspension travel remainder (already claimed) · #11/#32 interchanges ·
#12 post-processing probe · #28 framerate soak test ✅ complete · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation · key remapping
+ per-device profiles (7.3 backlog). Reconcile duplicates (#19-#95).
