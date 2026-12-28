# DRIVE AMERICA — ARCHITECTURE DECISION RECORD (DECISIONS.md)

## ADR-0001: Standalone Single-File HTML Deliverable (No Backend, No External Assets)
- **Status:** Accepted
- **Context:** `SPEC.md` Section 2 requires one self-contained HTML file with no backend, no remote runtime dependencies, no external asset directories, and static GitHub Pages compatibility.
- **Decision:** Develop in a modular ES module source tree under `src/` and bundle all JS, CSS, and procedural asset generators into one standalone file (`dist/drive-america.html`) and publish a matching `index.html` at the repository root for GitHub Pages.
- **Consequences:** Automated verification (`scripts/verify-standalone.mjs`) runs on every build to reject external URLs, `<script src>`, `<link href>`, WASM references, or network calls.

## ADR-0002: Disqualification of Godot Web Export (WASM Constraint)
- **Status:** Accepted
- **Context:** `MASTER_PROMPT.md` Section 3.3 requires evaluating Godot first while strictly prohibiting WebAssembly (WASM) in the shipped browser game (`SPEC.md` Section 2.2).
- **Decision:** Disqualify Godot for the shipped browser runtime. Godot's standard HTML5/Web export compiles the engine runtime to `.wasm` and requires loading a WASM binary at runtime, which violates the hard no-WASM constraint.
- **Consequences:** Godot may only be considered for offline authoring if it introduces no runtime dependency. The shipped browser game must use pure JavaScript/WebGL2/WebGPU/Canvas2D.

## ADR-0003: Pure Zero-Dependency WebGL2 Renderer with Canvas2D Fallback
- **Status:** Accepted
- **Context:** With Godot disqualified and zero external runtime dependencies / zero WASM allowed, the viable browser-native rendering paths are WebGPU, WebGL2, and Canvas2D. WebGPU is not universally supported across all browsers/devices and hardware tiers; WebGL2 has broad support and deterministic shader pipelines; Canvas2D provides a universal fallback.
- **Decision:** Build a custom, zero-dependency WebGL2 forward renderer (`src/render/renderer.js`) with a Canvas2D fallback renderer for environments lacking WebGL2. Keep renderer interfaces decoupled so WebGPU can be evaluated as a future backend without rewriting simulation or world code.
- **Consequences:** Zero npm runtime dependencies, fast deterministic bundling via Node.js (`scripts/build.mjs`), tiny self-contained HTML artifact, full control over draw calls, instancing, procedural textures, shaders, and capability fallbacks.

## ADR-0004: Fixed-Timestep Simulation Decoupled from Rendering
- **Status:** Accepted
- **Context:** Vehicle dynamics require frame-rate-independent numerical stability (`SPEC.md` Section 6.15, 7.10).
- **Decision:** Run simulation updates on a fixed `1/120` s timestep accumulator (`src/core/loop.js`) with clamped frame delta to prevent spiral-of-death on tab switches or slow hardware. Rendering interpolates/reads the latest immutable-style snapshot state.
- **Consequences:** Consistent physics behavior across 30/60/120/144 Hz displays and repeatable headless unit testing in Node.js.

## ADR-0005: Deterministic Seeded Chunk-Based Procedural World
- **Status:** Accepted
- **Context:** `SPEC.md` Section 3.2 mandates a deterministic, seeded, streamable procedural American public-road world.
- **Decision:** Use a Mulberry32 deterministic PRNG (`src/core/prng.js`) keyed by world seed and chunk coordinates `(cx, cz)`. Road topology, elevation, surface friction, buildings, trees, and markings are generated deterministically from chunk coords so rendering, collision, and physics share the exact same height/surface query functions.
- **Consequences:** Identical seed produces identical world geometry and surface behavior across sessions and devices.

## ADR-0006: Coherent Vehicle Dynamics Model Across All Simulation Depth Profiles
- **Status:** Accepted
- **Context:** `SPEC.md` Section 10 requires Arcade, Assisted, Simulation, and Hardcore profiles while keeping the underlying physics model coherent.
- **Decision:** Use a single unified vehicle dynamics solver (`src/sim/vehicle.js`) computing mass/weight distribution, longitudinal/lateral load transfer, suspension compression/rebound, Ackermann steering, combined-slip Pacejka-like tire grip, engine torque curves, multi-gear transmission, differential/drivetrain, braking/ABS, and aerodynamic drag/downforce. Profiles configure assists (ABS, TC, ESC, steering assist, auto-shift) and wear/damage multipliers rather than swapping physics engines.
- **Consequences:** Predictable progression from casual to hardcore driving and single source of truth for telemetry and tests.

## ADR-0007: Procedural Web Audio Synthesizer
- **Status:** Accepted
- **Context:** Zero external audio assets may be bundled from network or uncleared sources (`SPEC.md` Section 12, 15).
- **Decision:** Synthesize engine harmonic tone (RPM + throttle load), tire slip scrub noise, wind noise, and collision thuds using the browser-native Web Audio API (`src/audio/audio.js`), unlocked on first user gesture and safely no-oped in headless environments.
