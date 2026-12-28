# DRIVE AMERICA — NEXT TASK

## Recently completed (this session, v0.2.0)

- Bootstrap + full documentation set (ARCHITECTURE … NEXT_TASK).
- 1.1–1.6 docs; 2.1 PRNG/noise; 2.2 math; 2.3 input; 2.4 storage; 2.5 loop/FSM.
- 3.1 road network (analytic, infinite, hashed density); 3.2 terrain;
  3.3 road ribbon mesh + analytic nearest() surface query.
- 4.1 vehicle data; 4.2 longitudinal; 4.3 lateral/tires; 4.4 suspension-lite;
  4.5 drivetrain; 4.6 brakes; 4.7 aero-lite (drag/CdA).
- 5.1 renderer core; 5.2 sky/clouds; 5.3 sun lighting + single-cascade PCF
  shadows; 5.4 chase/cockpit/far cameras; 5.5 post (ACES/vignette/grain).
- 6.x menus/garage/settings/pause/presets; 7.2 adaptive quality (auto-tier);
  8.1 engine/wind/skid/impact audio; 9.1 persistence; 10.x packaging tests.

## Next atomic task: `3.6.1.1` Civilian traffic — vehicle following on road graph

- **Requirement IDs:** WRL-3.3.01, WRL-3.3.02, WRL-3.3.09, WRL-3.3.14
- **Objective:** Spawn deterministic ambient traffic cars that follow
  arterial lanes at plausible speeds and despawn off-screen.
- **Exact scope:**
  - `src/world/traffic.js`: seeded spawn at arterial lane centers ahead of the
    player, simple bicycle kinematics shared with player math, follow-distance
    regulation, despawn beyond radius.
  - Renderer path to draw 1–2 generic traffic car meshes (reuse car builder).
  - Wire `stepTraffic(dt, playerPos)` into the fixed loop; update via LOD.
- **Non-goals:** lane changes, signals, police, right-of-way (3.6.x successors).
- **Dependencies:** 2.x, 3.1, 3.3 (done).
- **Expected files:** src/world/traffic.js, src/game/game.js (wire-in),
  src/render/renderer.js (draw), tests/traffic.test.mjs.
- **Acceptance criteria:**
  1. Deterministic spawn set for identical (seed, position window).
  2. Traffic travels along arterial centerlines at 12–24 m/s.
  3. No NaN after 60 s simulated; despawn radius honored.
  4. `node tests/traffic.test.mjs` exits 0.
- **Validation:** Node test + headless smoke extension; manual: drive past
  arterials and observe moving cars.
- **Risk / rollback:** additive only; revert commit if instability.
- **Status:** Ready.
- **Branch:** task/3.6.1.1-civilian-traffic (work on session branch per Arena).

## Then
`3.6.1.2` signals + right-of-way · `5.6` weather gameplay · `7.3` culling/instancing
with before/after benchmark · `6.4.4` skid marks · more vehicles (10.x).
