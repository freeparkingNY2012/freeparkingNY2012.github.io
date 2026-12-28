# DRIVE AMERICA — Asset Manifest

**Status:** Living provenance log
**Authority:** MASTER_PROMPT.md §14; SPEC.md

Every asset shipped in the production HTML must be listed here with its origin and license.

| Asset | Type | Source | License | Runtime External? |
|---|---|---|---|---|
| Three.js | JS library (bundled) | npm `three` | MIT | No (inlined by `tools/build.js`) |
| Road & lane textures | Procedural | Canvas-generated in `src/render/` | Project original | No |
| Vehicle geometry | Procedural | `src/render/vehicleMesh.js` | Project original | No |
| Terrain & foliage | Procedural | `src/render/worldMesh.js` | Project original | No |
| Engine / wind / tire audio | Procedural | Web Audio API synthesis | Project original | No |
