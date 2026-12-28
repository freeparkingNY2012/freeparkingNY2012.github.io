# Drive America — Next Task (exact, claimable cold)

## 3.4.2.1 — Road markings and signs rendering (Issue #270)
- **Requirements:** WRL-0030, WRL-0027 / WRL-007 · **GitHub:** #270 ·
  **Phase:** 3 road presentation
- **Objective:** Complete the shipped road-details pass: preserve lane
  markings and barriers, add signs at generated roadside placements, and cull
  details with distance/chunk lifetime.
- **Exact scope:**
  1. Inspect the existing `buildChunk` road ribbon, pole/lamp/barrier instancing,
     and chunk disposal first. Preserve the current markings alignment and do
     not replace them with the unshipped `src/render/` schema.
  2. Add a small DOM-free shipped helper (for example `src/roadDetails.js`) for
     deterministic sign placement, orientation, and distance/LOD metadata.
     Reuse existing roadside samples and seeded placement; do not invent a
     second world or asset pipeline.
  3. Render signs with procedural geometry/canvas materials already used by the
     game, or a clearly documented procedural equivalent. Add them to the same
     chunk-owned instancing/disposal path so they cull with distance and do not
     leak GPU resources. No external images, fonts, or runtime requests.
  4. Add focused tests for deterministic placements, correct roadside offset and
     orientation, finite geometry metadata, chunk culling/disposal behavior,
     and preservation of existing lane-marking alignment. Run the full suite
     and standalone gate.
  5. Record a manual smoke check for sign visibility, placement, and distance
     culling as owed until actually observed in a browser.
- **Non-goals:** traffic-control animation, external sign artwork, a new road
  network, or modifying the retained unshipped `src/render/road_details.js`
  schema and presenting it as shipped.
- **Expected files:** a shipped road-details helper, `src/main.js`, focused
  tests, and task/release/traceability/limitations documentation.
- **Acceptance:** signs appear at deterministic generated placements, existing
  markings remain aligned, details are chunk/distance culled, tests and build
  gates pass; manual browser smoke validation remains explicitly owed.
- **Validation:** `npm test && npm run build && npm run check`; after commit,
  `npm run verify`.
- **Risk & rollback:** incorrect offsets or unowned meshes can cause floating
  signs, overdraw, or GPU leaks; keep placement pure and reuse chunk disposal.
- **Claim:** comment on #270 with this session branch before starting.

### Recently completed
#335 limitations registry shipped in v0.2.26 with cross-check tests.
#294 traffic LOD, #36 police outcomes, and #38 manufacturer provenance are
also shipped; their real-browser scenarios remain owed.

### Browser/device evidence still owed
#25 WebGPU probe · #1–#7 and #14 browser/device passes · #36 police scenario ·
#294 LOD pop-in/FPS · #45 hardware evidence for any future torque-FFB prototype
(shipped decision remains no-go).

### Reconciled / later leaves
#32 nearest-node connectors belong to the retained unshipped world graph;
shipped #11 curved ramps are not duplicated. Tunnels still require a
ridge-crossing design. Texture/geometry streaming budgets remain a later leaf.
