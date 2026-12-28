# DRIVE AMERICA — ASSET MANIFEST & PROVENANCE

Rule (MASTER §3.6, SPEC §15): every asset records name, source, provenance,
license/permission status, modifications, and intended distribution. Public repo +
GitHub Pages assets must be cleared for public redistribution. Uncleared personal-use
assets stay out of git entirely (local-only paths, never committed).

## Current assets (v0.1.0) — all procedural, generated at runtime

| Asset | Source | Provenance | License/permission | Modifications | Distribution |
|---|---|---|---|---|---|
| Terrain, roads, markings | Runtime procedural generation (`src/js/world.js`, seeded) | Original code in this repo | Project's own code (MIT — see LICENSE policy in README) | n/a (generated) | Public OK |
| Vegetation, buildings, lights, signs, barriers | Runtime procedural instanced meshes (`src/js/renderer.js`) | Original code | Project's own code | n/a | Public OK |
| Vehicles (visual) | Runtime procedural low-poly builds from boxes/cylinders (`src/js/renderer.js`) | Original stylized builds; **not** scanned/photogrammetry from real cars, no manufacturer logos/trademarks rendered | Original code; names in data roster are factual references with `confidence: estimated` (ADR-005) | n/a | Public OK (no cleared-logo assets shipped) |
| Textures | None shipped — all surface detail is procedural in shaders | — | — | — | Public OK |
| Audio | Runtime-synthesized WebAudio (oscillators/noise) (`src/js/audio.js`) | Original code | Project's own code | n/a | Public OK |
| Fonts | System font stack only (`font-family: system-ui…`) | OS/browser built-in | OS terms | none | Public OK (no webfont downloads) |

## Policy for future external assets

Before committing any external asset, append a row: name · source URL/author · license text or
permission evidence · modifications · intended distribution (public/local-only).
If permission is unclear → do not commit; use a procedural placeholder and track the gap as a task.
No DRM circumvention, no ripped game assets, no unclear "free on the internet" material.
Build-time devDependencies (esbuild) are **not** shipped assets; they never enter the artifact
(verified by `tools/check-standalone.mjs`).
