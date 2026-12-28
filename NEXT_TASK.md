# Drive America — Next Task / handoff

## Next validation leaf — #270 manual road-details smoke

The **shipped implementation is landed**, but this is not yet a fully validated
issue. The next action is a real-browser pass, not another pseudo-implementation.

- **Requirements:** WRL-0030, WRL-0027 / WRL-007 · **GitHub:** #270 ·
  **Implementation:** v0.2.27, shipped `src/roadDetails.js` + `src/main.js`.
- **Implemented:** geometry lane markings for straight roads and curved ramps;
  deterministic speed/warning signs; roadside highway barriers; shared
  terrain/bridge-conforming ribbon heights; chunk ownership, road-owner loaded
  checks, distance culling, and chunk disposal. Existing routing and signal
  policy code was not changed.
- **Automated evidence:** `npm test` **161/161**, `npm run build`, and
  `npm run check` pass. The standalone artifact remains one self-contained HTML
  file with inline three.js, no WASM, and no external runtime dependencies.
- **Still owed:** browser confirmation of marking alignment, sign/barrier
  placement and road-facing orientation, ground/bridge height, both sides of
  boundary roads, no duplicates at chunk seams, distance/chunk-lifetime culling,
  console errors, and actual FPS. Node/source-string wiring tests are not
  browser evidence.

### Manual smoke procedure

1. Load the built `index.html` (or the static preview), boot, and enter Free
   Drive without console errors.
2. Drive along ordinary roads, highway lines, and curved ramps; inspect lane
   offsets, edge lines, dash phase, and intersection clearance.
3. Cross several chunk boundaries in each direction; inspect both sides of
   boundary roads and confirm signs/barriers do not duplicate or float after
   their supporting road chunk is disposed.
4. Switch high/medium/low quality and observe detail distance culling. Record
   actual browser FPS separately; do not infer it from bundle measurements.

### Recently completed

#294 traffic LOD, #36 police outcomes, #38 manufacturer provenance, and #335
limitations registry are shipped; their real-browser scenarios remain owed.
#270 now has the shipped geometry/sign/barrier implementation described above.

### Browser/device evidence still owed

#25 WebGPU probe · #1–#7 and #14 browser/device passes · #36 police scenario ·
#294 LOD pop-in/FPS · #270 road-details visual/culling/FPS pass · #45 hardware
evidence for any future torque-FFB prototype (the shipped decision remains
standard-gamepad rumble only, not torque FFB).

### Reconciled / later leaves

#32 nearest-node connectors belong to the retained unshipped world graph;
shipped #11 curved ramps are not duplicated. Tunnels still require a
ridge-crossing design. Texture/geometry streaming budgets remain a later leaf.
The unshipped `src/render/road_details.js` schema is not claimed as wired.
