# Drive America — Next Task (exact, claimable cold)

## 3.2.1.6 — Interchange-grade highway connectors (Issue #32)
- **Requirements:** WRL · **GitHub:** #32 · **Phase:** 3 road presentation /
  2 road network
- **Objective:** Replace nearest-node highway connectors with seeded, curved
  connector polylines between ring roads and arterials, including graph edges
  and drivable road ribbons.
- **Exact scope:**
  1. Inspect the current `src/interchanges.js`, road ribbon generation, graph
     routing, and `surfaceAt` use first. Preserve the existing at-grade
     interchange prototype and deterministic seed behavior.
  2. Generate curved connector centerlines with bounded curvature and enough
     samples for both rendering and collision/surface queries. Add matching
     graph edges without duplicating nodes or changing unrelated road rules.
  3. Make the connectors render as road ribbons and ensure `surfaceAt` returns
     road along their centerlines. Keep bridges/grade separation out of this
     leaf; tunnels require a separate ridge-crossing design.
  4. Add deterministic geometry/connectivity tests: every connector is
     finite, sampled in order, connected to the intended graph nodes, and
     drivable at its centerline. Run the existing full graph/connectivity
     suites and a physics smoke drive where practical.
  5. Record a manual ring↔arterial drive as owed until actually observed in a
     browser; do not claim visual or driving validation from geometry tests.
- **Non-goals:** grade-separated junction physics, tunnels, a new world seed,
  or replacing the established graph router with an unrelated network.
- **Expected files:** `src/interchanges.js` and only the road/graph modules
  that directly consume its connector data, focused tests, and task/release/
  traceability documentation.
- **Acceptance:** deterministic connectors render and are road-surface
  drivable along centerlines; graph remains fully connected; tests and build
  gates pass; manual drive remains explicitly owed.
- **Validation:** `npm test && npm run build && npm run check`; after commit,
  `npm run verify`.
- **Risk & rollback:** bad curvature or edge wiring can create holes or
  disconnected routes; keep changes scoped to connector generation and revert
  if centerline/surface tests fail.
- **Claim:** comment on #32 with this session branch before starting.

### Recently completed
#36 police outcomes shipped in v0.2.24 with pure transition/migration tests;
manual browser validation remains owed. #38 manufacturer provenance and #45
WebHID research are also recorded in the release notes and ADR-012/ADR-011.

### Browser/device evidence still owed
#25 WebGPU probe · #1–#7 and #14 browser/device passes · #36 police scenario ·
#45 hardware evidence for any future torque-FFB prototype (shipped decision
remains no-go).

### Other ready leaves
Texture/geometry streaming-budget evaluation · tunnels only with a
ridge-crossing design. Do not present a prototype as browser-validated without
an actual browser pass.
