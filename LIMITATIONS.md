# DRIVE AMERICA — Known Limitations

Honest registry of deferred, platform-limited, and rejected items, mapped to
requirements with status and rationale. Referenced from
`REQUIREMENT_TRACEABILITY.md` and `RELEASE_NOTES.md`. Maintained per task
8.2.3.1.

## 1. 3D WebGL renderer pipeline — DEFERRED

- **Requirements:** VIS series (3D rendering: sky, terrain mesh, road
  instances, vehicle model, lighting, post-processing).
- **Status:** Deferred. The render modules exist under `src/render/`
  (sky, clouds, terrain mesh/texture, roads, road details, vehicle,
  cockpit, HUD, lighting, dynamic lights, post-fx, weather FX, shaders,
  camera, GL context) and are unit-tested, but the full 3D pipeline is **not
  wired into the deployed game**.
- **Rationale:** The deployed build is the Canvas 2D playable view
  (`src/main.js`), which runs in any browser with no WebGL dependency and
  guarantees a working game on static GitHub Pages hosting. Earlier 3D
  deploys rendered nothing when WebGL2 was unavailable (grey screen); the
  2D view removes that failure mode entirely. 3D integration is tracked for
  a future phase once the renderer is assembled and verified end-to-end.

## 2. SYS-0008 hardware tiers — PARTIALLY IMPLEMENTED (runtime wiring deferred)

- **Requirement:** SYS-0008 — support multiple hardware tiers with capability
  detection and fallbacks.
- **Status:** Partially implemented. The capability-detection and tier
  system is implemented and tested: `DA.perf_detect`, `DA.perf_benchmark`,
  `DA.perf_recommend` (tasks 7.1.1.1, 7.1.2.1, 7.1.3.1), the adaptive
  quality controller `DA.perf_adaptive` (7.2.1.1), and tier presets with
  cross-axis validation in `DA.config` (7.2.2.1). The deployed Canvas 2D
  view does not exercise runtime tier switching.
- **Rationale:** The 2D view is lightweight enough that adaptive quality
  switching adds no runtime value at present; the modules are the deliverable
  for the requirement and are gated by tests. Runtime wiring will accompany
  the 3D renderer integration (see limitation 1).

## 3. Audio system runtime integration — DEFERRED

- **Requirements:** AUD series.
- **Status:** Deferred (integration). The audio modules exist and are
  tested (`src/audio/core.js`, `engine.js`, `environment.js` — tasks in the
  audio phases), but the deployed 2D playable build does not play audio.
- **Rationale:** Audio requires user-gesture-gated audio contexts and asset
  provenance care (SYS-0010); wiring it into the deployed view is deferred
  until the 3D/full game integration, at which point the audio engine will
  be driven by game events.

## 4. Release binary asset upload — PLATFORM-LIMITED

- **Requirement:** SYS-0001 (artifact delivery) / task 8.2.2.1.
- **Status:** Platform-limited in the build environment. The v0.1.4 GitHub
  Release ships complete notes, but attaching `dist/drive-america.html` as a
  downloadable release asset failed: this environment's network policy blocks
  `uploads.github.com`, and a failed asset upload rolls back release
  creation.
- **Rationale:** The artifact is delivered in-repo (`dist/drive-america.html`,
  committed) and deployed live at `https://freeparkingny2012.github.io/`,
  which is the substantive delivery path. The binary asset can be attached
  from any environment with access to `uploads.github.com` if a download
  button is required.

## Cross-check

Every item above is reflected in `REQUIREMENT_TRACEABILITY.md` notes for the
corresponding requirement IDs. No requirement is silently dropped: deferred
items remain tracked here and are carried into future phase planning.
