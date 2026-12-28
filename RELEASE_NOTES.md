# DRIVE AMERICA — RELEASE NOTES

Versioning: `vMAJOR.MINOR.PATCH` tags. Every release: summary · task IDs · test evidence ·
known limitations · standalone artifact. No dates-as-schedules; release history only.

## v0.1.0 — First playable procedural-world increment

**Summary.** Bootstrap completed and first dependency-ready stack implemented end-to-end:
documentation set + 1,669 requirement IDs + hierarchical backlog; deterministic seeded world
(terrain, highway ring, arterial/town grids, rural roads) with validated graph connectivity;
fixed-step vehicle physics (mass/loads, engine/gearbox, Pacejka-inspired tires with combined
slip, suspension loads, aero, ABS/TC/ESC assists, thermal/wear state); custom WebGL2 renderer
(instanced props, shadows, sky/sun/fog/time-of-day, rain/wetness, headlight spotlights);
traffic on route loops + police pursuit; 6-vehicle garage roster (all specs `estimated`);
full game flow (boot → menu → garage → world setup → drive → pause → settings);
6 HUD presets; keyboard/gamepad/touch input with remapping (rumble labeled honestly, no
torque-FFB claim); procedural WebAudio; versioned localStorage saves; measured benchmark +
quality presets + Church adaptive resolution; single-file build + standalone checker + CI.

**Task IDs:** Phase 1 (1.1.x, 1.2.1.1–1.2.1.2), Phase 2 (2.1.x–2.7.x), Phase 3 v1 (3.1.x–3.5.x),
Phase 4 v1 (4.1.x–4.8.x), Phase 5 v1 (5.1.x–5.10.x), Phase 6 v1 (6.1.x partial, 6.3.x basic),
Phase 7 v1 (7.1.x schema, 7.2.x initial roster), Phase 8 v1 (8.1.x–8.3.x), Phase 9 v1
(9.1.x–9.4.x), Phase 11 (11.1.x–11.3.x). Detail in TASKS.md.

**Test evidence (recorded at release):**
- `npm test` — **31/31 pass** (RNG/world/physics/save/vehicle suites, see TEST_PLAN.md).
- `npm run build` — builds `dist/drive-america.html` + `index.html` (127 KiB single file);
  `node tools/check-standalone.mjs` — **PASS** (no external refs/WASM/network calls).
- Live preview served from the built `index.html` and fetched over HTTP for the release.
- Honest gap: the release sandbox has no GPU browser, so WebGL2 runtime/visual verification
  in a real browser is pending first human run — `COMPATIBILITY_MATRIX.md` lists every
  browser as expected-but-untested until a recorded run exists. Physics/world/save behavior
  is covered by the Node suites above; shader compilation will surface immediately on any
  unsupported path via the boot screen's error reporting.

**Known limitations (honest, tracked in TASKS.md):**
- Finite 2.6 km world generated whole at load; chunk streaming not yet implemented (3.6.x).
- Traffic follows route loops; full graph routing/intersections right-of-way pending (6.1.x+).
- Bicycle-model physics; simplified thermal/wear; no multi-body chassis flex.
- No true torque force feedback (standard Gamepad API limitation; rumble only).
- No baked GI/lightmaps, single shadow cascade, no HDR pipeline, no TAA/FSR (render scale only).
- Vehicle specs are estimates pending manufacturer-source validation (confidence labels shown).
- WebGPU not yet implemented; WebGL2 is the baseline renderer.

**Artifact:** `dist/drive-america.html` (identical to repo-root `index.html` served by GitHub Pages).
