# Drive America — Asset Manifest

Policy (SPEC §15): public assets must be cleared for redistribution.
**v0.1.0 ships zero external assets.** Everything is generated at runtime.

| Asset | Source | Licence / rights | Distribution | Notes |
|---|---|---|---|---|
| three.js r188 (bundled inline) | npm `three` | MIT (three.js authors) | Public — bundled in index.html | Build-time only; shipped file needs no network |
| esbuild (build tool only) | npm | MIT | Not shipped | Dev dependency, not in output |
| Road/ground/sand/building/house textures | Procedural canvas (`src/main.js`) | Original code, this repo | Public | Generated per-load, deterministic speckle via seeded helpers where world-facing |
| Terrain heightfield, districts | Procedural (`src/rng.js`) | Original code | Public | Seeded; seed in save |
| Vehicle meshes, traffic, police | Procedural boxes/cylinders (`src/main.js`) | Original code | Public | Archetypes only — no manufacturer models/badges (ADR-005) |
| Vehicle data table (eight estimated archetypes) | Original gameplay parameters (`src/vehicles.js`) | Original, labelled unverified | Public | `confidence: 0.35`; UI states figures are not factory data |
| Ford Mustang GT Fastback (2026) specification record | Ford 2026 Technical Specifications v1.1: https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2026/specs/2026_Mustang_Technical_Specs.pdf | Factual reference; no manufacturer media or trademarks redistributed | Public source citation | Sourced fields use per-field confidence; SI conversions are documented in `src/vehicles.js`; unsourced gameplay fields remain estimated |
| Interchange prototype geometry | Original pure code (`src/interchange.js`) | Original code, this repo | Research only; not bundled | No external assets; rendered integration deferred (#11/#32) |
| Audio (engine/tyre/rain/thud) | Procedural WebAudio (`src/audio.js`) | Original code | Public | No samples |
| Fonts/icons | System font stack + unicode glyphs | OS/browser fonts | — | No webfont downloads |
| Box geometry shared | `THREE.BoxGeometry` unit box scaled | three.js MIT | Public | Instancing keeps memory low |

Uncleared/personal assets: none present, none permitted in this public repo
(SPEC §15). Future assets must be added here *before* commit with source,
licence, modifications and intended distribution.
