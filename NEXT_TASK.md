# Drive America — Next Task (exact, claimable cold)

## 7.1.2.1 — Manufacturer-source validation for one vehicle (Issue #38)
- **Requirements:** VEH · **GitHub:** #38 · **Phase:** 7 vehicles
- **Objective:** Raise one roster entry from estimated gameplay data to
  manufacturer-sourced data only where a primary source supports it, with
  cited provenance and an honest confidence/provenance model.
- **Exact scope:**
  1. Reconcile the request with ADR-005 and the current eight stylised
     archetypes. Do not silently rename an archetype or present invented
     figures as factory data. Choose one real-world counterpart and document
     the trim/year and source before changing any record.
  2. Add source URL, access date, manufacturer/model/trim, and per-field
     provenance for mass, dimensions, power/torque, and gearing where the
     source actually supports them. Leave unsupported fields estimated and
     say so; do not invent missing values.
  3. Update the vehicle record, `ASSET_MANIFEST.md`, and garage provenance
     display. Preserve the existing schema tests and add tests proving the
     sourced fields/confidence are not applied to unsupported fields or
     other vehicles.
  4. If the source cannot support a safe conversion, record a no-change
     research result instead of forcing a confidence upgrade.
- **Non-goals:** converting the whole roster, copying manufacturer
  media/badges, changing handling without a measured reason, or claiming
  manufacturer validation from a third-party summary alone.
- **Expected files:** `src/vehicles.js`, `src/main.js` (garage provenance),
  `ASSET_MANIFEST.md`, `DECISIONS.md` if ADR-005 needs an explicit exception,
  tests, and release/traceability docs.
- **Acceptance:** cited source + supported fields only + tests green; any
  confidence change is explicitly scoped. Browser garage verification remains
  owed #1.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** provenance/schema mistakes could mislead players;
  keep the change to one entry and revert if source support is incomplete.
- **Claim:** comment on #38 with this session branch before starting.

### Browser/device evidence still owed
#25 WebGPU probe · #1–#7 and #14 browser/device passes · #45 hardware evidence
for any future torque-FFB prototype (the shipped decision remains no-go).

### Other ready leaves after manufacturer validation
Merging the two physics models (own leaf, high risk) · tunnels only with a
ridge-crossing design · texture/geometry streaming-budget evaluation.
