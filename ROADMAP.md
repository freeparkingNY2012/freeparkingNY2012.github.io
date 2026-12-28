# DRIVE AMERICA — ROADMAP

**Status:** Active. The project never reaches "finished"; each release is an increment.
Legend: ✅ done (implemented, tests pass) · 🟡 partial · ⬜ planned

## Phases (dependency order)

### Phase 0 — Bootstrap & documentation ✅
Documentation scaffold, requirement IDs, task tree, validation harness.
**Exit met:** full doc set; Node checks run.

### Phase 1 — Core engine ✅
2.1 PRNG/noise ✅ · 2.2 math ✅ · 2.3 input (keyboard/gamepad/touch) ✅ ·
2.4 storage ✅ · 2.5 loop/FSM/fixed-step ✅
**Exit met:** deterministic headless sim runs in Node (tests pass).

### Phase 2 — World generation 🟡
3.1 road graph (analytic, infinite grid + arterials + highway) ✅ ·
3.2 terrain heightfield ✅ · 3.3 road ribbon + analytic nearest() ✅ (lane
nav graph pending) · 3.4 chunk streaming ✅ (tile cache + static merge) ·
3.5 vegetation/roadside 🟡 (trees/buildings done; procedural prop variety) ·
3.6 traffic & police AI ⬜ NEXT
**Exit partial:** infinite drivable world ✅; ambient traffic ⬜.

### Phase 3 — Vehicles ✅ (core)
4.1 state/data ✅ · 4.2 longitudinal ✅ · 4.3 tires/steering ✅ ·
4.4 suspension (1-DOF + roll/pitch visuals) ✅ · 4.5 drivetrain ✅ (FWD/RWD/AWD,
friction circles) · 4.6 brakes ✅ (bias, tanh anti-creep; ABS catalog pending) ·
4.7 aero (CdA drag; downforce data pending) 🟡 · 4.8 damage 🟡 (cosmetic)
**Exit met:** coherent validated model across 5 vehicles.

### Phase 4 — Rendering 🟡
5.1 WebGL2 forward PBR-lite ✅ · 5.2 sky/sun/clouds ✅ · 5.3 lights + single
2K PCF shadows 🟡 (cascaded pending) · 5.4 cameras (chase/cockpit/far) ✅ ·
5.5 post (MSAA, ACES, vignette, grain) ✅ (bloom pending) · 5.6 weather
visuals ⬜
**Exit:** world renders (Implemented; real-GPU validation pending).

### Phase 5 — UI / UX ✅ (core)
6.1 boot ✅ · 6.2 main menu ✅ · 6.3 garage/select ✅ · 6.4 HUD (speed, RPM
arc, gear, offroad, damage, debug) ✅ · 6.5 6 presets ✅ · 6.6 pause/settings
(live mini-settings) ✅ · 6.7 simulation depth (4 profiles) ✅

### Phase 6 — Performance 🟡
7.1 benchmark scenes ⬜ · 7.2 adaptive quality (auto-tier from frame-time
EMA) ✅ + QUALITY_GATES · 7.3 culling/LOD/instancing ⬜

### Phase 7 — Audio ✅ (procedural)
8.1 engine/exhaust synthesis ✅ · 8.2 wind/skid/impact/noise ✅ ·
8.3 spatial interior/exterior mix ⬜ (single positional mix done)

### Phase 8 — Persistence ✅
9.1 versioned localStorage save/load/reset ✅ · 9.2 seed/settings/garage ✅

### Phase 9 — Validation & release 🟡
10.1 self-contained ✅ · 10.2 determinism/physics ✅ · 10.3 Pages deploy
(pending merge) · 10.4 releases (v0.2.0)

## Release plan
- v0.1 ✅ Bootstrap + headless core
- v0.2 ✅ First drivable build (roads+car+camera+HUD+menus)
- v0.3 — Ambient traffic + signals + weather gameplay
- v0.4 — Skid marks, brake glow, benchmark scenes + measured optimizations
- v0.5+ — More vehicles, damage model, WebGL1 fallback, optimization catalog
