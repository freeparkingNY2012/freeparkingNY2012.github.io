# Drive America — Next Task (exact, claimable cold)

## 6.1.2.2 — Intersection signals and right-of-way for routed traffic
- **Requirements:** WRL-011 · **GitHub:** #35 · **Phase:** 6 traffic
- **Objective:** Routed traffic should stop for red signals and yield at
  intersections instead of assuming every crossing is clear.
- **Exact scope (split before claiming if needed):**
  1. `6.1.2.2.1` Pure signal-phase function: deterministic phase per
     intersection from world seed + node indices; NS green / EW green /
     all-red clearance windows; unit tests for phase boundaries.
  2. `6.1.2.2.2` Follower behaviour: agents brake before a red/amber signal
     on their approach axis and proceed on green, without breaking the
     on-road invariant from 6.1.2.1 (extend `advanceRouteFollower` options
     in `src/traffic.js`).
  3. `6.1.2.2.3` Visual signal heads on chunk corners, instanced, showing
     the same pure phase state; night emissive.
- **Non-goals:** lane changes, pedestrian logic, full priority negotiation
  between agents beyond signal compliance and player/obstacle slowing.
- **Dependencies:** 6.1.2.1 graph routing (#33, v0.1.4).
- **Expected files:** `src/traffic.js`, `src/main.js`, `tests/core.test.js`,
  docs (TASKS/REQUIREMENT_TRACEABILITY/RELEASE_NOTES).
- **Acceptance:** unit tests prove phase determinism + follower stops on red
  and proceeds on green; combined `npm test` (52 baseline + new) passes;
  build + standalone gate pass; manual browser observation recorded under
  #1/#3 when a browser is available (never fabricated).
- **Validation:** `npm test && npm run build && npm run check`.
- **Risk & rollback:** signal stopping could jam intersections; keep phases
  short and route waypoints unchanged so reverting the follower option
  restores v0.1.4 behaviour.
- **Claim:** comment on #35 with this session branch before starting
  (AGENT_PROTOCOL §3); remove `status:ready`, add `status:claimed`.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves carried over from the parallel backlog (PR #66)
#28 framerate-independence soak test · #25 WebGPU probe · #45 WebHID FFB
research · #38 manufacturer-spec validation · #32 interchange connectors ·
#36 police outcomes · #40 roster expansion · #42 AA evaluation (= #12) ·
#43 interior audio switch · #47 verify script. Reconcile duplicates against
TASKS.md before claiming.
### Other ready feature leaves on this line
#9 interiors (3.2.2.1) · #13 input calibration UI (7.3.1.1) · #10 suspension
travel remainder (4.2.2.1) · #11 interchanges · #12 post-processing probe.
