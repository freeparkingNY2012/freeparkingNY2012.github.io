# DRIVE AMERICA — TEST PLAN

## Automated Verification Layers

1. **Unit & Physics Invariants (`tests/run-tests.mjs`)**
   - Deterministic PRNG repeatability and seed divergence.
   - Math helper correctness (clamp, lerp, angle wrapping, unit conversions).
   - Fixed-timestep accumulator stability across varying frame deltas.
   - Vehicle static weight distribution & axle load conservation.
   - Longitudinal braking/acceleration load transfer direction and magnitude.
   - Tire slip ratio/angle and combined-slip grip saturation behavior.
   - Engine torque curve interpolation, RPM clamping, rev limiter, and gear ratios.
   - Aerodynamic drag scaling with speed squared.
   - Procedural world determinism for identical seeds and chunk coordinates.
   - Road surface height continuity and friction differentiation (asphalt vs shoulder vs grass).
   - Save/load versioning and migration safety.

2. **Standalone Artifact Verification (`scripts/verify-standalone.mjs`)**
   - Confirms `dist/drive-america.html` exists and is non-empty.
   - Rejects any occurrence of `.wasm`, `WebAssembly`, external `<script src="http...">`, external `<link href="http...">`, `@import url(http...)`, or `fetch("http...")`.
   - Confirms `index.html` matches `dist/drive-america.html` for GitHub Pages deployment.

3. **Build Check (`scripts/build.mjs`)**
   - Bundles all modules into a single self-contained HTML file with zero syntax errors.
   - Checks JavaScript syntax via `node --check`.
