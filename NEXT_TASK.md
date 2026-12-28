# Drive America — Next Task (exact, claimable cold)

## 6.1.2.2-remainder — Traffic lane changes + intersection priority
- **Requirements:** TRAF-00x (see REQUIREMENT_TRACEABILITY) · **GitHub:** #35 (remainder) · **Phase:** 6 traffic
- **Objective:** Finish signalised-junction behaviour: followers change lanes
  to overtake/pass where legal, and yield by right-of-way at priority
  conflicts (not just stop lines).
- **Exact scope:**
  1. In `src/traffic.js` follower logic: lateral lane-change decision when
     blocked by a slower leader and the adjacent lane (same direction) is
     clear for a safe gap; smooth lateral offset transition, abort if gap closes.
  2. Intersection priority: when two followers' paths conflict inside a
     junction box, lower-priority (later arrival / yielding approach) holds
     at the stop line; first-arrival proceeds. Deterministic tie-breaks.
  3. Keep pure/deterministic: no RNG in decisions, bounded lookahead.
- **Non-goals:** unprotected-turn gap modelling beyond priority hold,
  pedestrian logic, roundabout rules (separate leaves if spec asks).
- **Dependencies:** graph routing (v0.1.4), signal phases (v0.1.5), visual heads (v0.1.6).
- **Expected files:** `src/traffic.js`, `src/main.js` (only if follower sync needs it), tests, docs.
- **Acceptance:** unit tests prove (a) overtake completes when gap is clear and
  aborts when not, (b) conflicting arrivals don't both enter the box,
  (c) no deadlocks over long seeded sims; combined `npm test` + build + gate.
- **Validation:** `npm test && npm run build && npm run check` (+ `npm run verify`).
- **Risk & rollback:** lane-change state must be abort-safe; reverting the
  follower changes restores v0.1.9 traffic behaviour.
- **Claim:** comment on #35 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 6.1.2.2-remainder
#11/#32 interchanges · #12 post-processing probe · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation · key
remapping/per-device profiles (7.3 backlog) · suspension grip coupling.
