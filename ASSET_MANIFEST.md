# DRIVE AMERICA — ASSET_MANIFEST.md

Asset provenance and rights register (Master Prompt §4, §3.6; SPEC §15). Public repo
and GitHub Pages assets must be cleared for public redistribution. Uncleared
personal-use assets are kept out of public commits/deployments and replaced with
procedural alternatives or placeholders.

## Current asset posture

| Asset | Source | Provenance | License / permission | Modifications | Intended use | Cleared for public? |
|-------|--------|-----------|----------------------|---------------|--------------|---------------------|
| All geometry | Procedurally generated in-repo | First-party code | N/A (generated) | N/A | World + vehicles | ✅ |
| All textures | Procedurally generated (noise/shaders) | First-party code | N/A (generated) | N/A | Materials | ✅ |
| Vehicle specs | Manufacturer data where verified; otherwise estimated | Research + estimation | Reference only | Flagged verified/estimated | Vehicle params | ✅ (no asset, data only) |
| Audio | Not yet implemented | — | — | — | — | n/a (Phase 6) |
| External libs | None at runtime (DEC-001) | — | — | — | — | ✅ |

## Policy

- No third-party binary assets are committed in Increment 1.
- Any future user-supplied asset is recorded here with source, license, and a
  cleared/!cleared flag before it is added.
- Uncleared assets use procedural placeholders; they are never published.
- Vehicle specifications explicitly distinguish **verified** (manufacturer/credible
  reference) from **estimated** (procedurally generated) — never presented as factual
  when estimated (SPEC §4.1, §6.15).
