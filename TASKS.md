# Task Index

Hierarchical task index. GitHub Issues are the live records; this file is the reconciled index. Leaf decomposition is expanded phase by phase; phases 2+ hold placeholders that must be decomposed before they are claimed.

Status: `done` | `ready` | `blocked` | `planned` (not yet decomposed to leaves).

## Phase 0 — Bootstrap
- 1.1 Standalone build pipeline
  - 1.1.1 Standalone build skeleton — `done` (SYS-2-001..004)
  - 1.1.2 Requirement extractor and registry — `done` (SYS-2-008)
- 1.2 Governance documents
  - 1.2.1 Create governance and traceability documents — `done`

## Phase 1 — Foundations
- 1.3 Deterministic core
  - 1.3.1 Seeded PRNG
    - 1.3.1.1 Seeded PRNG module with golden-sequence test — `done` (WRL-3.2-001)
    - 1.3.1.2 Per-chunk seed derivation (chunk coordinates → child seed) with test — `ready` (WRL-3.2-018)
- 1.4 Technology evaluation
  - 1.4.1 Godot browser-export evaluation: export a test project, inspect artifact for WebAssembly, record in D-003 — `ready` (SPEC §3.3, MASTER_PROMPT §3.3)
  - 1.4.2 Non-WASM rendering capability probe (WebGL2 / WebGPU detection and a measured triangle benchmark) — `planned`
- 1.5 Asset provenance
  - 1.5.1 Maintain ASSET_MANIFEST.md when first asset is added — `planned` (SYS-2-010)
- 1.6 Road graph
  - 1.6.1 Road graph data structure (nodes, edges, lane count, road class) — `planned` (WRL-3.2 road hierarchy)
  - 1.6.2 Connectivity test for generated road graphs — `planned`

## Phase 2 — Procedural road network — `planned`
## Phase 3 — Terrain, chunks, streaming — `planned`
## Phase 4 — Rendering backend — `planned`
## Phase 5 — Vehicle dynamics core — `planned`
## Phase 6 — Input and calibration — `planned`
## Phase 7 — Game-flow UI and persistence — `planned`
## Phase 8 — Traffic and police — `planned`
## Phase 9 — Performance configuration — `planned`
## Phase 10 — Audio, weather, environment — `planned`
## Phase 11 — Full catalog triage — `planned`
