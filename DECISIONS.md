# DRIVE AMERICA — DECISION RECORD LOG

Each entry records a decision, its context, alternatives considered, evidence,
and consequences. Decisions are immutable once accepted; superseded decisions
are marked and their replacements recorded.

---

## ADR-0001 — Godot evaluated first, then disqualified for the shipped game

- **Status:** Accepted (2026-12-28)
- **Context:** MASTER_PROMPT §3.3 and SYS-0006 require evaluating Godot as the
  engine candidate first, while SYS-0002 prohibits WASM in the shipped game.
- **Investigation:** Godot's official documentation for web export
  ("Exporting for the Web") states that the HTML5/Web export requires
  WebAssembly and WebGL 2.0 support, and that the exported project consists of
  `index.html`, a loader `.js`, the game data `.pck`, and **`index.wasm` — a
  binary WebAssembly module implementing the engine itself**. Godot 4 web
  exports also run the Compatibility renderer over WebGL 2.0 (Forward+/Mobile
  are unavailable on web).
- **Decision:** Godot is **disqualified for the shipped browser game** because
  every browser export ships the engine as a WebAssembly binary, violating
  SYS-0002. This matches the hard-constraint conflict-resolution rule in
  MASTER_PROMPT §3.3.
- **Alternatives recorded:** Godot may still be used for offline tooling or
  asset authoring later, provided it introduces no runtime dependency into the
  shipped artifact.
- **Consequence:** Proceed with non-WASM browser-native technologies
  (ADR-0002). No Godot-based runtime path will be pursued.

## ADR-0002 — Custom WebGL2 renderer in vanilla JavaScript

- **Status:** Accepted (2026-12-28)
- **Context:** With Godot disqualified (ADR-0001), MASTER_PROMPT §3.3 requires
  evaluating WebGPU, WebGL2, Three.js, and custom browser-native approaches
  through prototypes and measurement.
- **Evaluation:**
  - **WebGPU:** Not universally available (Chrome/Edge expose it behind
    flags in many versions; Safari and Firefox support remain partial or
    absent depending on platform). Treating it as the primary renderer would
    break SYS-0008 (multiple hardware tiers with fallbacks).
  - **WebGL2:** Supported by all evergreen desktop and mobile browsers;
    exposes the GPU feature set needed for the visual target (instancing,
    UBOs, 32-bit index buffers, shadow mapping, float render targets where
    supported).
  - **Three.js:** A viable library, but a custom renderer keeps the single
    artifact fully self-contained, avoids an external dependency's runtime
    surface inside the shipped file, and gives direct control over the
    procedural world's data flow. A custom renderer also satisfies SYS-0003
    with zero ambiguity.
- **Decision:** Build a **custom WebGL2 renderer** in vanilla JavaScript.
  WebGPU is reserved as a future optional backend behind the same renderer
  interface, activated only when capability detection confirms support
  (COMPATIBILITY_MATRIX.md). No external rendering library is bundled.
- **Risks:** Custom renderer work is substantial; mitigated by the
  granular task decomposition (TASKS.md) and by building the renderer in
  small verified increments (capability probe → sky → terrain → roads →
  vehicles → lighting → postfx).
- **Validation plan:** Renderer capability detection at runtime with documented
  fallbacks; artifact validator confirms no WASM/remote dependencies;
  benchmark tasks measure actual frame behavior (PERF requirements).

## ADR-0003 — Plain-script modular source tree, dependency-free build

- **Status:** Accepted (2026-12-28)
- **Context:** The production artifact must be one self-contained HTML file
  (SYS-0001) with no external runtime scripts (SYS-0003). Development may use
  a modular source tree and build scripts (MASTER_PROMPT §3.1).
- **Decision:** Author sources as plain JavaScript files under `src/` using a
  global `DA` namespace (no ES module `import` graph), so the build is a
  deterministic concatenation in dependency order with zero npm dependencies.
  This keeps the build reproducible, offline, and trivially auditable, and
  lets the same pure-logic files run in Node for tests.
- **Alternatives considered:** Bundlers (esbuild/rollup/webpack) — rejected
  for now because they add toolchain dependencies without benefit for a
  dependency-free source tree; the module boundary discipline is enforced by
  convention and by the file layout in ARCHITECTURE.md.
- **Consequence:** `tools/build.js` inlines all sources + CSS into
  `dist/drive-america.html`; `tools/validate_artifact.js` enforces
  self-containment.

## ADR-0004 — Deterministic seeded world as the single source of world truth

- **Status:** Accepted (2026-12-28)
- **Context:** SYS-0005 and MASTER_PROMPT §11 require a deterministic,
  seeded, chunk-streamed world; rendering, collision, navigation, and traffic
  must be consistent with one another.
- **Decision:** All world generation (terrain, road graph, environment,
  traffic spawn seeds) derives from one master seed through per-feature
  sub-streams of a seeded PRNG. Road geometry, collision data, and navigation
  topology are generated in a single pass per chunk from the same data, so
  they cannot diverge.
- **Consequence:** Determinism is unit-testable (same seed → identical chunk
  data); saved world seeds fully determine the world identity.

## ADR-0005 — Procedural audio via Web Audio synthesis

- **Status:** Accepted (2026-12-28)
- **Context:** AUD requirements call for engine, tire, wind, impact, and
  environment audio; SYS-0003 prohibits external audio assets at runtime.
- **Decision:** Synthesize all audio at runtime with the Web Audio API
  (oscillators, noise buffers, filters, convolution where useful). This keeps
  the artifact asset-free and license-clean while supporting RPM/load-linked
  engine tones.
- **Consequence:** Audio quality depends on synthesis sophistication; this is
  a deliberate, documented trade-off against shipping binary audio assets.

## ADR-0006 — Session branch model for this agent environment

- **Status:** Accepted (2026-12-28)
- **Context:** AGENT_PROTOCOL §5 recommends task-scoped branches
  (`task/4.12.3.16-...`). This session operates on a single Arena-managed
  branch (`arena/eb5cc00c-freeparkingny2012-github.io`) and is not permitted
  to create or switch branches.
- **Decision:** All work for this session is committed to the current branch.
  Per-task isolation is preserved through small, focused commits that include
  the task ID in the commit message, and GitHub Issues carry the task claim
  record (branch reference field records the session branch).
- **Consequence:** Task-branch isolation per AGENT_PROTOCOL is substituted
  with commit-level isolation on the session branch; no shared history is
  rewritten, force-pushes are not used, and the branch is never renamed.
