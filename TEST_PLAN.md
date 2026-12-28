# DRIVE AMERICA — TEST_PLAN.md

Test strategy and validation methods (Master Prompt §18; SPEC §16). Tests run under
Node for pure logic and via the standalone verifier for packaging. Visual/runtime
behavior is validated manually in a browser plus headless smoke checks where possible.

## Categories (SPEC §16)

1. **Procedural determinism** — same seed → byte-identical world graph, terrain samples,
   and vehicle config. (`tests/determinism.test.mjs`)
2. **Road graph connectivity** — generated network is connected; every node has valid
   edges; no degenerate/zero-length segments. (`tests/world.test.mjs`)
3. **Road geometry / collision consistency** — `sampleSurface(x,z)` height equals the
   rendered road surface within tolerance along the centerline. (`tests/world.test.mjs`)
4. **Vehicle physics invariants** — energy non-negative, speed bounded by drag at
   steady state, suspension stays within travel limits, lateral accel ≤ grip limit.
   (`tests/physics.test.mjs`)
5. **Fixed-timestep behavior** — identical accumulator sequence yields identical state
   regardless of wall-clock frame gaps. (`tests/physics.test.mjs`)
6. **Input calibration** — dead-zone, sensitivity, and remap mappings behave as
   specified. (`tests/input.test.mjs`, later phase)
7. **Save/load** — versioned save round-trips; unknown versions migrate or reject
   safely. (`tests/persist.test.mjs`, later phase)
8. **Renderer capability fallback** — missing WebGL2/extension degrades without crash.
   (`tests/render.test.mjs`, later phase)
9. **Standalone HTML packaging** — no remote runtime deps, no WASM, single file.
   (`tools/verify-standalone.mjs`)
10. **Absence of WASM / remote deps** — grep-level + structural checks.
    (`tools/verify-standalone.mjs`)
11. **GitHub Pages deployment** — artifact is static and root-served. (CI/manual)
12. **Performance regression** — benchmark scenes recorded; threshold breaches flagged.
    (Phase 6)

## Status vocabulary (honest)

Proposed · Researched · Prototyped · Implemented · Validated · Deferred ·
Platform-limited · Rejected. A test must back every "Validated" claim.

## How to run

```
node tests/run.mjs            # runs all Node unit tests
node tools/build.mjs         # builds dist/index.html
node tools/verify-standalone.mjs   # packaging assertions
```

## Coverage target

Every atomic task ships with an acceptance check that maps to one or more of the above.
REQUIREMENT_TRACEABILITY.md records, per requirement, the task/implementation/test or a
documented limitation.
