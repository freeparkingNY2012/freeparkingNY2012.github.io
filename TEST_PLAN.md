# DRIVE AMERICA — TEST PLAN

## Automated Checks (`npm test`)

1. **PRNG Determinism:** Same seed produces identical sequences; different seeds diverge.
2. **World Generation Determinism:** Identical `(seed, x, z)` queries yield identical elevation, road distance, road class, and biome.
3. **Road/Terrain Single Source of Truth:** Centerline elevation matches road surface query and terrain flattening.
4. **Vehicle Catalog Integrity:** All vehicles include make, model, category, provenance/confidence metadata, mass, power, wheelbase, track width, gear ratios, and drag coefficient within sane physical bounds.
5. **Vehicle Dynamics Invariants:**
   - Static axle weights sum to total vehicle mass (`mg`).
   - Positive acceleration transfers weight rearward; braking transfers weight forward.
   - Zero throttle at rest produces zero runaway velocity.
   - Steering input changes heading monotonically at low speed.
   - Surface friction modifiers reduce grip in wet/gravel conditions.
6. **Standalone Artifact Verification:**
   - `dist/drive-america.html` exists and is non-empty.
   - No `WebAssembly` or `.wasm` references exist in the shipped HTML.
   - No external `<script src=...>`, `<link href=...>`, or remote asset URLs exist in the shipped HTML.

## Additional Automated Checks

- `npm run test:unit`: Runs the explicit unit-test globs, including fixed-timestep, framebuffer/PNG, and deterministic software-scene tests.
- `npm run screenshots:check`: Re-renders all four documentation previews and compares the PNG bytes with the committed files.
- Roadside clearance tests verify distance-field clearance for every generated prop, including six metres beyond the shoulder for light poles, and deterministic regeneration.
- Software-scene tests cover per-pixel decal alpha, deterministic fog, and guards against screen-filling white or black slabs.

## Manual Validation

- Open `index.html` in a WebGL2 browser: verify Main Menu, Garage vehicle switcher, Driving mode, camera switch, Pause menu, Settings, and all 6 UI presets.
- Confirm steering, throttle, brake, handbrake, automatic/manual shifting, traffic cars, roadside scenery, and procedural engine sound function smoothly.
- Capture real browser/WebGL2 screenshots and record browser frame-time measurements when a browser runtime is available. The deterministic CPU previews in `docs/images/` are documentation aids, not evidence for either check.
