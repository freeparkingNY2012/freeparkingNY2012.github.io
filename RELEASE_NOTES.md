# DRIVE AMERICA — RELEASE_NOTES.md

Release history. Each release is a verified, runnable increment (Master Prompt §19;
AGENT_PROTOCOL §10). The project roadmap stays active after every release.

## v0.1.0 — Playable vertical slice "Boot to Drive"
- **Status:** released
- **Summary:** First runnable standalone HTML. Deterministic seeded procedural world
  (connected road network + terrain), a drivable vehicle with real longitudinal/lateral/
  suspension physics on a fixed timestep, a WebGL2 chase-cam renderer with sky and lit
  surfaces, and the game-first UI flow (boot → main menu → garage/vehicle select →
  drive → pause → settings). Versioned persistence scaffold (IndexedDB).
- **Artifact:** `dist/index.html` (single self-contained file, no WASM, no remote deps).
- **Task IDs / Issues:** Phase 1 vertical slice — canonical issues #46, #53, #57, #60,
  #63, #67, #71, #75, #77, #80, #82, #85, #88, #95, #109, #181, #183, #185, #187, #189,
  #191, #193, #203, #205, #207, #212, #214, #222, #230, #236, #238, #253, #256, #258,
  #260, #278, #279, #281, #282, #283, #285, #286, #289, #297, #298, #299, #300, #301,
  #303, #304, #306 (marked done with evidence).
- **Test evidence:** `node tests/run.mjs` (16/16: determinism, world connectivity,
  sampleSurface, physics invariants, fixed-step determinism) +
  `node tools/verify-standalone.mjs` (PASS: single file, no WASM, no remote runtime deps).
- **Known limitations:** no traffic/AI, no weather, no damage, no audio, no post-FX,
  limited vehicle roster (2 estimated-spec vehicles), single biome, no chunk streaming.
  Recorded as Deferred/Platform-limited per task.

## v0.0.0 — Project bootstrap
- **Summary:** SPEC.md, MASTER_PROMPT.md, and AGENT_PROTOCOL.md present. Added the full
  documentation bootstrap (DECISIONS, ARCHITECTURE, ROADMAP, TASKS, TASK_TEMPLATE,
  REQUIREMENT_TRACEABILITY, COMPATIBILITY_MATRIX, ASSET_MANIFEST, TEST_PLAN,
  QUALITY_GATES, RELEASE_NOTES, CURRENT_STATE, NEXT_TASK), the technology decision
  record (DEC-001..007), build/verify/test tooling, GitHub label taxonomy, and the
  canonical atomic task backlog (227 GitHub issues).
- **Task IDs / Issues:** Phase 0 — #49, #181, #183, #185, #187, #189, #191, #193, #195,
  #203, #205, #207.
- **Test evidence:** repository lint of required files present; labels created;
  build/verify/test pipeline functional.
- **Known limitations:** no gameplay yet; foundation only.
