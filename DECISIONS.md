# DRIVE AMERICA — DECISIONS.md

Architecture Decision Record (ADR) log. Each entry preserves the decision, its
context, the alternatives considered, the evidence, and the status. This file is
the durable record of why the project is built the way it is (Master Prompt §1,
§3; SPEC §18).

---

## DEC-001 — Rendering technology: custom WebGL2 mini-engine (Godot evaluated and rejected for the shipped build; no CDN/Three.js)

- **Status:** Accepted
- **Context:** Hard constraints §3.1 (single self-contained HTML, no external runtime
  scripts/assets), §3.2 (no WASM), §3.3 (evaluate Godot first, reject any browser
  export that needs WASM). The spec demands first-party control over procedural
  materials, custom shaders, and instancing (SPEC §5, §7).
- **Alternatives considered:**
  1. Godot 4 HTML5/Web export — **disqualified**: the standard browser export path
     relies on WebAssembly. Per §3.3 this is disqualified for the shipped browser game.
     (Godot may still be used for offline tooling/asset authoring later, but not as the
     runtime.)
  2. Three.js bundled into the HTML — allowed by constraints (bundling is fine) but
     adds a large opaque dependency and obscures the custom systems the spec requires.
  3. Custom WebGL2 engine — selected.
- **Decision:** Build a small, first-party WebGL2 renderer. All materials, shaders,
  instancing, and LOD are implemented in-repo and inspectable/testable.
- **Evidence:** Godot 4.x web exports ship as WASM (`wasm_exec.js` + `.wasm`). WebGL2
  is supported across all current evergreen browsers (Chrome, Edge, Firefox, Safari 15+).
- **Revisit if:** scope requires features that justify a bundled library, or WebGPU
  matures enough to become the primary path (tracked in COMPATIBILITY_MATRIX.md).

## DEC-002 — World model: one `sampleSurface(x,z)` as the single source of truth for rendering, collision, and navigation

- **Status:** Accepted
- **Context:** SPEC §3.2 requires that road rendering, road collision, road-surface
  physics, navigation, and traffic topology stay consistent with one another. The
  spec forbids "disconnected visual roads that lack usable driving geometry."
- **Decision:** The world exposes a single function `sampleSurface(x, z)` returning
  `{ height, normal, onRoad, surfaceType, speedLimit }`. Road mesh generation,
  vehicle ground height, suspension, and AI pathing all read this function.
- **Benefit:** Guarantees render/collision/nav consistency by construction.

## DEC-003 — Simulation: fixed timestep with accumulator, decoupled from rendering

- **Status:** Accepted
- **Context:** SPEC §6.15 ("consistent physics across frame rates"), Master Prompt §12,
  validation requires deterministic fixed-step behavior.
- **Decision:** Fixed simulation `dt = 1/120 s`, accumulator pattern, interpolated
  render state. Substeps never exceed a clamped number to avoid spiral-of-death.

## DEC-004 — Build: source concatenation + inlining, no runtime bundler dependency

- **Status:** Accepted
- **Context:** §3.1 forbids external runtime scripts; dev may use a modular tree and
  tooling. We need node-runnable unit tests for pure logic.
- **Decision:** Source lives in `src/*.js` using a UMD-style pattern (attaches to a
  global `DA` namespace in the browser, `module.exports` under Node). `tools/build.mjs`
  concatenates files in dependency order, inlines CSS, and writes `dist/index.html`.
  No external scripts at runtime → satisfies §3.1.
- **Benefit:** Same source runs under Node for tests and in the browser for the game.

## DEC-005 — Determinism: mulberry32 seeded PRNG

- **Status:** Accepted
- **Context:** SPEC §3.2 deterministic world seeds; §16 requires procedural determinism tests.
- **Decision:** All world generation draws from a `mulberry32` PRNG seeded from a
  user-facing world seed string (hashed). Tested for byte-identical output.

## DEC-006 — Initial vertical slice scope (Increment 1)

- **Status:** Accepted
- **Context:** Master Prompt §20 mandates starting implementation immediately after
  bootstrap; the first dependency-ready atomic task is a playable boot-to-drive slice.
- **Decision (non-goals for the slice):** No traffic/AI, no weather, no damage, no
  audio, no multiplayer in Increment 1. These are later tasks in the hierarchy.
- **In scope:** Deterministic seeded world (procedural road network + terrain), a
  drivable vehicle with real (if simplified) longitudinal/lateral/suspension physics,
  a chase camera, sky, basic lit shading, a game-first UI flow (boot → main menu →
  garage/vehicle select → drive), a HUD, and the standalone HTML artifact.

## DEC-007 — Status honesty labels

- **Status:** Accepted
- **Context:** SPEC §19 forbids marking a requirement implemented when only a placeholder
  or non-functional toggle exists.
- **Decision:** Every requirement/task carries an honest status from: Proposed,
  Researched, Prototyped, Implemented, Validated, Deferred, Platform-limited, Rejected.
  UI toggles without backing behavior are tracked as not-yet-Implemented.
