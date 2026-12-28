# DRIVE AMERICA — ASSET MANIFEST

Asset provenance and redistribution rights. No asset is committed or deployed
without a clear license/permission status for public redistribution
(MASTER_PROMPT §3.6, SPEC §15).

## Policy

1. The shipped game uses **only procedurally generated assets** and code
   embedded at build time. This guarantees the single-file, offline,
   license-clean constraint (SYS-0001..SYS-0003).
2. Any future binary asset (texture, model, audio) must be recorded here
   with: name, source, provenance, license/permission status, modifications,
   and intended use.
3. Assets without clear public-redistribution rights are never committed to
   the public repository or GitHub Pages. They may live only in private,
   local-only paths, with procedural placeholders used in the public build.
4. No DRM-bypassed, scraped, or access-controlled material is used.

## Current assets (all procedural — no external assets in the repository)

| Name | Source | Provenance | License/permission | Modifications | Intended use |
| --- | --- | --- | --- | --- | --- |
| Terrain, roads, environment, vehicles, audio | Generated at runtime by `src/` code | Written for this project | Public-domain-equivalent project code; no third-party rights involved | N/A | Full game |
| Vehicle model data (makes/models/specs) | To be recorded per-vehicle when added | Must be verified from manufacturer or credible public sources | Data entries must record source and confidence | N/A | Vehicle selection |

## Vehicle data provenance rule

Vehicle specifications (mass, power, dimensions, etc.) must record their
source and a confidence level (verified manufacturer specification vs.
estimated/procedural value). Estimated values are never presented as verified
facts (SPEC §4.1, §6.15).

## Status

**No uncleared assets are present.** The repository contains only source code
and documentation.
