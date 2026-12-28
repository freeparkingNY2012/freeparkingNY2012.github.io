# Drive America — Next Task (exact, claimable cold)

## 2.2.2.2 — Bridges at highway crossings (grade separation v1)
- **Requirements:** WRL-003 · **GitHub:** #32 (interchange-grade connectors) · **Phase:** 2 world
- **Objective:** First real grade separation: at each 720 m highway x highway
  crossing, one through-highway passes over the other on a bridge deck
  (deterministic choice per crossing), replacing part of the at-grade weave.
- **Exact scope:**
  1. Pure module `src/bridges.js`: deterministic overpass axis per crossing
     (seeded hash), deck elevation profile along the overpass axis
     (smooth bump, deck height ~5.5 m, zero outside the span), corridor
     test (perpendicular distance within highway half-width), and
     `bridgeElevationAbove(x, z, terrainY)`-style query mirroring
     `interchangeCentersNear` early-outs. Unit-tested: zero far away,
     peak height at centre, smooth monotonic ramps, axis determinism.
  2. Wire into `src/main.js`: ground-height queries add deck elevation
     inside the corridor (player/traffic meshes + suspension ground feed);
     highway ribbon vertices inside the span follow deck elevation;
     simple pillars under the elevated span (instanced per chunk like
     signal heads, disposed with the chunk).
  3. Ramps (v0.2.0, at grade) and the underpass highway stay at grade;
     turning merges happen outside the deck span. Document that limit.
- **Non-goals:** tunnels/portals, multi-level stacks, bridge barriers/railings
  beyond pillars+deck edge, traffic routes driving over bridges changing
  lanes, per-crossing bespoke art.
- **Dependencies:** interchange ramps v1 (v0.2.0), chunk ribbon builder,
  groundHeight/surfaceAt central queries.
- **Expected files:** `src/bridges.js` (new), `src/main.js`, tests, docs.
- **Acceptance:** pure tests for axis determinism/profile/corridor;
  `npm test` + build + gate + verify green; deck elevation is 0 outside
  spans so existing surface tests still pass. Visual check owed #1.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** elevation must taper to exactly 0 at span ends
  (no seams); removing the groundHeight addition + ribbon elevation
  restores v0.2.12 behaviour.
- **Claim:** comment on #32 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 2.2.2.2
tunnels placement (2.2.2.2 second half) · #12 post-processing probe ·
#25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec
validation · per-device input profiles (7.3 backlog half) · duplicate
physics-model reconciliation (src/js parallel line vs shipped src/).
