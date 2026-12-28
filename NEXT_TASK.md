# Drive America — Next Task (exact, claimable cold)

## 10.1.1.3 — DONE in PR (this branch, pending merge): interior/exterior acoustic switch
Cabin lowpass + wind gain switch on camera mode; AUD-003 traceability row
updated. Listening pass still owed under #1.

## 7.1.2.1 — DONE in PR (this branch, pending merge): one manufacturer-sourced vehicle
'supercar-rwd' → 2020 Corvette C8 with cited sources (MotorTrend, C/D,
R&T) in vehicles.js `sources`/`verifiedFields`; headline stats are factory
figures; aero/gearing/brakes remain labelled estimates; confidence 0.9.

## 12.1.1.1 — DONE (research): WebHID torque FFB — no-go (documented)
See RESEARCH_WEBHID_FFB.md. ADR-008 stands; FFB only if a platform PID/FFB
API or a volunteer with a test wheel appears.

## 3.2.3.2 — DONE in PR (this branch, pending merge): distinct elevation regimes
Interstate centrelines use long-wavelength, 0.75x-amplitude profile
(roadCenterElevation, scale 0.0045); grid roads keep rolling base terrain.

## 4.2.6.1 — DONE in PR (this branch, pending merge): per-corner load transfer
wheelLoads {fl,fr,rl,rr} on vehicle state (sum 1, renormalized) from static
axle split + longitudinal shift (incl. grade) + lateral transfer
(yawRate·speed, track ≈ 0.83·width). Grip still axle-level by design.

## 4.2.6.2 — DONE in PR (this branch, pending merge): slope gravity on grades
stepVehicle now takes an optional grade (rise/run along heading, clamped
±0.35, NaN-safe): downhill slope force m·g·grade, standstill creep with
brake/handbrake hold, axle static load shift on climbs. Player car in main.js
samples terrainHeight ahead/behind along heading. tests/grade.test.js (7
tests). Browser pass still owed under #1.

## 4.2.2.1-remainder — Suspension travel/damping model
- **Requirements:** PHY-002 · **GitHub:** #10 (remainder) · **Phase:** 4 dynamics
- **Objective:** Replace the visual lean proxy with per-axle spring/damper
  travel driven by longitudinal/lateral load transfer, feeding body
  pitch/roll visible motion (and, if stable, load-sensitive grip).
- **Exact scope:**
  1. Add per-axle travel + velocity state to `createVehicleState` (front/
     rear compression, damped spring toward load equilibrium, clamped).
  2. Step it in `stepVehicle` from existing axle loads + lateral accel proxy
     (yawRate*speed); expose travel in state for the renderer.
  3. Renderer: body pitch/roll/heave from travel (replace lean proxy),
     wheel vertical offset hint if cheap. Keep 120 Hz stability.
- **Non-goals:** full multi-body rig, per-wheel terrain following, tyre
  vertical viscoelastics (separate leaves).
- **Dependencies:** longitudinal load transfer (v0.1.2, shipped).
- **Expected files:** `src/physics.js`, `src/main.js`, `tests/core.test.js`, docs.
- **Acceptance:** unit tests prove travel responds to accel/brake/steer,
  settles without oscillation blow-up over 60 s sim, stays clamped/finite;
  all prior physics tests still pass; combined `npm test` + build + gate.
- **Validation:** `npm test && npm run build && npm run check` (+ `npm run verify`).
- **Risk & rollback:** damping must be conservative (overdamped defaults);
  reverting the travel state restores v0.1.8 visuals/physics.
- **Claim:** comment on #10 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 4.2.2.1-remainder
#11/#32 interchanges · #12 post-processing probe · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation · lane changes
(6.1.2.2 remainder) · key remapping/per-device profiles (7.3 backlog).
