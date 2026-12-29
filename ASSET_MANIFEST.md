# DRIVE AMERICA — ASSET MANIFEST

All assets in the shipped Drive America build are procedurally generated at runtime in pure JavaScript/GLSL/Web Audio. No third-party external files, images, models, fonts, audio, or WASM binaries are bundled or redistributed.

| Asset Name | Source | Provenance | License / Status | Modifications | Intended Use |
|---|---|---|---|---|---|
| Asphalt & lane marking textures | Procedural Canvas/WebGL | Original code | Project-owned (MIT/repo license) | None | Road surface rendering |
| Biome terrain palettes | Procedural GLSL/JS | Original code | Project-owned | None | Countryside, desert, mountain, town terrain |
| Vehicle 3D meshes | Procedural WebGL2 geometry | Original code | Project-owned | None | Player & traffic vehicles |
| Roadside signs, trees, poles, buildings | Procedural WebGL2 geometry | Original code | Project-owned | None | World scenery |
| Engine, wind & tire audio | Procedural Web Audio API | Original code | Project-owned | None | Runtime vehicle audio |
| UI Typography | System UI font stack | OS-native | No redistribution | None | Zero external font requests |
| README software previews (`docs/images/*.png`) | Original deterministic Node.js framebuffer renderer | Project-owned procedural output; no external images | Project-owned | Rasterized from seeded world/vehicle state | Documentation only; not runtime assets or WebGL captures |
