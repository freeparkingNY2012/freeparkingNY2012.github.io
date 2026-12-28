# Drive America — Next Task (exact, claimable cold)

## 6.1.2.2-remainder — Intersection priority (right-of-way) for traffic
- **Requirements:** TRAF-00x (see REQUIREMENT_TRACEABILITY) · **GitHub:** #35 (remainder) · **Phase:** 6 traffic
- **Objective:** Signalised-junction conflict behaviour beyond stop lines:
  when two followers' paths conflict inside an intersection box, the
  lower-priority one holds before the box; first arrival proceeds.
  Lane-change overtake v1 already shipped (v0.2.10) — this finishes #35.
- **Exact scope:**
  1. In `src/traffic.js` follower path (options.agents already supplied):
     detect "conflicting agent inside / entering the same intersection
     box" (crossing paths at a shared node) and hold at the stop line
     until the box clears. Deterministic tie-break: earlier box-entry
     wins; equal times -> lower agent id/index wins.
  2. Commitment rule: once inside the box (past stop line), never stop
     mid-box for priority (only signals/leader logic applies), mirroring
     the existing signal commitment behaviour.
  3. Pure/deterministic, bounded checks (agents list already local), no RNG.
- **Non-goals:** unprotected-turn gap modelling beyond priority hold,
  pedestrian logic, roundabouts, priority at unsignalised priority-road
  junctions beyond this box rule.
- **Dependencies:** graph routing (v0.1.4), signals (v0.1.5/v0.1.6),
  lane-change v1 (v0.2.10).
- **Expected files:** `src/traffic.js`, `tests/core.test.js` (traffic
  section) or a traffic-focused test, docs. `src/main.js` only if the
  agents option needs widening.
- **Acceptance:** unit tests prove (a) conflicting arrivals don't both
  enter the box, (b) committed vehicle clears without mid-box stop,
  (c) no deadlock over long seeded multi-agent sims, (d) priority hold
  releases when box clears. Combined `npm test` + build + gate + verify.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** hold logic must be fail-open after a bounded wait
  (anti-deadlock); reverting follower changes restores v0.2.11 traffic.
- **Claim:** comment on #35 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 6.1.2.2-remainder
#32 interchange bridges (v1 at-grade shipped v0.2.0) · #12 post-processing
probe · #25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec
validation · per-device input profiles (7.3 backlog half) · duplicate
physics-model reconciliation (src/js vs shipped src/, tests currently
exercise both).
