# DRIVE AMERICA — ARCHITECTURE DECISION RECORDS

## ADR-0001: Disqualify Godot HTML5 Export for Shipped Game

- **Status:** Accepted
- **Context:** `MASTER_PROMPT.md` Section 3.3 requires evaluating Godot first while strictly prohibiting WebAssembly (WASM) in the shipped browser game (`SPEC.md` Section 2.2).
- **Finding:** Godot's standard HTML5/Web export compiles the engine runtime to `*.wasm` and requires fetching and instantiating WebAssembly at runtime. Even single-threaded web exports rely on WASM.
- **Decision:** Disqualify Godot for the shipped standalone HTML browser artifact. Godot may remain a candidate for offline asset authoring only if it introduces zero runtime WASM dependency.
- **Consequences:** Select a non-WASM browser-native stack (pure JavaScript + WebGL2/WebGPU).

## ADR-0002: Zero-Dependency Pure WebGL2 Renderer + Custom JS Physics

- **Status:** Accepted
- **Context:** The production artifact must be one self-contained HTML file with zero external scripts, stylesheets, fonts, textures, audio, or WASM, hosted statically on GitHub Pages.
- **Decision:** Build Drive America using modular ES JavaScript in `src/` bundled by a Node.js script into a single self-contained HTML file using:
  - Pure WebGL2 (GLSL ES 3.00) for hardware-accelerated 3D rendering.
  - Procedural Canvas/WebGL textures and geometry (zero external asset files).
  - Pure JavaScript fixed-timestep (`120 Hz`) vehicle dynamics engine.
  - Procedural Web Audio API sound synthesis.
- **Consequences:** Instant offline startup, tiny standalone artifact, full control over rendering/physics/LOD/optimizations, and 100% compliance with non-WASM standalone HTML constraints.

## ADR-0003: Single Source of Truth for Road Geometry & Collision

- **Status:** Accepted
- **Context:** `MASTER_PROMPT.md` Section 11 requires road rendering, road collision, road-surface physics, and navigation to remain consistent.
- **Decision:** Both `WorldGenerator` terrain/road queries used by `VehicleDynamics` and the mesh generation in `WebGLRenderer` evaluate the exact same deterministic road spline, width, elevation, and surface functions for a given world seed.
