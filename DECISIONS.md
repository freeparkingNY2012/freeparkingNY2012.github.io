# DRIVE AMERICA — Architecture Decision Records

**Status:** Living decision log
**Authority:** MASTER_PROMPT.md §3, §10; SPEC.md §2, §18

> Every significant technology and architecture choice is recorded here with evidence, alternatives considered, and consequences. Do not delete superseded decisions; mark them superseded and link to the replacement.

---

## ADR-001: Godot is disqualified for the shipped browser game (WASM)

**Date:** 2026-12-28
**Status:** Accepted
**Context:** MASTER_PROMPT.md §3.3 requires evaluating Godot first, but prohibits WASM in the shipped game.

**Evidence:**
- Godot 4 official documentation states: "HTML5 export allows publishing games made in Godot Engine to the browser. This requires support for WebAssembly and WebGL 2.0 in the user's browser." [1](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
- The exported package consists of `index.html`, `index.js`, `index.wasm` (WebAssembly engine binary, ~30–40 MB), `index.pck`, and `index.audio.worklet.js`. The `.wasm` file is the engine itself. [1](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) [2](https://pita.sh/blog/how-to-host-a-godot-4-web-export)
- Godot 4 web exports are restricted to the Compatibility renderer (WebGL 2.0). Forward+/Mobile require Vulkan/WebGPU and are not supported on web. Godot does not currently support WebGPU. [1](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
- C# projects cannot be exported to web in Godot 4. [1](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)

**Decision:** Godot is disqualified for the shipped browser game because every Godot 4 browser export requires a `.wasm` engine binary, violating the hard no-WASM constraint (SPEC.md §2, MASTER_PROMPT.md §3.2).

**Consequences:**
- Godot may be used only for offline tools or asset authoring that do not introduce a runtime dependency. No Godot runtime code, `.wasm`, or `.pck` may ship in the production HTML.
- The automated standalone check (`tools/checkStandalone.js`) fails the build if any `.wasm` reference or WASM binary is present.
- If a future Godot release ships a non-WASM browser export, re-evaluate via a new ADR. Do not assume it.

**Alternatives considered:** Godot 3 (also WASM for web), Godot with single-threaded export (still WASM; threading only affects SharedArrayBuffer/COOP-COEP headers, not the WASM requirement).

---

## ADR-002: Primary renderer is WebGL2 via Three.js (bundled, no WASM)

**Date:** 2026-12-28
**Status:** Accepted
**Context:** MASTER_PROMPT.md §3.3, §10 require evaluating non-WASM options (WebGPU, WebGL2, Three.js, custom) through prototypes and measurements.

**Prototypes:** `prototypes/capability.html` (capability detection + WebGL2/WebGPU availability + frame-time micro-benchmark) and `prototypes/three-probe.html` (Three.js scene render + instancing draw-call probe). Both run without WASM and without external runtime dependencies when bundled.

**Decision:** Ship WebGL2 as the primary renderer, implemented with Three.js (pure JavaScript, no WASM) bundled into the single production HTML file. WebGPU is detected and reported in the compatibility matrix but is not required; a WebGPU path may be added later behind capability detection with a WebGL2 fallback.

**Rationale:**
- Three.js is pure JavaScript; it does not use WASM, native modules, or external runtime services. It bundles cleanly with esbuild into one HTML file and runs on static GitHub Pages.
- WebGL2 is the broadest baseline for browser 3D: supported in all modern desktop and mobile browsers. WebGPU is newer and unevenly available (notably limited on Safari/iOS at time of writing), so requiring it would exclude players.
- Three.js provides instancing, PBR materials, shadows, and LOD utilities needed for procedural world + traffic density, without reinventing a full engine.
- Custom raw-WebGL2 was considered and deferred: it would duplicate engine work (shader management, instancing, state sorting) and delay vehicle/world systems. The renderer abstraction (`src/render/renderer.js`) keeps a custom path possible.

**Consequences:**
- Development uses `three` from npm; production bundles it. The standalone check verifies no CDN `<script>`, no external stylesheet/font/texture, no `fetch()` to remote runtime assets, and no WASM.
- Renderer features must degrade gracefully: if WebGL2 is unavailable, show an honest error screen (no fake fallback). WebGPU-only techniques (compute shaders, meshlets, GPU-driven culling) are recorded as platform-dependent in SPEC.md §5/§7 and must not be assumed.
- Three.js version is pinned in `package.json`. Upgrades require re-running benchmarks and updating COMPATIBILITY_MATRIX.md.

**Alternatives considered:**
- Raw WebGL2 custom engine — deferred (see above).
- WebGPU-only — rejected as primary (availability); retained as future optional path.
- Babylon.js — viable non-WASM alternative; not selected because Three.js has a smaller bundle and simpler procedural-world integration for this project. Revisit if benchmarks show a material gap.

---

## ADR-003: Language and module system — JavaScript ES modules, bundled with esbuild

**Date:** 2026-12-28
**Status:** Accepted

**Decision:** Source is JavaScript ES modules under `src/`. Production is a single self-contained HTML file produced by `tools/build.js` (esbuild bundle + inline CSS/JS + inline procedural data). No TypeScript build step in the first increment; types are documented via JSDoc. No WebAssembly, no native addons.

**Rationale:** ES modules + esbuild give a small, auditable bundle with no runtime loader. Node 22 `node:test` runs unit tests without extra dependencies.

**Consequences:** All runtime code must be browser-native JavaScript. Do not use Node-only APIs in `src/` (tests and tools may use Node). Do not claim SIMD/AVX/NEON access from JavaScript; use typed arrays and browser-supported equivalents.

---

## ADR-004: Procedural world is primary; real-world geography is optional and secondary

**Date:** 2026-12-28
**Status:** Accepted

**Decision:** The primary world is deterministic, seeded, chunk-streamed procedural generation (SPEC.md §3.2). Exact real-world road replication, if ever investigated, is a separate optional mode and must not displace procedural generation.

**Consequences:** World identity is `(seed, configVersion, generatorVersion)`. Rendering, collision, navigation, and road-surface physics must derive from one road-graph source of truth (see ARCHITECTURE.md).

---

## ADR-005: Fixed-timestep simulation decoupled from rendering

**Date:** 2026-12-28
**Status:** Accepted

**Decision:** Vehicle/world simulation advances on a fixed timestep (default 120 Hz, configurable 60/120/240 Hz) with an accumulator; rendering interpolates or renders latest state. Frame-rate independence is a quality gate.

**Rationale:** SPEC.md §6.15 requires consistent physics across frame rates. Fixed-step + accumulator is the standard honest solution.

---

## ADR-006: Branch and release practice in this sandbox session

**Date:** 2026-12-28
**Status:** Accepted (session-specific)

**Context:** MASTER_PROMPT.md §8 and AGENT_PROTOCOL.md §5 prescribe `task/<id>-<name>` branches. This Arena session is pinned to branch `arena/16c0efa1-freeparkingny2012-github-io` and must not create, switch to, or push to any other branch.

**Decision:** All work in this session is committed and pushed to `arena/16c0efa1-freeparkingny2012-github-io`. A pull request from this branch to `main` is opened for review; merging to `main` (which triggers GitHub Pages deployment for `freeparkingNY2012.github.io`) is a separate explicit step. Future sessions on unrestricted branches should follow the `task/<id>-<name>` convention.

**Consequences:** Task Issues and PRs record the arena branch name. Do not force-push, rewrite history, or delete unknown branches.

---

## ADR-007: Vehicle specifications — verified vs. estimated honesty rule

**Date:** 2026-12-28
**Status:** Accepted

**Decision:** Every vehicle parameter is tagged `verified` (manufacturer/credible source), `estimated` (reasoned estimate), or `procedural` (generated placeholder). Placeholder vehicles in early increments are explicitly `procedural` and must not be presented as real-world measurements. Real-world makes/models are added only with sourced data and confidence levels (SPEC.md §4.1).

---

## ADR-008: Performance optimizations require measurement

**Date:** 2026-12-28
**Status:** Accepted

**Decision:** No optimization from the SPEC.md §7 catalog is adopted without a baseline, an isolated change, and a before/after measurement on representative scenes. Retain only if it produces a meaningful verified benefit or is required for correctness. Evidence is recorded in DECISIONS.md and benchmark output. See MASTER_PROMPT.md §17.

---

## ADR-009: True force feedback is a separate capability from rumble

**Date:** 2026-12-28
**Status:** Accepted

**Decision:** Implement the strongest honest input path available: Gamepad API rumble where supported, WebHID investigation for wheels/pedals where feasible, and explicit documentation that rumble ≠ steering torque. Do not claim universal force-feedback support. See COMPATIBILITY_MATRIX.md and SPEC.md §8.
