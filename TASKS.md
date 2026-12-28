# DRIVE AMERICA — TASK INDEX

Hierarchical backlog. Leaf tasks become GitHub Issues. IDs: `phase.major.minor.leaf`
(more levels where a leaf still contains independent changes). See `TASK_TEMPLATE.md`.

Legend: 🟢 Done · 🔵 In progress · ⚪ Ready · 🟡 Blocked · ⬜ Proposed

---

## 1 — Bootstrap & documentation
- **1.1** Inspect repo & reconcile state — 🟢
- **1.2** Assign requirement IDs (SPEC §17) — 🟢
- **1.3** Create REQUIREMENT_TRACEABILITY.md — 🟢
- **1.4** Create ARCHITECTURE/DECISIONS/COMPATIBILITY docs — 🟢
- **1.5** Create TASKS/TASK_TEMPLATE/ROADMAP — 🟢
- **1.6** Create TEST_PLAN/QUALITY_GATES/ASSET_MANIFEST/RELEASE_NOTES/CURRENT_STATE/NEXT_TASK — 🟢
- **1.7** Create GitHub Issues for phase tree — ⬜

## 2 — Core engine
- **2.1** Deterministic PRNG & noise
  - **2.1.1** `mulberry32` + string hash seed — 🟢
  - **2.1.2** value/fbm noise (octaves) — 🟢
  - **2.1.3** unit test: determinism — 🟢
- **2.2** Math library
  - **2.2.1** vec3 ops — 🟢
  - **2.2.2** mat4 (perspective/lookAt/multiply) — 🟢
  - **2.2.3** quat + helpers — 🟢
- **2.3** Input abstraction
  - **2.3.1** keyboard manager — 🟢
  - **2.3.2** gamepad manager — 🟢
  - **2.3.3** touch controls — 🟢
  - **2.3.4** remap/deadzone/calibration — 🟢
- **2.4** Storage (versioned localStorage) — 🟢
- **2.5** Game loop
  - **2.5.1** fixed-timestep accumulator — 🟢
  - **2.5.2** state machine (boot/menu/garage/drive/pause) — 🟢
  - **2.5.3** event bus — 🟢

## 3 — World generation
- **3.1** Road graph
  - **3.1.1** node/edge data model — 🟢
  - **3.1.2** hierarchical road network (interstate→local) — 🟢
  - **3.1.3** junctions & intersections — ⬜
  - **3.1.4** interchanges (diamond/clover) — ⬜
- **3.2** Terrain
  - **3.2.1** heightfield from noise — 🟢
  - **3.2.2** surface query (height/normal/slope) — 🟢
  - **3.2.3** elevation/grade/banking — ⬜
- **3.3** Road mesh + collision + nav
  - **3.3.1** ribbon geometry from edges (crown, width) — 🟢
  - **3.3.2** collision (drivable vs offroad) — 🟢
  - **3.3.3** lane centerline + nav graph — ⬜
- **3.4** Chunk streaming — 🟢
- **3.5** Vegetation & roadside (instanced) — 🟢
- **3.6** Traffic & police AI — ⬜

## 4 — Vehicles
- **4.1** State + data (real specs, confidence-tagged) — 🟢
- **4.2** Longitudinal dynamics (engine/drag/brake) — 🟢
- **4.3** Lateral tire model + steering geometry — 🟢
- **4.4** Suspension (vertical springs, roll/pitch) — 🟢
- **4.5** Drivetrain/transmission/diffs — 🟢
- **4.6** Braking + ABS — 🟢
- **4.7** Aerodynamics — 🟢
- **4.8** Damage + reliability — 🟢

## 5 — Rendering
- **5.1** WebGL2 engine + PBR-lite — 🟢
- **5.2** Sky/atmosphere/sun/clouds — 🟢
- **5.3** Lights + shadows — 🟢
- **5.4** Cameras — 🟢
- **5.5** Post (tonemap/AA/fog/bloom) — 🟢
- **5.6** Weather visuals — ⬜

## 6 — UI / UX
- **6.1** Boot + loading — 🟢
- **6.2** Main menu — 🟢
- **6.3** Garage + vehicle select — 🟢
- **6.4** Driving HUD — 🟢
- **6.5** UI presets (6) — 🟢
- **6.6** Pause/settings/input config — 🟢
- **6.7** Simulation-depth config — 🟢

## 7 — Performance
- **7.1** Benchmark scenes — ⬜
- **7.2** Adaptive quality — 🟢
- **7.3** Culling/LOD/instancing pass — ⬜

## 8 — Audio — ⬜ (see 8.1–8.3 in ROADMAP)

## 9 — Persistence — ⬜ (see 9.1–9.2)

## 10 — Validation & release — ⬜ (see 10.1–10.4)

---

See `REQUIREMENT_TRACEABILITY.md` for requirement→task mapping.
Detailed per-issue acceptance criteria live on the GitHub Issues created from
these leaves (Section 1.7 / Section 20 of MASTER_PROMPT).
