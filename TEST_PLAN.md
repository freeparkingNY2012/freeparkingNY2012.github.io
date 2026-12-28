# DRIVE AMERICA — TEST PLAN

## 1. Test layers

| Layer | Scope | Location | Runner |
| --- | --- | --- | --- |
| Unit | Pure logic: math, RNG, config, save, noise, road graph, vehicle math | `tests/unit/` | `node --test` |
| Integration | System interactions: determinism, chunk streaming, fixed-timestep, save/load, input mapping | `tests/integration/` | `node --test` |
| Artifact validation | Built HTML is self-contained, no WASM, no remote references | `tools/validate_artifact.js` | `node tools/validate_artifact.js` |
| Rendering capability | Capability detection fallbacks | `src/render/gl.js` probe + validator | manual + artifact check |
| Performance | Frame-time benchmarks, regression thresholds | `tools/bench.js` (planned) | manual / headless |

Tests are dependency-free and run offline. Pure-logic modules are written
DOM-free so the same files run under Node.

## 2. Coverage by requirement domain

- **Determinism (WRL, SYS-0005):** same seed generates byte-identical terrain,
  road graph, and placement data; regenerated chunks match.
- **Road graph (WRL):** graph connectivity — every road segment connects to
  valid neighbors; intersections/interchanges produce valid topology; no
  orphan segments.
- **Geometry/collision consistency (WRL):** road geometry and collision data
  derive from one pass; sampled collision points lie on the rendered surface.
- **Physics invariants (PHY):** fixed-timestep integration stability; mass,
  weight distribution, tire force bounds, suspension travel limits, speed
  integration convergence; no NaN/Inf in telemetry.
- **Input (INP):** mapping tables, dead zones, calibration round-trips.
- **Save/load (SYS):** versioned schema writes, reads, migration, corruption
  fallback.
- **Standalone HTML (SYS-0001..0003):** validator scans the built file for
  `http(s)://` references, `<script src>`, `<link href>`, `.wasm`, and
  remote imports; asserts a single file.
- **GitHub Pages deployment:** artifact is a static file; deployment checklist
  in QUALITY_GATES.md.
- **Performance regression (PERF):** benchmark scenes measure actual
  frame-time behavior; regressions above the recorded baseline fail the gate.

## 3. Validation standards

- Tests must be deterministic; no wall-clock dependence except performance
  benchmarks, which use measured percentiles rather than promises.
- Distinguish **simulated**, **estimated**, **measured**, and
  **externally verified** values in test assertions and documentation
  (SPEC §16).
- A task is not complete until its acceptance criteria pass in the test
  layer defined for it.

## 4. Release validation

Before any release (QUALITY_GATES.md):
1. Full unit + integration suites pass.
2. Artifact validator passes on the built file.
3. The built file opens and reaches the main menu (manual smoke check).
4. Performance benchmark, if applicable, shows no regression beyond baseline.
5. Release notes list test evidence and known limitations.
