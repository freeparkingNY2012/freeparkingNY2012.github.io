# DRIVE AMERICA — TASKS

Hierarchical task index. Every executable leaf task is small, concrete,
independently claimable and testable, and resumable by a new agent.
GitHub Issues are the live task records; the fields below mirror
`TASK_TEMPLATE.md`. No time estimates, durations, deadlines, or
schedules are used anywhere in this project.

## 1 — Phase 1 — Bootstrap and foundation

### 1.1 — Specification and documentation bootstrap

#### Task 1.1.1.1 — SPEC preservation and stable requirement IDs

- **Task ID:** 1.1.1.1
- **Requirement IDs:** SYS-0001, SYS-0002, SYS-0003, SYS-0004, SYS-0005, SYS-0006, SYS-0007, SYS-0008, SYS-0009, SYS-0010
- **Objective:** Preserve every supplied Drive America requirement in SPEC.md and assign stable IDs.
- **Exact scope:** Annotate every requirement bullet in SPEC.md with a stable ID from the scheme in SPEC §17; record the assignment tool.
- **Explicit non-goals:** No implementation code; no rewording of requirement text.
- **Dependencies:** None
- **Expected files or modules:** SPEC.md, tools/assign_requirement_ids.py, tools/requirements.json
- **Acceptance criteria:**
  - Every requirement bullet in SPEC.md §2–§16 carries a unique stable ID
  - IDs are unique and never reused
  - Re-running the assignment tool is idempotent
- **Validation:** python3 tools/assign_requirement_ids.py and inspect diff; grep for bullets missing IDs
- **Risk and rollback:** Risk: accidental rewording. Rollback: revert commit; IDs are regenerable from the original text.
- **Status:** ready
- **Task type:** documentation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.2.1 — REQUIREMENT_TRACEABILITY structure

- **Task ID:** 1.1.2.1
- **Requirement IDs:** SYS-0001, SYS-0005
- **Objective:** Create the traceability catalog mapping every requirement ID to a task/implementation/test/limitation.
- **Exact scope:** Generate REQUIREMENT_TRACEABILITY.md from tools/requirements.json with status labels and mapping columns; provide the updater tool.
- **Explicit non-goals:** No task mappings yet beyond initial Proposed status.
- **Dependencies:** 1.1.1.1
- **Expected files or modules:** REQUIREMENT_TRACEABILITY.md, tools/gen_traceability.py, tools/update_traceability.py
- **Acceptance criteria:**
  - All 1645 requirement IDs appear with status Proposed
  - Generator and updater run without error
- **Validation:** python3 tools/gen_traceability.py; inspect REQUIREMENT_TRACEABILITY.md
- **Risk and rollback:** Risk: drift between SPEC and traceability. Rollback: regenerate from requirements.json.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.3.1 — ARCHITECTURE documentation

- **Task ID:** 1.1.3.1
- **Requirement IDs:** SYS-0001, SYS-0005, SYS-0008
- **Objective:** Record the system architecture and module boundaries.
- **Exact scope:** Write ARCHITECTURE.md: layered module map (core, world, render, vehicle, traffic, audio, ui), runtime data flow, build and test architecture.
- **Explicit non-goals:** No code; documents the intended design, not a final implementation.
- **Dependencies:** None
- **Expected files or modules:** ARCHITECTURE.md
- **Acceptance criteria:**
  - Documents every module boundary and data-flow direction
  - Build and test architecture described
- **Validation:** Manual review against MASTER_PROMPT §3 and the repository layout
- **Risk and rollback:** Risk: document drift. Rollback: revert commit.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.4.1 — DECISIONS record: Godot evaluation and renderer selection

- **Task ID:** 1.1.4.1
- **Requirement IDs:** SYS-0002, SYS-0006, SYS-0007, SYS-0008
- **Objective:** Record the Godot WASM evaluation and the chosen non-WASM renderer with evidence.
- **Exact scope:** Write DECISIONS.md ADR-0001 (Godot disqualified: browser export ships the engine as a WASM binary, verified against Godot web-export documentation) and ADR-0002 (custom WebGL2 renderer).
- **Explicit non-goals:** No engine code; the decision record only.
- **Dependencies:** None
- **Expected files or modules:** DECISIONS.md
- **Acceptance criteria:**
  - Godot's WASM-based browser export is documented as disqualifying
  - WebGL2 chosen with capability-detection fallback policy recorded
  - Decision history preserved
- **Validation:** Manual review; confirm the Godot WASM claim against official export documentation
- **Risk and rollback:** Risk: premature technology lock-in. Rollback: supersede with a new ADR if evidence changes.
- **Status:** ready
- **Task type:** research
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.5.1 — COMPATIBILITY_MATRIX documentation

- **Task ID:** 1.1.5.1
- **Requirement IDs:** SYS-0008
- **Objective:** Record browser, API, renderer, device, and feature support with fallbacks.
- **Exact scope:** Write COMPATIBILITY_MATRIX.md: WebGL2 baseline, WebGPU optional, input device matrix, hardware tiers, hosting targets, force-feedback policy.
- **Explicit non-goals:** No detection code yet; the matrix is the specification for the runtime probe.
- **Dependencies:** None
- **Expected files or modules:** COMPATIBILITY_MATRIX.md
- **Acceptance criteria:**
  - Every API and device class has a documented status and fallback
  - WASM and remote dependencies marked prohibited
- **Validation:** Manual review
- **Risk and rollback:** Risk: unsupported assumptions. Rollback: revert commit; matrix is living documentation.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.6.1 — ASSET_MANIFEST and provenance policy

- **Task ID:** 1.1.6.1
- **Requirement IDs:** SYS-0010
- **Objective:** Establish asset provenance rules and the asset manifest.
- **Exact scope:** Write ASSET_MANIFEST.md: policy for cleared assets, the procedural-only baseline, and vehicle-data provenance rules.
- **Explicit non-goals:** No assets are imported in this task.
- **Dependencies:** None
- **Expected files or modules:** ASSET_MANIFEST.md
- **Acceptance criteria:**
  - Manifest exists with policy and the current all-procedural entry
  - Uncleared-asset rule documented
- **Validation:** Manual review
- **Risk and rollback:** Risk: rights violations later. Rollback: policy update via new commit.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.7.1 — TASK_TEMPLATE and ROADMAP documentation

- **Task ID:** 1.1.7.1
- **Requirement IDs:** SYS-0001, SYS-0005
- **Objective:** Define the required task fields and the ordered phase roadmap.
- **Exact scope:** Write TASK_TEMPLATE.md (required task fields) and ROADMAP.md (ordered phases with dependencies and exit criteria).
- **Explicit non-goals:** No backlog entries yet; template only.
- **Dependencies:** None
- **Expected files or modules:** TASK_TEMPLATE.md, ROADMAP.md
- **Acceptance criteria:**
  - Template contains every required field
  - Roadmap lists phase dependencies and exit criteria, no time-based targets
- **Validation:** Manual review
- **Risk and rollback:** Risk: missing fields in later tasks. Rollback: revert commit.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.8.1 — TEST_PLAN and QUALITY_GATES documentation

- **Task ID:** 1.1.8.1
- **Requirement IDs:** SYS-0001, SYS-0002, SYS-0003, SYS-0008
- **Objective:** Record the test strategy and the merge/release gates.
- **Exact scope:** Write TEST_PLAN.md (test layers, coverage by domain, validation standards) and QUALITY_GATES.md (task, merge, release, honesty gates).
- **Explicit non-goals:** No test code yet; strategy only.
- **Dependencies:** None
- **Expected files or modules:** TEST_PLAN.md, QUALITY_GATES.md
- **Acceptance criteria:**
  - All required validation domains covered
  - Release gate requires verified runnable increment
- **Validation:** Manual review
- **Risk and rollback:** Risk: gates too weak. Rollback: tighten via new commit.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.10.1 — Release notes and project-state documents

- **Task ID:** 1.1.10.1
- **Requirement IDs:** SYS-0001
- **Objective:** Create the release history and the verified project-state documents.
- **Exact scope:** Write RELEASE_NOTES.md (release history template), CURRENT_STATE.md (verified project state), and NEXT_TASK.md (exact next actionable task).
- **Explicit non-goals:** No releases yet; documents only.
- **Dependencies:** 1.1.9.1
- **Expected files or modules:** RELEASE_NOTES.md, CURRENT_STATE.md, NEXT_TASK.md
- **Acceptance criteria:**
  - RELEASE_NOTES.md has the release entry structure
  - CURRENT_STATE.md reconciles repository and GitHub state
  - NEXT_TASK.md names the exact next atomic task with validation
- **Validation:** Manual review against actual Git/GitHub state
- **Risk and rollback:** Risk: stale state documents. Rollback: revert; documents are regenerated from live state.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.1.9.1 — GitHub backlog: labels, issues, and task claims

- **Task ID:** 1.1.9.1
- **Requirement IDs:** SYS-0001
- **Objective:** Convert the hierarchical task tree into GitHub Issues as the live task record.
- **Exact scope:** Create protocol labels if absent; create one GitHub Issue per leaf task with full fields from TASK_TEMPLATE.md; maintain the index in TASKS.md.
- **Explicit non-goals:** No implementation; backlog bookkeeping only.
- **Dependencies:** 1.1.1.1, 1.1.7.1
- **Expected files or modules:** TASKS.md, GitHub Issues
- **Acceptance criteria:**
  - Every leaf task has an Issue with full fields and correct labels
  - TASKS.md index matches the Issues
- **Validation:** gh issue list count equals leaf task count; spot-check Issue bodies
- **Risk and rollback:** Risk: duplicate or missing issues. Rollback: close duplicates, recreate.
- **Status:** ready
- **Task type:** documentation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 1.2 — Technology evaluation

#### Task 1.2.1.1 — Godot browser-export artifact verification

- **Task ID:** 1.2.1.1
- **Requirement IDs:** SYS-0002, SYS-0006
- **Objective:** Verify the actual Godot browser export artifact and its WASM requirement.
- **Exact scope:** Research Godot web export: confirm the export ships a .wasm engine binary and requires WebGL2; record evidence in DECISIONS.md.
- **Explicit non-goals:** No Godot project is built; verification is documentary.
- **Dependencies:** None
- **Expected files or modules:** DECISIONS.md (ADR-0001)
- **Acceptance criteria:**
  - Evidence recorded from official Godot export documentation
  - Conclusion explicitly stated: WASM export disqualified
- **Validation:** Review ADR-0001 evidence links and conclusion
- **Risk and rollback:** Risk: incorrect conclusion. Rollback: supersede ADR with corrected evidence.
- **Status:** ready
- **Task type:** research
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.2.2.1 — WebGL2 capability probe prototype

- **Task ID:** 1.2.2.1
- **Requirement IDs:** SYS-0007, SYS-0008
- **Objective:** Prototype and measure WebGL2 capability detection in a browser.
- **Exact scope:** Create a minimal standalone HTML probe that detects WebGL2 context, extensions, and renders a simple scene; record results in DECISIONS.md.
- **Explicit non-goals:** Not the game renderer; probe artifact only.
- **Dependencies:** 1.2.1.1
- **Expected files or modules:** probe/webgl2-probe.html (dev-only), DECISIONS.md
- **Acceptance criteria:**
  - Probe detects context and extension availability
  - Capability list recorded as evidence for ADR-0002
- **Validation:** Open probe in a browser; verify detection output and record results
- **Risk and rollback:** Risk: mis-detected capabilities. Rollback: probe is dev-only and not shipped.
- **Status:** ready
- **Task type:** research
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.2.3.1 — Renderer architecture selection

- **Task ID:** 1.2.3.1
- **Requirement IDs:** SYS-0007, SYS-0008
- **Objective:** Select the rendering architecture based on the evaluation evidence.
- **Exact scope:** Record ADR-0002: custom WebGL2 renderer, WebGPU optional behind the same interface; update COMPATIBILITY_MATRIX.md accordingly.
- **Explicit non-goals:** No renderer implementation in this task.
- **Dependencies:** 1.2.1.1, 1.2.2.1
- **Expected files or modules:** DECISIONS.md (ADR-0002), COMPATIBILITY_MATRIX.md
- **Acceptance criteria:**
  - Selection recorded with alternatives and rationale
  - Fallback policy documented
- **Validation:** Review ADR-0002 and the compatibility matrix
- **Risk and rollback:** Risk: architecture churn. Rollback: supersede ADR only with new evidence.
- **Status:** ready
- **Task type:** research
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 1.3 — Tooling foundation

#### Task 1.3.1.1 — Standalone build pipeline

- **Task ID:** 1.3.1.1
- **Requirement IDs:** SYS-0001, SYS-0003, SYS-0004
- **Objective:** Create the dependency-free build that bundles all sources into one self-contained HTML file.
- **Exact scope:** Implement tools/build.js: concatenate src/**/*.js in dependency order, inline CSS, emit dist/drive-america.html with a boot script.
- **Explicit non-goals:** No game content yet; the pipeline builds a skeleton page.
- **Dependencies:** 1.1.3.1
- **Expected files or modules:** tools/build.js, dist/drive-america.html
- **Acceptance criteria:**
  - Build runs with plain Node and no npm install
  - Output is one HTML file with all code inlined
  - Build is reproducible from a clean checkout
- **Validation:** node tools/build.js; inspect dist/drive-america.html for inlined scripts
- **Risk and rollback:** Risk: ordering mistakes in concatenation. Rollback: fix order in build.js; regenerate.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.3.2.1 — Test harness

- **Task ID:** 1.3.2.1
- **Requirement IDs:** SYS-0001
- **Objective:** Establish the headless, dependency-free test runner.
- **Exact scope:** Create tests/ layout and a runner using Node's built-in test runner; wire an npm script (test) with no external dependencies.
- **Explicit non-goals:** No tests of game behavior yet; harness only.
- **Dependencies:** 1.3.1.1
- **Expected files or modules:** tests/unit/.gitkeep-equivalent smoke test, package.json
- **Acceptance criteria:**
  - node --test runs and passes a smoke test
  - No external dependencies in package.json
- **Validation:** npm test (or node --test tests/) exits 0
- **Risk and rollback:** Risk: runner misconfiguration. Rollback: revert harness commit.
- **Status:** ready
- **Task type:** test
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.3.3.1 — Artifact self-containment validator

- **Task ID:** 1.3.3.1
- **Requirement IDs:** SYS-0001, SYS-0002, SYS-0003
- **Objective:** Create automated checks that the final artifact is self-contained and free of prohibited dependencies.
- **Exact scope:** Implement tools/validate_artifact.js: scan the built HTML for remote references (http(s)://, script src, link href, fetch/XHR to remote), .wasm references, and ES module imports; fail on any hit.
- **Explicit non-goals:** Validation of the current skeleton only; not a replacement for content tests.
- **Dependencies:** 1.3.1.1
- **Expected files or modules:** tools/validate_artifact.js
- **Acceptance criteria:**
  - Validator exits non-zero when a remote reference, script src, or .wasm reference is injected
  - Validator passes the clean build
  - Validator is runnable via node with no dependencies
- **Validation:** node tools/validate_artifact.js on a clean build and on an intentionally broken copy
- **Risk and rollback:** Risk: validator misses an obfuscated reference. Rollback: strengthen patterns; artifact regenerated by build.
- **Status:** ready
- **Task type:** test
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.3.4.1 — Static dev preview server

- **Task ID:** 1.3.4.1
- **Requirement IDs:** SYS-0004
- **Objective:** Provide a local static server for development and artifact smoke checks.
- **Exact scope:** Add a dependency-free Node static file server (serves repository root on a configurable port) for local preview.
- **Explicit non-goals:** Not a deployment artifact; dev tooling only.
- **Dependencies:** 1.3.1.1
- **Expected files or modules:** tools/serve.js
- **Acceptance criteria:**
  - Server serves the repository and the built artifact over HTTP
  - No backend dependencies
- **Validation:** Start the server; fetch the built page over HTTP and confirm it loads
- **Risk and rollback:** Risk: port conflicts in development. Rollback: dev-only tool; remove or reconfigure.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 1.4 — Core foundations

#### Task 1.4.1.1 — Math library

- **Task ID:** 1.4.1.1
- **Requirement IDs:** SYS-0005
- **Objective:** Provide vec/mat/quat math used by world, renderer, and physics.
- **Exact scope:** Implement src/core/math.js: Vec2/3/4, Mat3/4, Quat, clamp, lerp, smoothstep, easing, and comparison helpers; DOM-free.
- **Explicit non-goals:** No GPU or DOM interaction; pure math only.
- **Dependencies:** 1.3.2.1
- **Expected files or modules:** src/core/math.js, tests/unit/core/math.test.js
- **Acceptance criteria:**
  - Vector/matrix/quaternion operations produce correct known values
  - Helper functions clamp and interpolate correctly
  - No NaN on identity/zero inputs
- **Validation:** node --test tests/unit/core/math.test.js
- **Risk and rollback:** Risk: sign errors. Rollback: revert commit; library is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.4.2.1 — Deterministic seeded PRNG

- **Task ID:** 1.4.2.1
- **Requirement IDs:** SYS-0005
- **Objective:** Provide the deterministic random generator that all world generation builds on.
- **Exact scope:** Implement src/core/rng.js: 64-bit seedable PRNG with stream helpers, integer and float range utilities; DOM-free.
- **Explicit non-goals:** No terrain or placement generation in this task.
- **Dependencies:** 1.4.1.1
- **Expected files or modules:** src/core/rng.js, tests/unit/core/rng.test.js
- **Acceptance criteria:**
  - Same seed yields identical sequences across runs
  - Range helpers stay within bounds
  - Sub-streams derived from one seed do not repeat the parent stream
- **Validation:** node --test tests/unit/core/rng.test.js
- **Risk and rollback:** Risk: poor statistical quality. Rollback: revert; interface stays stable.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.4.3.1 — Configuration system

- **Task ID:** 1.4.3.1
- **Requirement IDs:** SYS-0008
- **Objective:** Provide layered configuration for defaults, user overrides, profiles, and quality tiers.
- **Exact scope:** Implement src/core/config.js: deep-merge defaults with saved overrides, profile overlays (arcade/assisted/simulation/hardcore), quality tier selection; DOM-free with injected storage.
- **Explicit non-goals:** No UI for settings yet; the system is programmatic.
- **Dependencies:** 1.4.1.1
- **Expected files or modules:** src/core/config.js, tests/unit/core/config.test.js
- **Acceptance criteria:**
  - Defaults load unchanged
  - Overrides merge without mutating defaults
  - Profile overlays apply and compose correctly
  - Unknown keys are rejected or ignored deterministically
- **Validation:** node --test tests/unit/core/config.test.js
- **Risk and rollback:** Risk: merge bugs corrupting settings. Rollback: revert; settings re-merge from defaults.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.4.4.1 — Save and persistence abstraction

- **Task ID:** 1.4.4.1
- **Requirement IDs:** SYS-0013 series
- **Objective:** Provide versioned, migrating save storage over browser-native persistence.
- **Exact scope:** Implement src/core/save.js: schema versioning, write/read with migration hooks, corruption fallback, storage abstraction (localStorage with injectable backend for tests).
- **Explicit non-goals:** No game state saved yet; the storage layer only.
- **Dependencies:** 1.4.3.1
- **Expected files or modules:** src/core/save.js, tests/unit/core/save.test.js
- **Acceptance criteria:**
  - Round-trip preserves values
  - Schema migration path works
  - Corrupted payload falls back without throwing
  - Missing storage degrades gracefully
- **Validation:** node --test tests/unit/core/save.test.js
- **Risk and rollback:** Risk: data loss on schema changes. Rollback: migrations are additive and versioned.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.4.5.1 — Event emitter

- **Task ID:** 1.4.5.1
- **Requirement IDs:** SYS-0001
- **Objective:** Provide the minimal typed event bus used for cross-system communication.
- **Exact scope:** Implement src/core/events.js: on/off/once/emit with unsubscribe handles; DOM-free.
- **Explicit non-goals:** No system wiring yet; utility only.
- **Dependencies:** 1.4.1.1
- **Expected files or modules:** src/core/events.js, tests/unit/core/events.test.js
- **Acceptance criteria:**
  - Handlers receive payloads
  - Unsubscribe prevents further delivery
  - Once-handlers fire exactly once
- **Validation:** node --test tests/unit/core/events.test.js
- **Risk and rollback:** Risk: leaked listeners. Rollback: utility is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 1.4.6.1 — Fixed-timestep clock

- **Task ID:** 1.4.6.1
- **Requirement IDs:** PHY fixed-timestep requirement
- **Objective:** Provide the fixed-timestep accumulator that decouples simulation from rendering.
- **Exact scope:** Implement src/core/clock.js: fixed-step accumulator with max-steps guard, frame-pacing helpers; DOM-free.
- **Explicit non-goals:** No simulation integrated yet; timing utility only.
- **Dependencies:** 1.4.1.1
- **Expected files or modules:** src/core/clock.js, tests/unit/core/clock.test.js
- **Acceptance criteria:**
  - Steps occur at the configured fixed rate regardless of frame rate
  - Accumulator clamps pathological frame gaps
  - Deterministic step count for a given elapsed time
- **Validation:** node --test tests/unit/core/clock.test.js
- **Risk and rollback:** Risk: drift under slow frames. Rollback: utility is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 2 — Phase 2 — Procedural world

### 2.1 — Terrain

#### Task 2.1.1.1 — Terrain noise generation

- **Task ID:** 2.1.1.1
- **Requirement IDs:** WRL-0023, WRL-0024
- **Objective:** Generate deterministic terrain noise fields for elevation and grade.
- **Exact scope:** Implement src/world/terrain_noise.js: seeded value/gradient noise, fractal octaves, elevation and grade sampling; DOM-free.
- **Explicit non-goals:** No meshes or rendering; noise sampling only.
- **Dependencies:** 1.4.2.1
- **Expected files or modules:** src/world/terrain_noise.js, tests/unit/world/terrain_noise.test.js
- **Acceptance criteria:**
  - Same seed yields identical noise fields
  - Values are bounded and smooth
  - Grade derivation is consistent with elevation differences
- **Validation:** node --test tests/unit/world/terrain_noise.test.js
- **Risk and rollback:** Risk: non-determinism across engines. Rollback: revert; noise API is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.1.2.1 — Heightfield and chunk terrain data

- **Task ID:** 2.1.2.1
- **Requirement IDs:** WRL-0023, WRL-0024, WRL-0032
- **Objective:** Produce per-chunk heightfield data structures for terrain.
- **Exact scope:** Implement src/world/terrain.js: chunk heightfield generation from terrain noise, elevation samples, and chunk-local coordinate mapping; DOM-free.
- **Explicit non-goals:** No mesh building or rendering.
- **Dependencies:** 2.1.1.1
- **Expected files or modules:** src/world/terrain.js, tests/unit/world/terrain.test.js
- **Acceptance criteria:**
  - Chunk heightfields are deterministic per seed
  - Adjacent chunks agree on shared boundary samples
  - Heightfield resolution is configurable and consistent
- **Validation:** node --test tests/unit/world/terrain.test.js
- **Risk and rollback:** Risk: seam discontinuities. Rollback: regenerate chunks; data-only change.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.1.3.1 — Terrain classification and materials

- **Task ID:** 2.1.3.1
- **Requirement IDs:** WRL-0013, WRL-0014, WRL-0015, WRL-0028, WRL-0029, WRL-0031
- **Objective:** Classify terrain into environment types and assign surface material data.
- **Exact scope:** Implement src/world/terrain_class.js: classification of forest/desert/countryside/etc. from elevation, moisture, and noise; surface material parameters per class; DOM-free.
- **Explicit non-goals:** No rendering of materials; classification data only.
- **Dependencies:** 2.1.2.1
- **Expected files or modules:** src/world/terrain_class.js, tests/unit/world/terrain_class.test.js
- **Acceptance criteria:**
  - Classification is deterministic and stable per seed
  - Each class yields valid material parameters
  - Boundary samples classify consistently
- **Validation:** node --test tests/unit/world/terrain_class.test.js
- **Risk and rollback:** Risk: noisy classification boundaries. Rollback: revert; classification is additive data.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 2.2 — Road network

#### Task 2.2.1.1 — Road hierarchy and deterministic graph

- **Task ID:** 2.2.1.1
- **Requirement IDs:** WRL-0001, WRL-0002, WRL-0004, WRL-0005, WRL-0006, WRL-0017, WRL-0018, WRL-0019
- **Objective:** Generate the seeded road hierarchy and a connected road graph.
- **Exact scope:** Implement src/world/road_graph.js: interstate/highway/arterial/collector/local hierarchy generation, node/edge graph with lane data, deterministic per seed; DOM-free.
- **Explicit non-goals:** No intersections, interchanges, or geometry beyond the graph.
- **Dependencies:** 2.1.2.1
- **Expected files or modules:** src/world/road_graph.js, tests/unit/world/road_graph.test.js
- **Acceptance criteria:**
  - Same seed yields identical graph
  - Graph is connected within generated region
  - Road classes respect hierarchy adjacency rules
  - Every edge has valid lane and direction data
- **Validation:** node --test tests/unit/world/road_graph.test.js
- **Risk and rollback:** Risk: disconnected graph. Rollback: regenerate seed region; generator is deterministic.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.2.2.1 — Intersection generation

- **Task ID:** 2.2.2.1
- **Requirement IDs:** WRL-0007, WRL-0008, WRL-0009, WRL-0010, WRL-0022, WRL-0036, WRL-0040
- **Objective:** Generate road intersections with valid topology and right-of-way data.
- **Exact scope:** Implement src/world/intersections.js: intersection nodes, approach lanes, traffic-control assignment, right-of-way rules; integrated into the road graph; DOM-free.
- **Explicit non-goals:** No rendering; no traffic simulation yet.
- **Dependencies:** 2.2.1.1
- **Expected files or modules:** src/world/intersections.js, tests/unit/world/intersections.test.js
- **Acceptance criteria:**
  - Intersections connect only to valid approaching roads
  - Control assignments are deterministic
  - No orphan lanes at any intersection
- **Validation:** node --test tests/unit/world/intersections.test.js
- **Risk and rollback:** Risk: invalid topology. Rollback: regenerate; intersection data is derived from the graph.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.2.3.1 — Interchanges, bridges, and tunnels

- **Task ID:** 2.2.3.1
- **Requirement IDs:** WRL-0003, WRL-0020, WRL-0025
- **Objective:** Generate limited-access interchanges and bridge/tunnel placements.
- **Exact scope:** Implement src/world/interchanges.js: interchange templates on highway junctions, bridge/tunnel segments with elevation handling; DOM-free.
- **Explicit non-goals:** No rendering of structures; topology and elevation data only.
- **Dependencies:** 2.2.1.1, 2.1.2.1
- **Expected files or modules:** src/world/interchanges.js, tests/unit/world/interchanges.test.js
- **Acceptance criteria:**
  - Interchanges connect highway junctions without at-grade crossings
  - Bridge and tunnel segments carry valid elevation data
  - Placement is deterministic per seed
- **Validation:** node --test tests/unit/world/interchanges.test.js
- **Risk and rollback:** Risk: elevation conflicts. Rollback: regenerate; data-only change.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.2.4.1 — Road geometry: crown, banking, markings

- **Task ID:** 2.2.4.1
- **Requirement IDs:** WRL-0024, WRL-0030, WRL-0031
- **Objective:** Produce road segment geometry with crown, banking, and marking data.
- **Exact scope:** Implement src/world/road_geometry.js: per-segment centerline, width, crown, banking from elevation, lane markings and sign data; DOM-free.
- **Explicit non-goals:** No mesh building or rendering.
- **Dependencies:** 2.2.1.1, 2.1.2.1
- **Expected files or modules:** src/world/road_geometry.js, tests/unit/world/road_geometry.test.js
- **Acceptance criteria:**
  - Segments form continuous centerlines
  - Crown and banking are consistent with elevation
  - Markings follow lane data
  - All geometry is deterministic per seed
- **Validation:** node --test tests/unit/world/road_geometry.test.js
- **Risk and rollback:** Risk: geometry/collision mismatch. Rollback: regenerate; single-pass data source.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.2.5.1 — Road surface data and collision metadata

- **Task ID:** 2.2.5.1
- **Requirement IDs:** WRL-0031, WRL-0035
- **Objective:** Derive surface friction data and collision metadata from road geometry in one pass.
- **Exact scope:** Implement src/world/road_surface.js: surface material lookup, friction values, and collision metadata derived from the same geometry pass; DOM-free.
- **Explicit non-goals:** No collision solver; metadata only.
- **Dependencies:** 2.2.4.1
- **Expected files or modules:** src/world/road_surface.js, tests/unit/world/road_surface.test.js
- **Acceptance criteria:**
  - Surface and collision data derive from the same geometry
  - Sampled collision points lie on segment surfaces
  - Friction values are within defined ranges
- **Validation:** node --test tests/unit/world/road_surface.test.js
- **Risk and rollback:** Risk: render/physics divergence. Rollback: regenerate; single-pass design prevents divergence.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 2.3 — Chunks and streaming

#### Task 2.3.1.1 — Chunk grid and generation pipeline

- **Task ID:** 2.3.1.1
- **Requirement IDs:** WRL-0032, WRL-0035
- **Objective:** Build the chunk pipeline that generates world chunks around a position.
- **Exact scope:** Implement src/world/chunks.js: chunk grid indexing, generation of terrain+roads+environment per chunk, lifecycle state; DOM-free.
- **Explicit non-goals:** No loading/unloading policy yet; generation pipeline only.
- **Dependencies:** 2.1.2.1, 2.2.1.1, 2.4.1.1
- **Expected files or modules:** src/world/chunks.js, tests/unit/world/chunks.test.js
- **Acceptance criteria:**
  - Chunks generate deterministically from their coordinates and seed
  - Chunk boundaries share consistent data
  - Pipeline produces complete chunk payloads
- **Validation:** node --test tests/unit/world/chunks.test.js
- **Risk and rollback:** Risk: boundary inconsistencies. Rollback: regenerate chunks.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.3.2.1 — Predictive chunk loading

- **Task ID:** 2.3.2.1
- **Requirement IDs:** WRL-0033, WRL-0035
- **Objective:** Load and unload chunks around the player with predictive loading.
- **Exact scope:** Implement src/world/streaming.js: neighborhood loading policy, unload of distant chunks, predictive loading ahead of travel direction; DOM-free policy layer.
- **Explicit non-goals:** No rendering or scene management; streaming policy only.
- **Dependencies:** 2.3.1.1
- **Expected files or modules:** src/world/streaming.js, tests/unit/world/streaming.test.js
- **Acceptance criteria:**
  - Chunks within the radius are present
  - Distant chunks are released
  - Predictive loading prefetches chunks along the expected travel direction
- **Validation:** node --test tests/unit/world/streaming.test.js
- **Risk and rollback:** Risk: thrashing under fast travel. Rollback: policy tuning via configuration.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.3.3.1 — Deterministic regeneration

- **Task ID:** 2.3.3.1
- **Requirement IDs:** WRL-0034, SYS-0005
- **Objective:** Verify and enforce that any chunk can be regenerated identically from the seed.
- **Exact scope:** Add regeneration tests and a regeneration helper that drops cached chunk data and rebuilds from seed; DOM-free.
- **Explicit non-goals:** No new generation features; verification and helper only.
- **Dependencies:** 2.3.1.1
- **Expected files or modules:** tests/integration/world/determinism.test.js, src/world/chunks.js (helper)
- **Acceptance criteria:**
  - Regenerated chunks are byte-identical to originals
  - Regeneration works after cache clear
- **Validation:** node --test tests/integration/world/determinism.test.js
- **Risk and rollback:** Risk: hidden state in chunks. Rollback: regenerate; helper is additive.
- **Status:** ready
- **Task type:** test
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 2.4 — Environment

#### Task 2.4.1.1 — Vegetation placement data

- **Task ID:** 2.4.1.1
- **Requirement IDs:** WRL-0013, WRL-0028
- **Objective:** Generate deterministic vegetation placement data per chunk.
- **Exact scope:** Implement src/world/vegetation.js: plant/tree placement from terrain class and noise, density controls, instance records; DOM-free.
- **Explicit non-goals:** No rendering of vegetation; placement data only.
- **Dependencies:** 2.1.3.1
- **Expected files or modules:** src/world/vegetation.js, tests/unit/world/vegetation.test.js
- **Acceptance criteria:**
  - Placement is deterministic per seed
  - Vegetation avoids road surfaces
  - Density controls change counts predictably
- **Validation:** node --test tests/unit/world/vegetation.test.js
- **Risk and rollback:** Risk: placement on roads. Rollback: regenerate; data-only change.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.4.2.1 — Roadside objects

- **Task ID:** 2.4.2.1
- **Requirement IDs:** WRL-0027, WRL-0030
- **Objective:** Place signs, barriers, lighting, and roadside objects deterministically.
- **Exact scope:** Implement src/world/roadside.js: object placement rules by road class, sign and marking records, deterministic placement; DOM-free.
- **Explicit non-goals:** No rendering; placement records only.
- **Dependencies:** 2.2.4.1
- **Expected files or modules:** src/world/roadside.js, tests/unit/world/roadside.test.js
- **Acceptance criteria:**
  - Objects are deterministic per seed
  - Placement respects road class rules
  - No objects overlap road driving lanes
- **Validation:** node --test tests/unit/world/roadside.test.js
- **Risk and rollback:** Risk: overlapping placements. Rollback: regenerate; data-only change.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.4.3.1 — Buildings and district variation

- **Task ID:** 2.4.3.1
- **Requirement IDs:** WRL-0010, WRL-0011, WRL-0012, WRL-0026, WRL-0029
- **Objective:** Generate city, town, suburban, and district building placement data.
- **Exact scope:** Implement src/world/districts.js: settlement generation, district zoning, building footprints and placement; DOM-free.
- **Explicit non-goals:** No building rendering; placement data only.
- **Dependencies:** 2.1.3.1, 2.2.1.1
- **Expected files or modules:** src/world/districts.js, tests/unit/world/districts.test.js
- **Acceptance criteria:**
  - Districts form deterministically per seed
  - Buildings avoid road corridors
  - Settlement types match terrain context
- **Validation:** node --test tests/unit/world/districts.test.js
- **Risk and rollback:** Risk: buildings blocking roads. Rollback: regenerate; data-only change.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 2.4.4.1 — Weather and time-of-day state

- **Task ID:** 2.4.4.1
- **Requirement IDs:** WRL-0046, WRL-0047, WRL-0048, WRL-0049
- **Objective:** Define the weather and time-of-day state machine used by world and rendering.
- **Exact scope:** Implement src/world/weather.js: weather states (clear, rain, fog, snow), intensity parameters, day/night time progression, deterministic seeded initial state; DOM-free.
- **Explicit non-goals:** No weather rendering or physics effects; state only.
- **Dependencies:** 1.4.2.1
- **Expected files or modules:** src/world/weather.js, tests/unit/world/weather.test.js
- **Acceptance criteria:**
  - State transitions are deterministic for a seed
  - Intensity parameters are bounded
  - Time progression advances consistently
- **Validation:** node --test tests/unit/world/weather.test.js
- **Risk and rollback:** Risk: unstable transitions. Rollback: revert; state machine is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 3 — Phase 3 — Rendering

### 3.1 — Renderer core

#### Task 3.1.1.1 — WebGL2 context and capability detection

- **Task ID:** 3.1.1.1
- **Requirement IDs:** SYS-0007, SYS-0008
- **Objective:** Create the WebGL2 context and runtime capability detection with fallbacks.
- **Exact scope:** Implement src/render/gl.js: context creation, capability probe (extensions, limits), unsupported-browser reporting; follows COMPATIBILITY_MATRIX.md.
- **Explicit non-goals:** No scene rendering yet; context and probe only.
- **Dependencies:** 1.2.3.1
- **Expected files or modules:** src/render/gl.js, tests/unit/render/gl.test.js (probe logic, DOM-free parts)
- **Acceptance criteria:**
  - Context creation fails gracefully when WebGL2 is unavailable
  - Capability probe reports the detected feature set
  - Fallback behavior matches the compatibility matrix
- **Validation:** node --test tests/unit/render/gl.test.js; manual browser check of the probe output
- **Risk and rollback:** Risk: context loss handling. Rollback: revert; detection is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.1.2.1 — Shader program management

- **Task ID:** 3.1.2.1
- **Requirement IDs:** SYS-0001
- **Objective:** Provide shader compilation, caching, and variant management.
- **Exact scope:** Implement src/render/shader.js: program compilation with error reporting, uniform/attribute setup, shader cache; DOM-free logic with injected GL.
- **Explicit non-goals:** No game shaders yet; the management layer only.
- **Dependencies:** 3.1.1.1
- **Expected files or modules:** src/render/shader.js, tests/unit/render/shader.test.js
- **Acceptance criteria:**
  - Compile errors surface readable messages
  - Programs cache by source key
  - Uniform/attribute binding is validated
- **Validation:** node --test tests/unit/render/shader.test.js with a stub GL context
- **Risk and rollback:** Risk: shader compile failures at runtime. Rollback: revert; layer is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.1.3.1 — Camera and lens

- **Task ID:** 3.1.3.1
- **Requirement IDs:** VIS-0400 series (camera)
- **Objective:** Implement the driving and free camera with lens parameters.
- **Exact scope:** Implement src/render/camera.js: chase-camera positioning, look-ahead, free-camera controls, lens distortion parameters; DOM-free math.
- **Explicit non-goals:** No rendering; camera math only.
- **Dependencies:** 1.4.1.1
- **Expected files or modules:** src/render/camera.js, tests/unit/render/camera.test.js
- **Acceptance criteria:**
  - Chase camera follows vehicle with smooth look-ahead
  - Camera never inverts or clips through ground by default
  - Lens parameters apply as documented
- **Validation:** node --test tests/unit/render/camera.test.js
- **Risk and rollback:** Risk: camera flipping at high speed. Rollback: revert; camera math is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.2 — Sky and atmosphere

#### Task 3.2.1.1 — Procedural sky, sun, and atmosphere

- **Task ID:** 3.2.1.1
- **Requirement IDs:** VIS-0380 series (sky/atmosphere)
- **Objective:** Render the procedural sky with sun position and atmospheric haze.
- **Exact scope:** Implement src/render/sky.js: sky shader, sun/moon disc, horizon haze, sun position from time-of-day; DOM-free math + shader.
- **Explicit non-goals:** No clouds or weather effects yet.
- **Dependencies:** 3.1.1.1, 3.1.2.1, 2.4.4.1
- **Expected files or modules:** src/render/sky.js
- **Acceptance criteria:**
  - Sky shows a moving sun consistent with time-of-day
  - Haze is consistent with camera distance
  - No shader errors at any sun angle
- **Validation:** Manual smoke check in browser across day/night; check console for shader errors
- **Risk and rollback:** Risk: shader precision issues at horizon. Rollback: revert; sky is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.2.2.1 — Cloud rendering and animation

- **Task ID:** 3.2.2.1
- **Requirement IDs:** VIS-0385 series (clouds)
- **Objective:** Render deterministic clouds with parallax and animation.
- **Exact scope:** Implement src/render/clouds.js: cloud layer shader, seeded cloud distribution, wind animation; follows weather state.
- **Explicit non-goals:** No volumetric cloud simulation; layered cloud rendering.
- **Dependencies:** 3.2.1.1, 2.4.4.1
- **Expected files or modules:** src/render/clouds.js
- **Acceptance criteria:**
  - Clouds move with wind direction
  - Cloud coverage follows weather state
  - Distribution is deterministic per seed
- **Validation:** Manual smoke check; determinism check via seeded parameters
- **Risk and rollback:** Risk: performance cost. Rollback: revert; cloud layer is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.3 — Terrain rendering

#### Task 3.3.1.1 — Terrain mesh generation and LOD

- **Task ID:** 3.3.1.1
- **Requirement IDs:** WRL-0023, VIS-0310 series (terrain/LOD)
- **Objective:** Build terrain meshes from heightfields with distance-based LOD.
- **Exact scope:** Implement src/render/terrain_mesh.js: heightfield-to-mesh conversion, normal computation, LOD selection by distance; DOM-free mesh data.
- **Explicit non-goals:** No shaders or materials yet; mesh data only.
- **Dependencies:** 2.1.2.1, 3.1.1.1
- **Expected files or modules:** src/render/terrain_mesh.js, tests/unit/render/terrain_mesh.test.js
- **Acceptance criteria:**
  - Mesh vertices follow the heightfield
  - LOD selection reduces triangle count with distance
  - Mesh data is deterministic per chunk
- **Validation:** node --test tests/unit/render/terrain_mesh.test.js
- **Risk and rollback:** Risk: mesh/terrain mismatch. Rollback: revert; derived from the same heightfield data.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.3.2.1 — Terrain texturing and material blending

- **Task ID:** 3.3.2.1
- **Requirement IDs:** VIS-0001, VIS-0030 series (procedural textures/triplanar), WRL-0031
- **Objective:** Apply procedural terrain texturing with material blending by class.
- **Exact scope:** Implement src/render/terrain_tex.js: procedural terrain material parameters, class blending, detail masks; DOM-free parameters + shader hooks.
- **Explicit non-goals:** No external texture assets; procedural only.
- **Dependencies:** 2.1.3.1, 3.3.1.1
- **Expected files or modules:** src/render/terrain_tex.js
- **Acceptance criteria:**
  - Terrain colors blend between adjacent classes
  - Material parameters come from terrain classification
  - No external texture references
- **Validation:** Manual smoke check; artifact validator for external references
- **Risk and rollback:** Risk: visual noise. Rollback: revert; parameters are additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.4 — Road rendering

#### Task 3.4.1.1 — Instanced road segment rendering

- **Task ID:** 3.4.1.1
- **Requirement IDs:** WRL-0031, VIS-0313 series (instancing/batching)
- **Objective:** Render road segments with instancing and per-segment surface data.
- **Exact scope:** Implement src/render/roads.js: road mesh construction from road geometry, instancing, surface tinting from road_surface data.
- **Explicit non-goals:** No markings detail beyond base segments in this task.
- **Dependencies:** 2.2.4.1, 2.2.5.1, 3.1.1.1
- **Expected files or modules:** src/render/roads.js
- **Acceptance criteria:**
  - Roads render aligned to generated geometry
  - Surface tint reflects road surface data
  - Rendering uses instancing (single draw for segment batches)
- **Validation:** Manual smoke check; verify draw call batching in the debug preset
- **Risk and rollback:** Risk: alignment mismatch with physics. Rollback: revert; uses the same geometry pass.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.4.2.1 — Road markings and signs rendering

- **Task ID:** 3.4.2.1
- **Requirement IDs:** WRL-0030, WRL-0027
- **Objective:** Render lane markings, signs, and roadside objects.
- **Exact scope:** Implement src/render/road_details.js: markings geometry, sign rendering from roadside data, barriers.
- **Explicit non-goals:** No traffic-control animation yet.
- **Dependencies:** 3.4.1.1, 2.4.2.1
- **Expected files or modules:** src/render/road_details.js
- **Acceptance criteria:**
  - Markings align with lane data
  - Signs appear at generated placements
  - Details cull with distance
- **Validation:** Manual smoke check
- **Risk and rollback:** Risk: detail overdraw. Rollback: revert; details are additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.5 — Vehicle rendering

#### Task 3.5.1.1 — Vehicle body, wheels, and glass rendering

- **Task ID:** 3.5.1.1
- **Requirement IDs:** VEH-0008, VEH-0009, VEH-0011, VEH-0012, VEH-0013, VEH-0014, VEH-0015
- **Objective:** Render vehicle bodies with wheels, glass, and rotating parts.
- **Exact scope:** Implement src/render/vehicle.js: parametric vehicle body mesh, wheel rotation, glass shading, mechanical part animation hooks.
- **Explicit non-goals:** No traffic vehicles yet; the player vehicle renderer only.
- **Dependencies:** 3.1.1.1, 3.1.2.1
- **Expected files or modules:** src/render/vehicle.js
- **Acceptance criteria:**
  - Wheels rotate with vehicle speed
  - Glass renders transparently with reflections
  - Mechanical animation hooks drive from simulation state
- **Validation:** Manual smoke check; console error-free
- **Risk and rollback:** Risk: shader complexity. Rollback: revert; renderer is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.5.2.1 — Vehicle lights and cockpit rendering

- **Task ID:** 3.5.2.1
- **Requirement IDs:** VEH-0010, VEH-0016, VEH-0017
- **Objective:** Render functional headlights, tail lights, and the cockpit.
- **Exact scope:** Implement src/render/vehicle_lights.js and src/render/cockpit.js: light cones, emissive lamps, dashboard and instrument rendering.
- **Explicit non-goals:** No light-shadow baking; dynamic lights only.
- **Dependencies:** 3.5.1.1
- **Expected files or modules:** src/render/vehicle_lights.js, src/render/cockpit.js
- **Acceptance criteria:**
  - Headlights illuminate forward at night
  - Tail lights and signals render correctly
  - Cockpit instruments display simulation values
- **Validation:** Manual smoke check at day and night
- **Risk and rollback:** Risk: light performance cost. Rollback: revert; lights are additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.6 — Lighting and shadows

#### Task 3.6.1.1 — Sun lighting and shadows

- **Task ID:** 3.6.1.1
- **Requirement IDs:** VIS-0080 series (lighting/shadows)
- **Objective:** Implement directional sun lighting with shadow mapping.
- **Exact scope:** Implement src/render/lighting.js: directional light, shadow map generation and sampling, cascade distance configuration.
- **Explicit non-goals:** No baked lighting yet; dynamic sun only.
- **Dependencies:** 3.1.1.1, 3.3.1.1, 3.4.1.1
- **Expected files or modules:** src/render/lighting.js
- **Acceptance criteria:**
  - Scene is lit consistently with sky sun position
  - Shadows appear on terrain and roads
  - Shadow distance follows quality tier
- **Validation:** Manual smoke check; debug preset shows shadow diagnostics
- **Risk and rollback:** Risk: shadow acne/peter-panning. Rollback: revert; lighting is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.6.2.1 — Dynamic per-object lights and probes

- **Task ID:** 3.6.2.1
- **Requirement IDs:** VIS-0110 series (probes/dynamic lights)
- **Objective:** Add dynamic lights for vehicles and probe-based ambient approximations.
- **Exact scope:** Implement src/render/dynamic_lights.js: per-vehicle light sources, light probe approximations for ambient, update budgets.
- **Explicit non-goals:** No full global illumination; approximations only.
- **Dependencies:** 3.6.1.1, 3.5.2.1
- **Expected files or modules:** src/render/dynamic_lights.js
- **Acceptance criteria:**
  - Vehicle lights contribute to scene illumination
  - Probe ambient is stable and deterministic
  - Light counts respect quality tiers
- **Validation:** Manual smoke check; performance preset diagnostics
- **Risk and rollback:** Risk: light count explosion. Rollback: revert; budgets enforce limits.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.7 — Post-processing

#### Task 3.7.1.1 — Tonemapping, color grading, and AA

- **Task ID:** 3.7.1.1
- **Requirement IDs:** VIS-0230 series (tonemapping/AA)
- **Objective:** Implement the base post-processing chain.
- **Exact scope:** Implement src/render/postfx.js: tonemapping (filmic), color grading, temporal/spatial AA selection by capability.
- **Explicit non-goals:** No weather-specific effects yet.
- **Dependencies:** 3.1.1.1, 3.6.1.1
- **Expected files or modules:** src/render/postfx.js
- **Acceptance criteria:**
  - Image output is tone-mapped and graded
  - AA method adapts to capability
  - No banding or shader errors
- **Validation:** Manual smoke check across quality tiers
- **Risk and rollback:** Risk: banding or cost. Rollback: revert; postfx chain is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 3.7.2.1 — Weather and wetness visual effects

- **Task ID:** 3.7.2.1
- **Requirement IDs:** VIS-0250 series (weather/wet), VIS-0380 series
- **Objective:** Implement rain, wet surface, fog, and precipitation visuals.
- **Exact scope:** Implement src/render/weather_fx.js: rain streaks, wetness blending, fog, puddles, windshield effects; driven by weather state.
- **Explicit non-goals:** No full volumetric fog simulation; layered effects.
- **Dependencies:** 3.7.1.1, 2.4.4.1
- **Expected files or modules:** src/render/weather_fx.js
- **Acceptance criteria:**
  - Wet/dry transitions follow weather state
  - Rain and fog appear with weather intensity
  - Effects respect quality tiers
- **Validation:** Manual smoke check in rain and fog states
- **Risk and rollback:** Risk: fill-rate cost. Rollback: revert; effects are additive and tier-gated.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 3.8 — HUD rendering

#### Task 3.8.1.1 — Canvas HUD and DOM overlay rendering

- **Task ID:** 3.8.1.1
- **Requirement IDs:** UX-0006, UX-0013
- **Objective:** Provide the HUD rendering layer for driving information and overlays.
- **Exact scope:** Implement src/render/hud.js: canvas HUD drawing primitives, DOM overlay management, widget update pipeline from simulation state.
- **Explicit non-goals:** No preset configuration yet; the rendering layer only.
- **Dependencies:** 1.4.1.1
- **Expected files or modules:** src/render/hud.js
- **Acceptance criteria:**
  - HUD elements update from simulation state
  - DOM overlays render above canvas
  - HUD drawing is frame-budget aware
- **Validation:** Manual smoke check in driving view
- **Risk and rollback:** Risk: HUD cost. Rollback: revert; layer is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 4 — Phase 4 — Vehicle simulation

### 4.1 — Vehicle model

#### Task 4.1.1.1 — Vehicle state and parameter system

- **Task ID:** 4.1.1.1
- **Requirement IDs:** VEH-0001, VEH-0007, PHY-0001
- **Objective:** Define the vehicle state data structure and parameter system.
- **Exact scope:** Implement src/vehicle/state.js: vehicle parameters (mass, geometry, powertrain), state (position, velocity, rotation), telemetry buffer; DOM-free.
- **Explicit non-goals:** No physics integration yet; data model only.
- **Dependencies:** 1.4.1.1, 1.4.3.1
- **Expected files or modules:** src/vehicle/state.js, tests/unit/vehicle/state.test.js
- **Acceptance criteria:**
  - State initializes from parameters
  - Telemetry records simulation values
  - Parameter validation rejects invalid masses/dimensions
- **Validation:** node --test tests/unit/vehicle/state.test.js
- **Risk and rollback:** Risk: schema churn. Rollback: revert; additive migration via config.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.2.1 — Mass and weight distribution

- **Task ID:** 4.1.2.1
- **Requirement IDs:** PHY-0001, PHY-0002, PHY-0004
- **Objective:** Implement vehicle mass, center of gravity, and weight distribution.
- **Exact scope:** Implement src/vehicle/mass.js: axle loads, weight distribution from parameters, load-transfer helpers; DOM-free.
- **Explicit non-goals:** No suspension or tire forces yet.
- **Dependencies:** 4.1.1.1
- **Expected files or modules:** src/vehicle/mass.js, tests/unit/vehicle/mass.test.js
- **Acceptance criteria:**
  - Axle loads match the mass distribution
  - Load transfer under acceleration/braking is physically consistent
  - No negative or NaN loads under normal inputs
- **Validation:** node --test tests/unit/vehicle/mass.test.js
- **Risk and rollback:** Risk: incorrect distribution. Rollback: revert; pure functions.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.3.1 — Tire model

- **Task ID:** 4.1.3.1
- **Requirement IDs:** PHY-0030 series (tires)
- **Objective:** Implement the tire force model with slip, load sensitivity, and grip.
- **Exact scope:** Implement src/vehicle/tires.js: slip angle/ratio computation, grip curves, load sensitivity, combined slip; DOM-free.
- **Explicit non-goals:** No temperature/wear in this task; force model only.
- **Dependencies:** 4.1.2.1
- **Expected files or modules:** src/vehicle/tires.js, tests/unit/vehicle/tires.test.js
- **Acceptance criteria:**
  - Forces are bounded by grip curves
  - Load sensitivity reduces peak grip with load
  - Combined slip behaves monotonically
  - No NaN under extreme slip
- **Validation:** node --test tests/unit/vehicle/tires.test.js
- **Risk and rollback:** Risk: unstable forces. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.4.1 — Suspension

- **Task ID:** 4.1.4.1
- **Requirement IDs:** PHY-0010 series (suspension)
- **Objective:** Implement spring/damper suspension with travel limits and load transfer.
- **Exact scope:** Implement src/vehicle/suspension.js: per-wheel spring/damper, travel limits, bump response, load transfer integration; DOM-free.
- **Explicit non-goals:** No steering interaction yet.
- **Dependencies:** 4.1.2.1, 4.1.3.1
- **Expected files or modules:** src/vehicle/suspension.js, tests/unit/vehicle/suspension.test.js
- **Acceptance criteria:**
  - Wheels stay within travel limits
  - Spring/damper response is stable under step inputs
  - Load transfer matches mass distribution
- **Validation:** node --test tests/unit/vehicle/suspension.test.js
- **Risk and rollback:** Risk: oscillation instability. Rollback: revert; tuning via parameters.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.5.1 — Steering

- **Task ID:** 4.1.5.1
- **Requirement IDs:** PHY-0020 series (steering)
- **Objective:** Implement steering geometry and driver steering input.
- **Exact scope:** Implement src/vehicle/steering.js: steering ratio, lock, Ackermann approximation, self-aligning torque, steering state; DOM-free.
- **Explicit non-goals:** No force-feedback hardware in this task; signal generation only.
- **Dependencies:** 4.1.4.1
- **Expected files or modules:** src/vehicle/steering.js, tests/unit/vehicle/steering.test.js
- **Acceptance criteria:**
  - Steering angle respects lock limits
  - Self-aligning torque returns the wheel straight
  - Steering response is stable and bounded
- **Validation:** node --test tests/unit/vehicle/steering.test.js
- **Risk and rollback:** Risk: jitter at lock. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.6.1 — Engine and powertrain

- **Task ID:** 4.1.6.1
- **Requirement IDs:** PHY-0050 series (engine)
- **Objective:** Implement engine torque curves and throttle behavior.
- **Exact scope:** Implement src/vehicle/engine.js: torque/power curves, RPM behavior, rev limiter, throttle response, engine braking; DOM-free.
- **Explicit non-goals:** No transmission in this task; engine only.
- **Dependencies:** 4.1.1.1
- **Expected files or modules:** src/vehicle/engine.js, tests/unit/vehicle/engine.test.js
- **Acceptance criteria:**
  - Torque output follows the curve
  - Rev limiter caps RPM
  - Throttle response is stable
  - Engine braking responds to throttle
- **Validation:** node --test tests/unit/vehicle/engine.test.js
- **Risk and rollback:** Risk: incorrect curve interpolation. Rollback: revert; data-driven curves.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.7.1 — Transmission and differentials

- **Task ID:** 4.1.7.1
- **Requirement IDs:** PHY-0090 series (drivetrain/transmission)
- **Objective:** Implement gear ratios, transmissions, and differential behavior.
- **Exact scope:** Implement src/vehicle/drivetrain.js: manual/automatic/sequential behavior, clutch engagement, differential types, torque distribution; DOM-free.
- **Explicit non-goals:** No hydraulics; drivetrain logic only.
- **Dependencies:** 4.1.6.1
- **Expected files or modules:** src/vehicle/drivetrain.js, tests/unit/vehicle/drivetrain.test.js
- **Acceptance criteria:**
  - Gear ratios produce expected wheel torque
  - Clutch engagement is stable
  - Differential behavior matches the selected type
- **Validation:** node --test tests/unit/vehicle/drivetrain.test.js
- **Risk and rollback:** Risk: shift instability. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.8.1 — Braking

- **Task ID:** 4.1.8.1
- **Requirement IDs:** PHY-0110 series (braking)
- **Objective:** Implement brake force, distribution, and ABS.
- **Exact scope:** Implement src/vehicle/brakes.js: brake pressure/force, bias, lock detection, ABS modulation, brake temperature; DOM-free.
- **Explicit non-goals:** No brake fade detail beyond temperature in this task.
- **Dependencies:** 4.1.2.1
- **Expected files or modules:** src/vehicle/brakes.js, tests/unit/vehicle/brakes.test.js
- **Acceptance criteria:**
  - Brake force follows pressure and bias
  - ABS modulates locking wheels
  - No wheel locks when ABS is enabled on grippy surfaces
- **Validation:** node --test tests/unit/vehicle/brakes.test.js
- **Risk and rollback:** Risk: brake instability. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.9.1 — Aerodynamics

- **Task ID:** 4.1.9.1
- **Requirement IDs:** PHY-0120 series (aerodynamics)
- **Objective:** Implement drag, downforce, and aerodynamic balance.
- **Exact scope:** Implement src/vehicle/aero.js: drag/downforce from speed, balance, slipstream effects; DOM-free.
- **Explicit non-goals:** No active aero; passive aero model only.
- **Dependencies:** 4.1.1.1
- **Expected files or modules:** src/vehicle/aero.js, tests/unit/vehicle/aero.test.js
- **Acceptance criteria:**
  - Drag rises with speed squared
  - Downforce scales with speed
  - Forces remain stable at all speeds
- **Validation:** node --test tests/unit/vehicle/aero.test.js
- **Risk and rollback:** Risk: numerical overflow at extreme speeds. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.10.1 — Collision and damage

- **Task ID:** 4.1.10.1
- **Requirement IDs:** PHY-0140 series (collision/damage)
- **Objective:** Implement vehicle-world and vehicle-vehicle collision with damage.
- **Exact scope:** Implement src/vehicle/collision.js: collision detection against road/terrain data, response, damage accumulation, damage-dependent handling modifiers; DOM-free.
- **Explicit non-goals:** No debris physics; response and damage state only.
- **Dependencies:** 2.2.5.1, 4.1.2.1
- **Expected files or modules:** src/vehicle/collision.js, tests/unit/vehicle/collision.test.js
- **Acceptance criteria:**
  - Collisions produce a response consistent with impact velocity
  - Damage accumulates and affects handling
  - No tunneling at normal speeds
- **Validation:** node --test tests/unit/vehicle/collision.test.js
- **Risk and rollback:** Risk: penetration jitter. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.1.11.1 — Thermal systems

- **Task ID:** 4.1.11.1
- **Requirement IDs:** PHY-0160 series (thermal)
- **Objective:** Implement heat transfer for engine, brakes, and tires.
- **Exact scope:** Implement src/vehicle/thermal.js: thermal models for engine, brakes, tires, fluids, cooling; DOM-free.
- **Explicit non-goals:** No mechanical failure simulation yet; temperatures only.
- **Dependencies:** 4.1.6.1, 4.1.8.1, 4.1.3.1
- **Expected files or modules:** src/vehicle/thermal.js, tests/unit/vehicle/thermal.test.js
- **Acceptance criteria:**
  - Temperatures converge stably
  - Cooling responds to load and speed
  - Temperatures stay bounded
- **Validation:** node --test tests/unit/vehicle/thermal.test.js
- **Risk and rollback:** Risk: thermal runaway. Rollback: revert; model is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 4.2 — Simulation integration

#### Task 4.2.1.1 — Fixed-timestep simulation loop

- **Task ID:** 4.2.1.1
- **Requirement IDs:** PHY fixed-timestep, SYS-0001
- **Objective:** Integrate vehicle systems into the fixed-timestep simulation loop.
- **Exact scope:** Implement src/vehicle/sim.js: per-step integration of all vehicle subsystems with the fixed-timestep clock; DOM-free.
- **Explicit non-goals:** No player input binding yet; simulation integration only.
- **Dependencies:** 1.4.6.1, 4.1.1.1, 4.1.2.1, 4.1.3.1, 4.1.4.1, 4.1.5.1, 4.1.6.1, 4.1.7.1, 4.1.8.1, 4.1.9.1, 4.1.10.1, 4.1.11.1
- **Expected files or modules:** src/vehicle/sim.js, tests/integration/vehicle/sim.test.js
- **Acceptance criteria:**
  - Simulation advances deterministically at the fixed rate
  - Vehicle stays on the road under gentle steering
  - No NaN in state over long runs
  - Behavior is consistent across simulated frame rates
- **Validation:** node --test tests/integration/vehicle/sim.test.js
- **Risk and rollback:** Risk: integration divergence. Rollback: revert; tests guard regressions.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 4.2.2.1 — Telemetry and validation

- **Task ID:** 4.2.2.1
- **Requirement IDs:** PHY-0390 series (validation), TST-0001 series
- **Objective:** Provide telemetry recording and physics validation scenarios.
- **Exact scope:** Implement src/vehicle/telemetry.js and tests/integration/vehicle/validation.test.js: telemetry stream, invariant checks, regression scenarios.
- **Explicit non-goals:** No UI for telemetry yet; recording and tests only.
- **Dependencies:** 4.2.1.1
- **Expected files or modules:** src/vehicle/telemetry.js, tests/integration/vehicle/validation.test.js
- **Acceptance criteria:**
  - Telemetry records the full state set
  - Invariant checks pass on reference scenarios
  - Regression scenarios detect known-bad behavior
- **Validation:** node --test tests/integration/vehicle/validation.test.js
- **Risk and rollback:** Risk: flaky tolerances. Rollback: revert; tolerances are explicit constants.
- **Status:** ready
- **Task type:** test
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 5 — Phase 5 — Traffic and police

### 5.1 — Traffic

#### Task 5.1.1.1 — Traffic spawning and routing

- **Task ID:** 5.1.1.1
- **Requirement IDs:** WRL-0036, WRL-0042, WRL-0043, WRL-0044
- **Objective:** Spawn traffic on the road graph with routing and despawning.
- **Exact scope:** Implement src/traffic/traffic.js: spawn points on road classes, routing along the graph, despawn at destinations; DOM-free.
- **Explicit non-goals:** No lane-level behavior yet; spawn/routing only.
- **Dependencies:** 2.2.1.1, 4.1.1.1
- **Expected files or modules:** src/traffic/traffic.js, tests/unit/traffic/traffic.test.js
- **Acceptance criteria:**
  - Spawned vehicles follow valid routes
  - Density follows configuration
  - Despawning keeps active counts bounded
- **Validation:** node --test tests/unit/traffic/traffic.test.js
- **Risk and rollback:** Risk: spawn starvation. Rollback: revert; policy is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 5.1.2.1 — Lane following and lane changes

- **Task ID:** 5.1.2.1
- **Requirement IDs:** WRL-0037, WRL-0038, WRL-0041
- **Objective:** Implement lane-following and lane-change behavior.
- **Exact scope:** Implement src/traffic/lanes.js: lane positioning, speed compliance, lane-change decision logic; DOM-free.
- **Explicit non-goals:** No intersection behavior yet.
- **Dependencies:** 5.1.1.1, 2.2.2.1
- **Expected files or modules:** src/traffic/lanes.js, tests/unit/traffic/lanes.test.js
- **Acceptance criteria:**
  - Vehicles hold their lane
  - Lane changes only occur when safe
  - Speeds respect limits
- **Validation:** node --test tests/unit/traffic/lanes.test.js
- **Risk and rollback:** Risk: oscillating decisions. Rollback: revert; decision logic is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 5.1.3.1 — Intersection behavior and right-of-way

- **Task ID:** 5.1.3.1
- **Requirement IDs:** WRL-0039, WRL-0040
- **Objective:** Implement intersection handling, traffic control, merging, and yielding.
- **Exact scope:** Implement src/traffic/intersections.js: stop/yield/go on control assignments, merging and yielding at merges; DOM-free.
- **Explicit non-goals:** No traffic-light animation rendering.
- **Dependencies:** 5.1.2.1, 2.2.2.1
- **Expected files or modules:** src/traffic/intersections.js, tests/unit/traffic/intersections.test.js
- **Acceptance criteria:**
  - Vehicles respect right-of-way at intersections
  - Control assignments are honored
  - No collisions in reference scenarios
- **Validation:** node --test tests/unit/traffic/intersections.test.js
- **Risk and rollback:** Risk: deadlock at junctions. Rollback: revert; logic is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 5.1.4.1 — Traffic performance LOD

- **Task ID:** 5.1.4.1
- **Requirement IDs:** WRL-0048, PERF-0016 series
- **Objective:** Implement distance/density-based traffic LOD and fidelity scaling.
- **Exact scope:** Implement src/traffic/lod.js: update-rate and detail scaling by distance, population budgets per quality tier; DOM-free.
- **Explicit non-goals:** No rendering changes; LOD policy only.
- **Dependencies:** 5.1.1.1
- **Expected files or modules:** src/traffic/lod.js, tests/unit/traffic/lod.test.js
- **Acceptance criteria:**
  - Near vehicles update at full fidelity
  - Distant vehicles update at reduced fidelity
  - Population respects the budget
- **Validation:** node --test tests/unit/traffic/lod.test.js
- **Risk and rollback:** Risk: pop-in from LOD changes. Rollback: revert; policy is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 5.2 — Police

#### Task 5.2.1.1 — Police patrol behavior

- **Task ID:** 5.2.1.1
- **Requirement IDs:** WRL-0046, WRL-0047
- **Objective:** Spawn police vehicles with patrol behavior.
- **Exact scope:** Implement src/traffic/police.js: police spawning, patrol routing, and traffic-like driving; DOM-free.
- **Explicit non-goals:** No pursuit logic yet; patrol only.
- **Dependencies:** 5.1.2.1
- **Expected files or modules:** src/traffic/police.js, tests/unit/traffic/police.test.js
- **Acceptance criteria:**
  - Police spawn on valid roads
  - Patrol routes follow the graph
  - Police drive within traffic rules during patrol
- **Validation:** node --test tests/unit/traffic/police.test.js
- **Risk and rollback:** Risk: police behaving like normal traffic only. Rollback: revert; additive behavior.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 5.2.2.1 — Law-enforcement interaction and pursuit

- **Task ID:** 5.2.2.1
- **Requirement IDs:** WRL-0048, WRL-0049
- **Objective:** Implement detection, interaction, and pursuit behavior.
- **Exact scope:** Implement src/traffic/pursuit.js: violation detection, interaction states, pursuit logic with termination conditions; DOM-free.
- **Explicit non-goals:** No radio/UI systems; behavior only.
- **Dependencies:** 5.2.1.1
- **Expected files or modules:** src/traffic/pursuit.js, tests/unit/traffic/pursuit.test.js
- **Acceptance criteria:**
  - Violations are detected from player behavior
  - Pursuit follows and terminates on defined conditions
  - State machine is stable
- **Validation:** node --test tests/unit/traffic/pursuit.test.js
- **Risk and rollback:** Risk: runaway pursuits. Rollback: revert; termination conditions guard.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 6 — Phase 6 — Game experience

### 6.1 — Game flow

#### Task 6.1.1.1 — Boot and loading

- **Task ID:** 6.1.1.1
- **Requirement IDs:** UX-0001
- **Objective:** Implement the boot and loading flow.
- **Exact scope:** Implement src/ui/boot.js: capability checks, asset-free loading, transition to the main menu, unsupported-browser screen.
- **Explicit non-goals:** No gameplay init in this task.
- **Dependencies:** 1.3.1.1, 3.1.1.1
- **Expected files or modules:** src/ui/boot.js
- **Acceptance criteria:**
  - Boot validates capabilities before continuing
  - Loading completes without network access
  - Unsupported browsers see a clear message
- **Validation:** Manual smoke check in a supported and unsupported context
- **Risk and rollback:** Risk: boot hangs. Rollback: revert; boot flow is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.2.1 — Main menu

- **Task ID:** 6.1.2.1
- **Requirement IDs:** UX-0002
- **Objective:** Implement the main menu.
- **Exact scope:** Implement src/ui/menu.js: menu navigation by keyboard, controller, and touch; entries for garage, settings, performance, continue.
- **Explicit non-goals:** No gameplay in this task.
- **Dependencies:** 6.1.1.1, 1.4.5.1
- **Expected files or modules:** src/ui/menu.js
- **Acceptance criteria:**
  - Menu navigates with all input methods
  - Entries launch their targets
  - Save data loads for continue
- **Validation:** Manual smoke check with each input method
- **Risk and rollback:** Risk: navigation bugs. Rollback: revert; additive screen.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.3.1 — Garage and vehicle selection

- **Task ID:** 6.1.3.1
- **Requirement IDs:** UX-0003, UX-0004, VEH-0001, VEH-0007
- **Objective:** Implement the garage and vehicle selection with a vehicle catalog.
- **Exact scope:** Implement src/ui/garage.js and src/vehicle/catalog.js: vehicle list with categories, verified vs. estimated spec provenance, selection persistence.
- **Explicit non-goals:** No vehicle customization depth beyond selection in this task.
- **Dependencies:** 6.1.2.1, 4.1.1.1
- **Expected files or modules:** src/ui/garage.js, src/vehicle/catalog.js
- **Acceptance criteria:**
  - Vehicles are browsable by category
  - Specs show provenance and confidence
  - Selection persists via save system
- **Validation:** Manual smoke check; save/load round-trip test
- **Risk and rollback:** Risk: invented specs presented as verified. Rollback: catalog data corrected in a new commit.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.4.1 — World entry and driving session start

- **Task ID:** 6.1.4.1
- **Requirement IDs:** UX-0005
- **Objective:** Implement world entry from the garage into a driving session.
- **Exact scope:** Implement src/ui/world_entry.js: seed entry, world generation start, chunk streaming warm-up, session transition.
- **Explicit non-goals:** No in-session HUD in this task.
- **Dependencies:** 6.1.3.1, 2.3.2.1
- **Expected files or modules:** src/ui/world_entry.js
- **Acceptance criteria:**
  - A seed enters and generates the starting neighborhood
  - The session starts at a valid road position
  - Entry is repeatable for the same seed
- **Validation:** Manual smoke check with a fixed seed
- **Risk and rollback:** Risk: spawn off-road. Rollback: revert; spawn logic is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.5.1 — Driving HUD

- **Task ID:** 6.1.5.1
- **Requirement IDs:** UX-0006
- **Objective:** Implement the core driving HUD.
- **Exact scope:** Implement src/ui/hud.js: speed, gear, and essential driving information wired to simulation state; uses src/render/hud.js.
- **Explicit non-goals:** No preset system yet; core HUD only.
- **Dependencies:** 6.1.4.1, 3.8.1.1, 4.2.1.1
- **Expected files or modules:** src/ui/hud.js
- **Acceptance criteria:**
  - HUD shows live speed and gear
  - Values match simulation state
  - HUD updates at frame rate without stutter
- **Validation:** Manual smoke check; values cross-checked against telemetry
- **Risk and rollback:** Risk: stale values. Rollback: revert; HUD is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.6.1 — Pause menu

- **Task ID:** 6.1.6.1
- **Requirement IDs:** UX-0007
- **Objective:** Implement the pause menu.
- **Exact scope:** Implement src/ui/pause.js: pause states, resume, settings access, quit to menu, input handling.
- **Explicit non-goals:** No settings editing in this task.
- **Dependencies:** 6.1.5.1
- **Expected files or modules:** src/ui/pause.js
- **Acceptance criteria:**
  - Pause halts the simulation without quitting
  - Resume continues correctly
  - Quit returns to the menu cleanly
- **Validation:** Manual smoke check
- **Risk and rollback:** Risk: pause/state desync. Rollback: revert; additive screen.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.7.1 — Settings

- **Task ID:** 6.1.7.1
- **Requirement IDs:** UX-0008
- **Objective:** Implement the settings screen over the configuration system.
- **Exact scope:** Implement src/ui/settings.js: graphics, controls, simulation-depth, and audio settings bound to src/core/config.js with persistence.
- **Explicit non-goals:** No benchmark integration yet.
- **Dependencies:** 6.1.2.1, 1.4.3.1, 1.4.4.1
- **Expected files or modules:** src/ui/settings.js
- **Acceptance criteria:**
  - Every setting persists and restores
  - Changes apply without restart where feasible
  - Invalid values are rejected
- **Validation:** Manual smoke check; save/load test
- **Risk and rollback:** Risk: settings corruption. Rollback: revert; config system validates.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.1.8.1 — Save and resume

- **Task ID:** 6.1.8.1
- **Requirement IDs:** UX-0012, SYS-0013 series
- **Objective:** Implement save and resume of sessions and settings.
- **Exact scope:** Implement src/ui/save.js: session save (seed, vehicle, position), resume flow, migration safety.
- **Explicit non-goals:** No cloud persistence; browser-native only.
- **Dependencies:** 6.1.4.1, 1.4.4.1
- **Expected files or modules:** src/ui/save.js, tests/integration/ui/save.test.js
- **Acceptance criteria:**
  - Sessions save and resume to the same world state
  - Corrupt saves degrade gracefully
  - Schema migrations preserve data
- **Validation:** node --test tests/integration/ui/save.test.js; manual smoke check
- **Risk and rollback:** Risk: save loss. Rollback: revert; versioned schema with migrations.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 6.2 — UI presets

#### Task 6.2.1.1 — Preset system and widget mixing

- **Task ID:** 6.2.1.1
- **Requirement IDs:** UX-0013, UX-0018
- **Objective:** Build the configurable HUD preset system with widget mixing.
- **Exact scope:** Implement src/ui/presets.js: preset definitions, widget registry, per-widget visibility overrides so presets are not mutually exclusive.
- **Explicit non-goals:** No individual preset content yet; the system only.
- **Dependencies:** 6.1.5.1
- **Expected files or modules:** src/ui/presets.js, tests/unit/ui/presets.test.js
- **Acceptance criteria:**
  - Presets switch widget visibility
  - Individual widgets can override any preset
  - Preset selection persists
- **Validation:** node --test tests/unit/ui/presets.test.js
- **Risk and rollback:** Risk: preset lock-in. Rollback: revert; overrides guarantee mixing.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.2.2.1 — Driving and Casual presets

- **Task ID:** 6.2.2.1
- **Requirement IDs:** UX-0013, UX-0014
- **Objective:** Implement the Driving and Casual preset contents.
- **Exact scope:** Define Driving (minimal HUD) and Casual (approachable information and assists) widget sets.
- **Explicit non-goals:** No new widget types; configuration of existing widgets.
- **Dependencies:** 6.2.1.1
- **Expected files or modules:** src/ui/presets.js (definitions)
- **Acceptance criteria:**
  - Driving shows only essential information
  - Casual adds approachable aids and information
  - Both are selectable and persisted
- **Validation:** Manual smoke check of both presets
- **Risk and rollback:** Risk: incorrect widget sets. Rollback: revert; definitions are additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.2.3.1 — Light Racing and Competitive Racing presets

- **Task ID:** 6.2.3.1
- **Requirement IDs:** UX-0015, UX-0016
- **Objective:** Implement the racing preset contents.
- **Exact scope:** Define Light Racing (speed, gear, route, timing, basic telemetry) and Competitive Racing (detailed telemetry, timing, tire/vehicle info) widget sets.
- **Explicit non-goals:** No new telemetry sources; widget configuration only.
- **Dependencies:** 6.2.1.1, 4.2.2.1
- **Expected files or modules:** src/ui/presets.js (definitions)
- **Acceptance criteria:**
  - Light Racing shows route/timing/gear information
  - Competitive Racing shows detailed telemetry
  - Both are configurable
- **Validation:** Manual smoke check of both presets
- **Risk and rollback:** Risk: missing data sources. Rollback: revert; definitions are additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.2.4.1 — Performance Monitoring and Debugging presets

- **Task ID:** 6.2.4.1
- **Requirement IDs:** UX-0017, UX-0018
- **Objective:** Implement the diagnostic preset contents.
- **Exact scope:** Define Performance Monitoring (FPS, frame time, diagnostics) and Debugging (coordinates, seed/chunks, physics state, AI state, logs, developer controls) widget sets.
- **Explicit non-goals:** No new profiling sources beyond what exists; widget configuration only.
- **Dependencies:** 6.2.1.1, 7.1.2.1
- **Expected files or modules:** src/ui/presets.js (definitions)
- **Acceptance criteria:**
  - Performance preset shows measurable frame diagnostics
  - Debugging preset shows world and physics state
  - Both are configurable
- **Validation:** Manual smoke check of both presets
- **Risk and rollback:** Risk: diagnostics showing fabricated values. Rollback: revert; values come from real measurements.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 6.3 — Simulation depth

#### Task 6.3.1.1 — Simulation profile system

- **Task ID:** 6.3.1.1
- **Requirement IDs:** UX-0011
- **Objective:** Implement arcade/assisted/simulation/hardcore profiles over one vehicle model.
- **Exact scope:** Implement src/vehicle/profiles.js: profile definitions that configure assists and detail over the shared simulation model.
- **Explicit non-goals:** No separate physics models per profile.
- **Dependencies:** 4.2.1.1, 1.4.3.1
- **Expected files or modules:** src/vehicle/profiles.js, tests/unit/vehicle/profiles.test.js
- **Acceptance criteria:**
  - Each profile applies its assist and detail settings
  - The underlying model remains the same across profiles
  - Profile selection persists
- **Validation:** node --test tests/unit/vehicle/profiles.test.js
- **Risk and rollback:** Risk: profile-specific behavior drift. Rollback: revert; profiles configure one model.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.3.2.1 — Assists configuration

- **Task ID:** 6.3.2.1
- **Requirement IDs:** UX-0011, PHY-0390 series
- **Objective:** Expose individual assists and realism settings.
- **Exact scope:** Implement src/vehicle/assists.js: ABS, traction control, stability control, steering assistance, damage severity, tire temperature/wear, mechanical failures, weather influence, fuel/energy management toggles wired to simulation.
- **Explicit non-goals:** No new physics models; toggles configure existing systems.
- **Dependencies:** 6.3.1.1
- **Expected files or modules:** src/vehicle/assists.js, tests/unit/vehicle/assists.test.js
- **Acceptance criteria:**
  - Each assist toggle changes its system's behavior
  - Settings persist and restore
  - Disabled assists do not affect the model when off
- **Validation:** node --test tests/unit/vehicle/assists.test.js
- **Risk and rollback:** Risk: assists silently altering the model. Rollback: revert; toggles are additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 6.4 — Audio

#### Task 6.4.1.1 — Audio core and mixing

- **Task ID:** 6.4.1.1
- **Requirement IDs:** AUD-0001, AUD-0011, AUD-0012
- **Objective:** Build the Web Audio synthesis core with mixing controls.
- **Exact scope:** Implement src/audio/core.js: audio context management, master/music/sfx mix, mute and volume controls, graceful degradation.
- **Explicit non-goals:** No sound content yet; the core only.
- **Dependencies:** 1.4.3.1
- **Expected files or modules:** src/audio/core.js
- **Acceptance criteria:**
  - Audio starts after a user gesture
  - Mix levels apply and persist
  - Missing Web Audio degrades gracefully
- **Validation:** Manual smoke check; console error-free
- **Risk and rollback:** Risk: autoplay blocking. Rollback: revert; core is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.4.2.1 — Engine sound synthesis

- **Task ID:** 6.4.2.1
- **Requirement IDs:** AUD-0001, AUD-0002, AUD-0003
- **Objective:** Synthesize engine sound by RPM and load.
- **Exact scope:** Implement src/audio/engine.js: oscillator/noise engine tone mapped to RPM and throttle, intake and exhaust layers.
- **Explicit non-goals:** No transmission whine detail beyond basics.
- **Dependencies:** 6.4.1.1, 4.1.6.1
- **Expected files or modules:** src/audio/engine.js
- **Acceptance criteria:**
  - Engine pitch follows RPM
  - Load changes tone characteristics
  - Sound stops cleanly at idle
- **Validation:** Manual smoke check; values cross-checked with telemetry
- **Risk and rollback:** Risk: unpleasant aliasing. Rollback: revert; synthesis parameters are tunable.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 6.4.3.1 — Tire, road, wind, and impact audio

- **Task ID:** 6.4.3.1
- **Requirement IDs:** AUD-0004, AUD-0005, AUD-0006, AUD-0007, AUD-0008
- **Objective:** Synthesize tire/road noise, wind, suspension/impact, and weather audio.
- **Exact scope:** Implement src/audio/environment.js: speed-linked tire/road noise, wind noise, impact and collision sounds, weather audio driven by weather state.
- **Explicit non-goals:** No spatial audio processor yet; panning only.
- **Dependencies:** 6.4.1.1, 2.4.4.1, 4.1.10.1
- **Expected files or modules:** src/audio/environment.js
- **Acceptance criteria:**
  - Noise levels follow speed and surface
  - Wind follows weather state
  - Impacts produce appropriate responses
- **Validation:** Manual smoke check across weather states
- **Risk and rollback:** Risk: noisy mix. Rollback: revert; levels are tunable.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 7 — Phase 7 — Performance

### 7.1 — Benchmark system

#### Task 7.1.1.1 — Capability and quality-setting detection

- **Task ID:** 7.1.1.1
- **Requirement IDs:** PERF-0001, PERF-0002, PERF-0005
- **Objective:** Detect browser, device, and rendering capabilities and quality settings.
- **Exact scope:** Implement src/perf/detect.js: capability detection over the renderer probe and device hints; collects candidate quality settings.
- **Explicit non-goals:** No benchmark runs yet; detection only.
- **Dependencies:** 3.1.1.1, 1.4.3.1
- **Expected files or modules:** src/perf/detect.js
- **Acceptance criteria:**
  - Capabilities are reported accurately
  - Candidate settings enumerate correctly
  - Detection never throws
- **Validation:** Manual and unit checks against COMPATIBILITY_MATRIX.md
- **Risk and rollback:** Risk: over-reporting capabilities. Rollback: revert; detection is additive.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 7.1.2.1 — Benchmark scene and frame-time measurement

- **Task ID:** 7.1.2.1
- **Requirement IDs:** PERF-0003, PERF-0004
- **Objective:** Run representative benchmark scenes and measure actual frame-time behavior.
- **Exact scope:** Implement src/perf/benchmark.js: benchmark scenes (menu, world drive, heavy scene), frame-time measurement with percentiles.
- **Explicit non-goals:** No recommendations yet; measurement only.
- **Dependencies:** 7.1.1.1
- **Expected files or modules:** src/perf/benchmark.js
- **Acceptance criteria:**
  - Frame times are measured, not estimated
  - Percentiles are computed correctly
  - Runs complete without hanging
- **Validation:** Manual benchmark run; verify percentile output
- **Risk and rollback:** Risk: measurement noise. Rollback: revert; percentiles are robust statistics.
- **Status:** ready
- **Task type:** implementation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 7.1.3.1 — Configuration recommendation and profiles

- **Task ID:** 7.1.3.1
- **Requirement IDs:** PERF-0006, PERF-0007, PERF-0008, PERF-0009, PERF-0010
- **Objective:** Recommend and persist a quality configuration with manual overrides.
- **Exact scope:** Implement src/perf/recommend.js: recommendation from measurements, profile save/restore, manual override that wins over recommendations.
- **Explicit non-goals:** No adaptive runtime scaling yet; static recommendation only.
- **Dependencies:** 7.1.2.1, 1.4.3.1, 1.4.4.1
- **Expected files or modules:** src/perf/recommend.js, tests/unit/perf/recommend.test.js
- **Acceptance criteria:**
  - Recommendations come from measured results
  - Profiles persist and restore
  - Manual overrides take precedence
  - Recommendations never promise unmeasurable targets
- **Validation:** node --test tests/unit/perf/recommend.test.js
- **Risk and rollback:** Risk: over-promising. Rollback: revert; honesty gate enforced.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 7.2 — Adaptive quality

#### Task 7.2.1.1 — Adaptive quality controller

- **Task ID:** 7.2.1.1
- **Requirement IDs:** PERF-0016 series
- **Objective:** Adjust quality at runtime from measured frame behavior.
- **Exact scope:** Implement src/perf/adaptive.js: frame-time-driven quality adjustment with stability guards, tiered step changes.
- **Explicit non-goals:** No new effects; scaling existing quality settings.
- **Dependencies:** 7.1.2.1
- **Expected files or modules:** src/perf/adaptive.js, tests/unit/perf/adaptive.test.js
- **Acceptance criteria:**
  - Quality adjusts from measured frame times
  - Adjustments avoid oscillation
  - User manual settings are respected
- **Validation:** node --test tests/unit/perf/adaptive.test.js
- **Risk and rollback:** Risk: visual instability. Rollback: revert; stability guards limit adjustments.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 7.2.2.1 — Quality tier presets

- **Task ID:** 7.2.2.1
- **Requirement IDs:** PERF-0016 series
- **Objective:** Define configurable quality tiers across adaptation axes.
- **Exact scope:** Define tier presets (resolution/render scale, shadows, reflections, lighting, AO, volumetrics, particles, vegetation, LOD, traffic, fidelity, postfx) in config.
- **Explicit non-goals:** No adaptive logic; static tiers only.
- **Dependencies:** 1.4.3.1
- **Expected files or modules:** src/core/config.js (tier definitions), tests/unit/perf/tiers.test.js
- **Acceptance criteria:**
  - Each tier sets every axis consistently
  - Tiers are selectable and persist
  - Invalid tier combinations are rejected
- **Validation:** node --test tests/unit/perf/tiers.test.js
- **Risk and rollback:** Risk: inconsistent tiers. Rollback: revert; definitions are data.
- **Status:** ready
- **Task type:** implementation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

## 8 — Phase 8 — Packaging, validation, release

### 8.1 — Standalone packaging

#### Task 8.1.1.1 — Final build pipeline and artifact

- **Task ID:** 8.1.1.1
- **Requirement IDs:** SYS-0001, SYS-0003, SYS-0004
- **Objective:** Finalize the build pipeline producing the verified standalone artifact.
- **Exact scope:** Complete tools/build.js for all modules; integrate the artifact validator into the build; document the build process.
- **Explicit non-goals:** No gameplay changes; packaging only.
- **Dependencies:** 6.1.4.1, 1.3.1.1, 1.3.3.1
- **Expected files or modules:** tools/build.js, dist/drive-america.html
- **Acceptance criteria:**
  - Build produces one self-contained HTML file
  - Artifact validator passes on the build
  - The file runs the game offline
- **Validation:** node tools/build.js && node tools/validate_artifact.js; manual smoke check
- **Risk and rollback:** Risk: missed external references. Rollback: validator gate blocks release.
- **Status:** ready
- **Task type:** implementation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 8.1.2.1 — GitHub Pages deployment check

- **Task ID:** 8.1.2.1
- **Requirement IDs:** SYS-0004
- **Objective:** Verify the artifact deploys and runs under static GitHub Pages hosting.
- **Exact scope:** Document and validate the deployment path: artifact placement, no server dependencies, offline behavior under the pages host.
- **Explicit non-goals:** No backend or deployment automation in the repository.
- **Dependencies:** 8.1.1.1
- **Expected files or modules:** DEPLOYMENT.md (or section in ARCHITECTURE.md)
- **Acceptance criteria:**
  - Deployment steps are documented
  - Artifact runs from the static host
  - No network dependency at runtime
- **Validation:** Static-host smoke check; artifact validator
- **Risk and rollback:** Risk: host-specific restrictions. Rollback: artifact is static; redeploy.
- **Status:** ready
- **Task type:** documentation
- **Priority:** high
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

### 8.2 — Regression and release

#### Task 8.2.1.1 — Full regression suite gate

- **Task ID:** 8.2.1.1
- **Requirement IDs:** TST-0001 series, SYS-0001, SYS-0002, SYS-0003
- **Objective:** Establish the full regression gate for releases.
- **Exact scope:** Wire unit, integration, and artifact validation into a single gate command; document expected results.
- **Explicit non-goals:** No new features; gate wiring only.
- **Dependencies:** 1.3.2.1, 1.3.3.1
- **Expected files or modules:** package.json scripts, QUALITY_GATES.md
- **Acceptance criteria:**
  - One command runs the full suite
  - Failures fail the gate
  - Results are recorded per release
- **Validation:** Run the gate command; confirm pass/fail behavior
- **Risk and rollback:** Risk: gate bypass. Rollback: gate is enforced before release.
- **Status:** ready
- **Task type:** test
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 8.2.2.1 — Release creation workflow

- **Task ID:** 8.2.2.1
- **Requirement IDs:** SYS-0001
- **Objective:** Create and verify the first GitHub Release with the artifact.
- **Exact scope:** Create the release: version/tag, summary, task IDs, test evidence, known limitations, artifact upload; update RELEASE_NOTES.md.
- **Explicit non-goals:** No code changes; release bookkeeping.
- **Dependencies:** 8.2.1.1
- **Expected files or modules:** GitHub Release, RELEASE_NOTES.md
- **Acceptance criteria:**
  - Release contains the artifact and complete notes
  - Test evidence is accurate
  - Known limitations are stated
- **Validation:** Verify the release page and attached artifact
- **Risk and rollback:** Risk: unverified release. Rollback: release policy gate prevents it.
- **Status:** ready
- **Task type:** documentation
- **Priority:** critical
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID

#### Task 8.2.3.1 — Known-limitations tracking

- **Task ID:** 8.2.3.1
- **Requirement IDs:** SYS-0008, TST-0001 series
- **Objective:** Maintain an honest registry of deferred, platform-limited, and rejected items.
- **Exact scope:** Create and maintain LIMITATIONS.md (or equivalent section) mapping deferred requirements to their status and rationale; reference it from traceability.
- **Explicit non-goals:** No feature work; tracking only.
- **Dependencies:** 8.2.1.1
- **Expected files or modules:** LIMITATIONS.md
- **Acceptance criteria:**
  - Every deferred/platform-limited requirement is listed with rationale
  - Traceability references match
- **Validation:** Cross-check traceability notes against the limitations list
- **Risk and rollback:** Risk: silently dropped requirements. Rollback: regenerate from traceability.
- **Status:** ready
- **Task type:** documentation
- **Priority:** normal
- **GitHub Issue:** (created from tools/issues.json)
- **Branch:** session branch per ADR-0006; commits carry the task ID
