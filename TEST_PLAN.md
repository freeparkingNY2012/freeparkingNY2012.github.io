# DRIVE AMERICA — TEST PLAN

Strategy maps to SPEC §16 and MASTER §18. Honest rule: a test that does not exist is listed
as planned work, never implied green.

## Automated (Node, `npm test` = `node --test tests/`)

| Suite | File | Covers | Exists v0.1.0 |
|---|---|---|---|
| RNG determinism | `tests/rng.test.mjs` | Same seed ⇒ same stream; different seeds diverge; hash stability; noise range/determinism | Yes |
| World generation | `tests/world.test.mjs` | Graph connectivity (BFS over all nodes), deterministic regeneration from seed, `surfaceAt` road consistency, height sampler finiteness | Yes |
| Vehicle physics | `tests/physics.test.mjs` | Mass/axle-load initialization, stationary invariance, throttle acceleration, braking deceleration, steering yaw, double-run determinism | Yes |
| Save/migration | `tests/save.test.mjs` | Defaults merge, version migration, corrupt-save fallback | Yes |
| Vehicle data | `tests/vehicles.test.mjs` | Roster schema validity, confidence labels present (`estimated`), sane physical ranges | Yes |

## Build & packaging gates (CI, `.github/workflows/ci.yml`)

| Check | Command | Covers |
|---|---|---|
| Standalone artifact | `node tools/check-standalone.mjs dist/drive-america.html` | No external `http(s)` runtime refs, no `<script src>`, no WASM, no module imports in shipped file |
| Build reproducibility | `node tools/build.mjs` then git-diff the committed `index.html` | Committed artifact matches source build |
| Syntax/static | esbuild bundle (fails on syntax errors) | JS parses and bundles |

## Manual / browser validation (record evidence in the releasing PR/Issue; never fabricate)

- Boot → menu → garage → drive flow on a real browser; WebGL2 unsupported screen path.
- HUD presets 1–6 visibility; pause/settings persistence across reload (localStorage).
- Keyboard + gamepad + touch smoke tests; remapping capture; rumble labeling.
- Benchmark run: numbers recorded in RELEASE_NOTES with browser/device context.
- GitHub Pages: load the published URL, confirm single-file play with network disabled
  (devtools "offline") after first load.
- Visual regression: screenshots attached to PRs for rendering changes (no automated
  pixel-diff harness in v0.x — tracked as planned work, Phase 11).

## Planned (tracked in TASKS.md, not claimed done)

- Input calibration automated checks (dead zone/curve math is unit-testable — add suite).
- Renderer capability fallback tests (mock WebGL2 absence at boot).
- Performance regression budgets (benchmark percentiles vs stored baseline).
- Fixed-timestep framerate-independence soak test (same input script at different frame
  chunking ⇒ same final state).
