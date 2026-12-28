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

## Next independent ready task for this session

## 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL · **Status:** ready, unclaimed at the last audit.
- **Objective:** Replace nearest-node highway connectors with seeded curved
  connectors between ring and arterial roads.
- **Scope:** curved connector polylines, graph edges, and road ribbons while
  keeping the existing graph connectivity test green.
- **Non-goals:** grade-separated junction physics beyond surface/contour
  conformance; do not treat the #11 research ribbon as already drivable.
- **Dependencies:** #11's pure prototype is available for geometry research;
  the shipped renderer/surface/collision path still needs integration.
- **Expected files:** world/graph and renderer modules, focused connectivity and
  surface tests, and updated traceability/validation docs.
- **Acceptance:** connectors render and are drivable with `surfaceAt = road` on
  centerlines; graph remains fully connected; combined tests and standalone
  build pass. Manual ring↔arterial drive validation is owed and must not be
  claimed from the Node sandbox.
- **Validation:** `npm run verify` plus a real-browser drive/chunk pass when
  available. Re-check issue labels before claiming; #9 is the other session's
  plan and #10 is already claimed.
- **Risk/rollback:** keep changes additive and preserve the existing grid
  connectivity and physics behavior; revert the focused connector change if
  navigation or surface consistency regresses.

## Completed by this session

### 11.1.1.2 — Verify build reproducibility locally (Issue #47) ✅
- Added `tools/verify.mjs`, `npm run verify`, and README/TEST_PLAN documentation.
- The normal command passed tests, build, standalone gate, and artifact match.
- A deliberate stale-artifact probe failed with the expected error and restored
  the original artifacts. #28's fixed-step soak remains in `tests/physics.test.mjs`.

### 2.2.2.1 — Interchange prototype (Issue #11) ✅ researched
- Added pure four-ramp geometry, 3 focused tests, and
  `tools/interchange-benchmark.mjs`; combined suite is 63/63.
- Recorded the measured geometry-generation result in `INTERCHANGE_PROTOTYPE.md`
  and ADR-009. Decision: defer shipped-renderer/drivable integration to #32;
  full rendered chunk cost and browser validation remain owed.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves
#12 post-processing probe (browser measurement owed) · #25 WebGPU probe
(browser/device evidence owed) · #45 WebHID FFB research · #38 manufacturer-spec
validation (requires precise per-field provenance) · key remapping + per-device
profiles (7.3 backlog). #10 is already claimed; #28 is complete. Reconcile
duplicates (#19–#95) against this file and GitHub labels before claiming.
