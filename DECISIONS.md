# DRIVE AMERICA — ARCHITECTURE DECISION RECORDS

Format: context · decision · consequences · evidence. Newest last. IDs are stable.

## ADR-001 — Godot evaluated first and disqualified for the shipped browser game (Task 1.2.1.1)

- **Context (MASTER §3.3, SPEC §2):** Evaluate Godot first, but the shipped game must not use WASM.
  Godot's standard HTML5 export compiles the engine to WebAssembly (`.wasm` + JS glue); the exported
  artifact therefore violates the hard no-WASM constraint for the browser deliverable.
- **Decision:** Godot is disqualified as the runtime for the shipped browser game. It remains allowed
  for offline tooling/asset authoring only if it introduces no runtime dependency.
- **Consequences:** Renderer technology must be browser-native JS (WebGL2 baseline; WebGPU prototype
  later). No engine lock-in; all runtime code is ours and bundleable into one HTML file.
- **Evidence basis:** Godot 4 HTML5 export platform documentation/behavior (single-threaded and
  threaded exports both ship a `.wasm` core). Recorded as research conclusion; a file-level audit of
  an actual exported artifact is kept as follow-up research task 1.2.1.1 if Godot tooling becomes
  available offline. This decision does not depend on that audit: any standard Godot web export
  requiring WASM is disqualified by rule, per MASTER §3.3.

## ADR-002 — Custom WebGL2 renderer; no external runtime libraries in the shipped file (Tasks 1.2.1.2, 2.6.x)

- **Context:** Shipped artifact must be one self-contained HTML file with no external scripts,
  fonts, textures, or network calls (MASTER §3.1). WebGL2 is broadly available; WebGPU is not yet
  universal and needs fallbacks anyway.
- **Decision:** Implement a custom WebGL2 renderer (`src/js/renderer.js`) with zero runtime
  dependencies. Bundling uses esbuild at build time only (devDependency); the output is plain JS.
  Three.js was considered: bundling it inline would satisfy the letter of the constraint, but a
  custom renderer keeps the artifact small, avoids a large vendored dependency in a public repo,
  and exercises the exact capability surface we need (instancing, shadows, custom shaders).
  Revisit if feature needs outgrow the custom renderer (record evidence then).
- **Consequences:** We own shader compile/fallback handling; WebGL2 absence = explicit unsupported
  message screen (no silent black page). WebGPU migration remains a measured prototype task.
- **Evidence:** v0.1.0 builds, passes standalone checks (no external refs, no WASM), and runs its
  benchmark with real frame-time measurement (see RELEASE_NOTES.md).

## ADR-003 — Fixed-timestep planar bicycle-model physics with per-wheel loads (Task 4.x)

- **Context:** Need stable, testable, framerate-independent vehicle dynamics in pure JS (Node-testable
  for CI) without WASM physics libraries. A full multi-body model is a later refinement.
- **Decision:** 120 Hz fixed step; planar bicycle model (u, v, yaw-rate) + per-wheel suspension
  deflection sampled against world surface height; Pacejka-inspired saturated tire curve with
  friction-circle combined-slip limiting, load sensitivity, surface/wetness/temperature/wear scaling.
  Assists (ABS/TC/ESC) modulate forces within the same model.
- **Consequences:** Handling is coherent across sim-depth profiles; unit tests can assert mass
  initialization, static axle loads, acceleration, braking, and integration determinism.
  Limitations (no rigid-body chassis flex, simplified thermal model) are tracked in TASKS.md.
- **Evidence:** `tests/physics.test.mjs` — deterministic double-run equality, stationary vehicle
  remains stationary, throttle accelerates, braking decelerates, steering produces yaw.

## ADR-004 — Seeded whole-world generation first; chunk streaming layered later (Task 3.x)

- **Context:** MASTER §11 requires deterministic seeded generation and eventually chunk streaming.
  A finite 2.6 km world generated whole at load is a verifiable first increment; the sampler API is
  the seam where streaming will attach.
- **Decision:** v0.1.0 generates the full seeded world at load. Chunk streaming/predictive loading
  (3.6.x) stay in the backlog as required work, marked honestly in CURRENT_STATE.md.
- **Consequences:** Load time is bounded and tested; `world.js` consumers never see the difference.

## ADR-005 — Vehicle specifications labeled by confidence; nothing invented as "verified" (Task 7.1.x)

- **Context:** MASTER §12 / SPEC §4.1: do not present invented measurements as factual.
- **Decision:** Every vehicle record carries `specSource` and `confidence`
  (`"estimated"` | `"manufacturer"` | `"measured"`). The v0.1.0 roster is `"estimated"`:
  plausible published-class figures, explicitly pending source validation tasks (7.1.x).
  The garage UI shows the confidence label.
- **Consequences:** No false precision claims; upgrading confidence requires a cited source.

## ADR-006 — GitHub Pages serves the built `index.html` from `main`; CI never deploys secrets (Task 11.x)

- **Context:** This repo is a `*.github.io` user site. Pages branch publishing from `main` root
  serves `index.html` directly with no build step on GitHub.
- **Decision:** Commit the built standalone `index.html` (and identical `dist/drive-america.html`)
  to `main` via PR. CI (`.github/workflows/ci.yml`) runs tests + build + standalone check;
  it does not deploy. Releases attach `dist/drive-america.html` as the standalone artifact.
- **Consequences:** What CI builds is byte-equivalent to what Pages serves (same build script);
  a broken build cannot silently deploy because the artifact is reviewed in the PR diff.
