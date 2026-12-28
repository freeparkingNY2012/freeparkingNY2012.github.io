# Drive America — Next Task (exact, claimable cold)

## 8.2.2.1-remainder — Garage collection: vehicle unlocks from lifetime progress
- **Requirements:** SAV-002 · **GitHub:** #16 (remainder) · **Phase:** 8 persistence/progression
- **Objective:** Lifetime progress (already banked: distanceMi / topSpeedMph /
  drives) gates the vehicle collection in the garage.
- **Exact scope:**
  1. Pure module `src/unlocks.js`: per-vehicle requirements over progress
     (default vehicle always unlocked), `isVehicleUnlocked(id, progress)`,
     `unlockStatus(id, progress)` -> {unlocked, metric, current, required,
     fraction 0..1}, `firstUnlockedVehicleId(progress, ids)` fallback.
     Garbage progress sanitizes via existing sanitizeProgress semantics.
  2. Garage UI (`src/main.js` renderGarage + template if needed): locked
     vehicles show requirement + progress fraction and cannot be selected
     or driven; selecting the currently-driven vehicle if it is locked
     (e.g. after save reset) falls back to the first unlocked vehicle.
  3. No save-schema change (progress fields already exist/migrate).
- **Non-goals:** currency/dealer, per-vehicle tuning unlocks, achievement
  toasts beyond garage state, cloud sync.
- **Dependencies:** lifetime progress banking (v0.1.1), garage UI.
- **Expected files:** `src/unlocks.js` (new), `src/main.js`, tests, docs.
- **Acceptance:** pure tests for thresholds at 0/below/at/above, fraction
  clamping, fallback choice, unknown vehicle id handling; garage guard
  verified by code path review (no browser in sandbox — visual owed #1);
  combined `npm test` + build + gate + verify.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** never lock the player out of driving — default
  vehicle always unlocked; reverting garage guard restores v0.2.13.
- **Claim:** comment on #16 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 8.2.2.1-remainder
tunnels placement (2.2.2.2 second half) · #12 post-processing probe ·
#25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec
validation · per-device input profiles (7.3 backlog half) · duplicate
physics-model reconciliation (src/js parallel line vs shipped src/).
