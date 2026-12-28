# Drive America — Next Task (exact, claimable cold)

## 8.2.3.1 — Known-limitations registry (Issue #335)
- **Requirements:** SYS-0008, TST-0001 series · **GitHub:** #335 · **Phase:** 8
- **Objective:** Maintain an honest `LIMITATIONS.md` registry of deferred,
  platform-limited, and rejected requirements, with rationale and matching
  traceability references.
- **Exact scope:**
  1. Inventory `REQUIREMENT_TRACEABILITY.md`, `CURRENT_STATE.md`, `DECISIONS.md`,
     and the open validation notes. Do not drop a requirement because it is
     difficult or currently unverified.
  2. Create `LIMITATIONS.md` with stable requirement IDs, status
     (deferred/platform-limited/rejected/validation-owed), rationale, owning
     ADR/task/issue where applicable, and the evidence required to revisit it.
  3. Include the current renderer/browser evidence gaps, tunnels and the #32
     parallel-world graph reconciliation, estimated vehicle fields, partial
     damage/visual features, WebHID torque-FFB no-go, WebGPU/custom-renderer
     evidence, and manual audio/device/browser passes. Distinguish a deferred
     feature from a completed feature whose manual validation is still owed.
  4. Add a cross-check test or tool that verifies required IDs and ADR/task
     references in the registry match traceability. Run it with the normal
     test suite; do not fabricate browser or hardware results.
- **Non-goals:** implementing the deferred features, closing issues without
  evidence, or rewriting the full requirement catalog.
- **Expected files:** `LIMITATIONS.md`, a focused cross-check test/tool,
  `REQUIREMENT_TRACEABILITY.md`, `TASKS.md`, and release/current-state docs.
- **Acceptance:** every identified deferred/platform-limited/rejected item has
  a rationale and matching reference; validation-owed items are labelled
  separately; cross-check and full tests pass.
- **Validation:** `npm test && npm run build && npm run check`; after commit,
  `npm run verify`.
- **Risk & rollback:** an incomplete registry can silently drop requirements;
  generate the cross-check from traceability and review any missing IDs.
- **Claim:** comment on #335 with this session branch before starting.

### Recently completed
#294 traffic LOD shipped in v0.2.25 with pure cadence/budget tests and a
matching standalone artifact. #36 police outcomes and #38 manufacturer
provenance are also shipped; their manual browser scenarios remain owed.

### Browser/device evidence still owed
#25 WebGPU probe · #1–#7 and #14 browser/device passes · #36 police scenario ·
#294 LOD pop-in/FPS · #45 hardware evidence for any future torque-FFB prototype
(shipped decision remains no-go).

### Reconciled / later leaves
#32 nearest-node connectors belong to the retained unshipped `src/js/world.js`
graph; the shipped game already has #11 curved ramps. Do not substitute that
parallel world or claim #32 shipped. Texture/geometry streaming budgets and
ridge-crossing tunnels remain later leaves.
