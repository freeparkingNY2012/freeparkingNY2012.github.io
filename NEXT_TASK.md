# Drive America — Next Task (exact, claimable cold)

## 7.2.1.2 — Roster expansion (estimated archetypes)
- **Requirements:** VEH · **GitHub:** #40 · **Phase:** 7 vehicles
- **Objective:** Add full-size pickup, classic muscle, and wagon/SUV
  roster entries using the existing 7.1 schema, with honest
  estimated-confidence labeling and procedural body variants.
- **Exact scope:**
  1. Add the new entries to the shipped `src/vehicles.js` catalogue with
     unique ids, sane physical fields, descending gears, and
     `confidence: 0.35` / an explicit not-verified-factory-data note.
  2. Add a small `bodyStyle` variant field and corresponding procedural
     body details in `buildCarMesh` (pickup bed, classic muscle profile,
     wagon roof), reusing the existing geometry/material lifecycle.
  3. Keep the new entries in the garage and physics smoke path; add
     unlock requirements only if they fit the existing lifetime-progress
     model, with tests for the chosen behavior.
  4. Test the shipped roster schema (not just the parallel `src/js`
     catalogue), unique ids, physical sanity, and a short `stepVehicle`
     smoke for every new entry. Update ASSET_MANIFEST provenance honestly.
- **Non-goals:** manufacturer-spec confidence upgrades (#38 owns those),
  manufacturer media/badges, renderer migration, or changing existing
  vehicle handling without a measured reason.
- **Expected files:** `src/vehicles.js`, `src/main.js`, possibly
  `src/unlocks.js`, `tests/core.test.js`, `ASSET_MANIFEST.md`, docs.
- **Acceptance:** schema + physics smoke tests green; build + standalone
  gate + verify green; new entries visibly distinct in the garage and
  drivable. Real-browser garage/drive smoke remains owed #1.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** body variants add draw calls — keep them cheap and
  report bundle/draw-call impact honestly; revert the roster/variant
  commit to restore v0.2.17.
- **Claim:** comment on #40 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after roster expansion
#25 WebGPU probe · #43 interior acoustic transition check · #45 WebHID
FFB research · #38 manufacturer-spec validation · merging the two physics
models (own leaf, high risk) · tunnels only with a ridge-crossing design.
