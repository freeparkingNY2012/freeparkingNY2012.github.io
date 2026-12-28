# Drive America — Asset Manifest

Policy (SPEC §15): public assets must be cleared for redistribution.
**v0.1.0 ships zero external assets.** Everything is generated at runtime.

| Asset | Source | Licence / rights | Distribution | Notes |
|---|---|---|---|---|
| three.js r188 (bundled inline) | npm `three` | MIT (three.js authors) | Public — bundled in index.html | Build-time only; shipped file needs no network |
| esbuild (build tool only) | npm | MIT | Not shipped | Dev dependency, not in output |
| Road/ground/sand/building/house textures | Procedural canvas (`src/main.js`) | Original code, this repo | Public | Generated per-load, deterministic speckle via seeded helpers where world-facing |
| Terrain heightfield, districts | Procedural (`src/rng.js`) | Original code | Public | Seeded; seed in save |
| Vehicle meshes, traffic, police | Procedural boxes/cylinders (`src/main.js`) | Original code | Public | Archetypes only — no manufacturer models/badges (ADR-005); pickup bed, classic-muscle, and wagon variants are procedural (v0.2.18) |
| Vehicle data table | Gameplay parameters (`src/vehicles.js`) | Original, labelled unverified except the cited Ford fields | Public | Seven estimated archetypes plus the field-scoped 2024 Mustang GT Fastback entry (#38, ADR-012); source URL and access date are shown in the garage; no manufacturer media copied |
| Ford specification facts (textual data only) | Ford 2024 Mustang technical specification EU, accessed 2026-12-28 | Manufacturer facts cited; no media or badge assets redistributed | Public | Source: https://media.ford.com/content/dam/fordmedia/Europe/en/2024/01/NewMustang/2024_Ford_Mustang_technical_specification_EU.pdf |
| Audio (engine/tyre/rain/thud) | Procedural WebAudio (`src/audio.js`) | Original code | Public | No samples |
| Fonts/icons | System font stack + unicode glyphs | OS/browser fonts | — | No webfont downloads |
| Box geometry shared | `THREE.BoxGeometry` unit box scaled | three.js MIT | Public | Instancing keeps memory low |

Uncleared/personal assets: none present, none permitted in this public repo
(SPEC §15). Future assets must be added here *before* commit with source,
licence, modifications and intended distribution.
