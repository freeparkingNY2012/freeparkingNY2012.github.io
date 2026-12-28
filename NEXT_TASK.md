# Drive America — Next Task (exact, claimable cold)

## 6.1.2.2.3 — Visual traffic-signal heads synced to signal phases
- **Requirements:** WRL-011 · **GitHub:** #35 (visual leaf) · **Phase:** 6 traffic
- **Objective:** Draw signal heads at urban intersections showing the same
  deterministic phase state the follower already obeys (6.1.2.2.1/.2, v0.1.5).
- **Exact scope:**
  1. Instanced signal-head meshes at chunk intersection corners in
     city/suburban/smalltown chunks (shared geometry; emissive
     red/amber/green lamps; night visibility boost).
  2. Per-instance lamp state updated from
     `signalInfoAt(node, axis, simTimeSec, seed)` — cheap enough for the
     3x3 chunk window; disposed with chunks (no leaks across seed changes).
  3. Heads must face the approach they control (NS heads face Z travel,
     EW heads face X travel) at the stop-line corners.
- **Non-goals:** pedestrian signals, turning arrows, new phase logic
  (reuse the shipped pure phase function exactly), lane changes.
- **Dependencies:** 6.1.2.2.1/.2 behaviour (v0.1.5); chunk builder in
  `src/main.js`.
- **Expected files:** `src/main.js` (chunk props), possibly a small pure
  helper in `src/traffic.js` mapping phase->lamp colours with unit tests;
  `tests/core.test.js`; docs.
- **Acceptance:** lamp-state mapping unit-tested (red/amber/green per axis,
  opposite axes never both green); combined `npm test` passes; build +
  standalone gate pass; manual in-browser observation (heads change with
  phases at a city intersection) recorded under #1/#14 when a browser is
  available — never fabricated from the sandbox.
- **Validation:** `npm test && npm run build && npm run check` + manual
  procedure above.
- **Risk & rollback:** per-instance colour updates can cost frame time;
  throttle updates (e.g. 4 Hz) and keep counts bounded by chunk window so
  reverting the instanced mesh restores v0.1.5 visuals.
- **Claim:** comment on #35 with this session branch before starting
  (AGENT_PROTOCOL §3).

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves
#9 interiors (3.2.2.1) · #13 input calibration UI (7.3.1.1) · #10 suspension
travel remainder (4.2.2.1) · #11/#32 interchanges · #12 post-processing probe ·
#28 framerate soak test · #25 WebGPU probe · #45 WebHID FFB research ·
#38 manufacturer-spec validation. Reconcile duplicates (#19-#95) against
TASKS.md before claiming.
