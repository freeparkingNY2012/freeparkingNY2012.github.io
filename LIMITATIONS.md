# DRIVE AMERICA — Known Limitations

Honest registry of deferred, platform-limited, and rejected items, mapped to
requirements with status and rationale. Referenced from
`REQUIREMENT_TRACEABILITY.md` and `RELEASE_NOTES.md`. Maintained per task
8.2.3.1.

## 1. 3D renderer — IMPLEMENTED (basic pipeline), advanced features deferred

- **Requirements:** VIS series (3D rendering).
- **Status:** Implemented at the playable level. `src/render/scene.js` wires
  the render modules into a working WebGL2 chase-camera scene: sky dome with
  sun/atmosphere, streamed terrain chunks with distance LOD, instanced road
  quads snapped to terrain height, a parametric vehicle (body, cabin,
  spinning wheels), distance fog, and Lambert sun lighting. The deployed
  game boots 3D first and falls back to the Canvas 2D top-down view if
  WebGL2 is unavailable or the 3D path fails at any point.
- **Deferred sub-features:** shadow maps (the lighting module's cascade
  system is not wired — lighting is direct + ambient), post-processing
  (grade/tonemap pipeline modules exist but the scene uses a simple
  in-shader tonemap), clouds and weather FX layers, and material blending
  (`terrain_tex`). These are visual-fidelity enhancements tracked for a
  future phase.
- **Rationale:** The core 3D loop is verified (801-test suite incl. 6 scene
  tests; mock-WebGL2 end-to-end runs). Advanced effects are layered on
  without risking the working build.

## 2. SYS-0008 hardware tiers — PARTIALLY IMPLEMENTED (runtime wiring deferred)

- **Requirement:** SYS-0008 — support multiple hardware tiers with capability
  detection and fallbacks.
- **Status:** Partially implemented. The capability-detection and tier
  system is implemented and tested: `DA.perf_detect`, `DA.perf_benchmark`,
  `DA.perf_recommend` (tasks 7.1.1.1, 7.1.2.1, 7.1.3.1), the adaptive
  quality controller `DA.perf_adaptive` (7.2.1.1), and tier presets with
  cross-axis validation in `DA.config` (7.2.2.1). The deployed game does not
  switch tiers at runtime; it does degrade gracefully (3D → 2D fallback)
  when hardware capability is missing.
- **Rationale:** The 2D fallback and the lightweight 3D scene keep the
  default experience stable on any hardware. Runtime tier switching will be
  wired when the advanced visual features (shadows, post-FX) land, since
  those are what tiers would scale.

## 3. Audio system runtime integration — DEFERRED

- **Requirements:** AUD series.
- **Status:** Deferred (integration). The audio modules exist and are
  tested (`src/audio/core.js`, `engine.js`, `environment.js`), but the
  deployed game does not play audio.
- **Rationale:** Audio requires user-gesture-gated audio contexts and asset
  provenance care (SYS-0010); wiring it into the game loop is tracked for a
  future phase.

## 4. Traffic / police AI — NOT WIRED INTO THE DEPLOYED GAME

- **Requirements:** traffic phase tasks (traffic, lanes, intersections, LOD,
  police, pursuit modules exist under `src/traffic/`).
- **Status:** Deferred (runtime integration). The modules are implemented
  and tested, but the deployed game currently drives an empty world.
- **Rationale:** Traffic AI needs collision/avoidance integration with the
  vehicle sim and rendering of other vehicles; tracked as the next gameplay
  phase after the renderer stabilizes.

## 5. Release binary asset upload — PLATFORM-LIMITED

- **Requirement:** SYS-0001 (artifact delivery) / task 8.2.2.1.
- **Status:** Platform-limited in the build environment. Releases ship
  complete notes, but attaching `dist/drive-america.html` as a downloadable
  release asset failed: this environment's network policy blocks
  `uploads.github.com`, and a failed asset upload rolls back release
  creation.
- **Rationale:** The artifact is delivered in-repo (`dist/drive-america.html`,
  committed) and deployed live, which is the substantive delivery path. The
  binary asset can be attached from any environment with access to
  `uploads.github.com` if a download button is required.

## Cross-check

Every item above is reflected in `REQUIREMENT_TRACEABILITY.md` notes for the
corresponding requirement IDs. No requirement is silently dropped: deferred
items remain tracked here and are carried into future phase planning.
