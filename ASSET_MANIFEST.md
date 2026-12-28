# DRIVE AMERICA — ASSET MANIFEST

Provenance record (SPEC: no uncleared public redistribution). The shipped
game contains **zero external assets**: no downloads, no CDN, no fonts,
no images, no audio files, no 3D models.

| Asset class | Source | License / rights | Notes |
|---|---|---|---|
| All 3D geometry (cars, road, terrain, props, sky) | Generated in code (`src/render/meshes.js`, `src/core/world.js`) | Original work, this repo | Parametric low-poly; no third-party models |
| All textures | Procedural in fragment shaders (asphalt noise, markings) | Original | No image files |
| All audio (engine/wind/skid/horn) | Synthesized live via WebAudio (`src/audio/audio.js`) | Original | No audio files |
| Vehicle specifications | Plausible public-spec estimates (`src/core/vehicles.js`) | Facts (not copyrightable); values flagged `verified:false` | UI labels them "estimated specs"; no brand logos/trademarks rendered |
| Fonts | System font stack only | OS-provided | No webfonts |
| Code | This repository (MIT-style open project code) | See repo | All modules written for this project |

Future asset rule: anything added must be (a) generated procedurally, or
(b) CC0/public-domain with source recorded here, or (c) kept out of the
shipped file. Licensed music is deferred indefinitely for this reason.
