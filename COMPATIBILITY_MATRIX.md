# DRIVE AMERICA — COMPATIBILITY_MATRIX.md

Capability and compatibility matrix. Drives technology selection (SPEC §10, §18;
Master Prompt §10) and the automated performance setup (SPEC §11). Statuses are kept
honest and updated as features are prototyped and measured.

Legend: ✅ supported/available · ⚠️ partial/fallback · ❌ unavailable · 🔍 to-be-prototyped

## Renderer APIs

| Capability            | WebGL2 (primary) | WebGL1 (fallback) | WebGPU (future) | Notes |
|-----------------------|------------------|-------------------|-----------------|-------|
| Core 3D rasterization | ✅               | ✅                | ✅              |       |
| VAO / buffer objects  | ✅               | ⚠️ (ext)          | ✅              |       |
| Hardware instancing   | ✅               | ⚠️ (ANGLE_inst)   | ✅              | Used for vegetation/signs |
| Derivative funcs (dFdx)| ✅              | ⚠️ (ext)          | ✅              | Normal mapping, AA |
| Float textures        | ✅               | ⚠️ (ext)          | ✅              | Render targets |
| MRT                   | ✅               | ❌                | ✅              | Deferred path (future) |
| Compute shaders       | ❌               | ❌                | ✅              | GPU particles (future) |
| Anisotropic filtering | ✅               | ✅                | ✅              |       |

## Browser support (target: current evergreen)

| Browser       | WebGL2 | Gamepad API | Fullscreen | Pointer Lock | WebHID (FFB wheels) |
|---------------|--------|-------------|------------|--------------|---------------------|
| Chrome/Edge   | ✅     | ✅          | ✅         | ✅           | ✅ (flag)           |
| Firefox       | ✅     | ✅          | ✅         | ✅           | ⚠️                  |
| Safari 15+    | ✅     | ✅          | ✅         | ✅           | ❌                  |
| Mobile Chrome | ✅     | ⚠️ touch    | ✅         | ⚠️          | ❌                  |

## Input / peripheral support (SPEC §8, §13)

| Device                | API                      | Status | Notes |
|-----------------------|--------------------------|--------|-------|
| Keyboard              | DOM key events           | ✅     | Primary dev/test input |
| Mouse                 | Pointer events           | ✅     | Camera/UI |
| Gamepad               | Gamepad API              | ✅     | Standard mapping |
| Touchscreen           | Pointer/touch events     | ✅     | On-screen controls |
| Steering wheel (rumble)| Gamepad API            | ⚠️     | Rumble only, not torque |
| Steering wheel (torque FFB)| WebHID            | 🔍     | True FFB per-device; not universal |
| Pedals / load-cell    | Gamepad / WebHID         | 🔍     | Calibration required |
| H-pattern shifter     | Gamepad / WebHID         | 🔍     | Mapped to gear input |
| Direct-drive wheel    | WebHID                   | 🔍     | Highest-fidelity, device-specific |

> True force feedback (torque) is explicitly distinct from rumble. The matrix records
> both and the engineering treats them as separate capabilities (SPEC §6.14, §13).

## Performance tiers (SPEC §14)

| Tier        | Target FPS | Render scale | Shadows | Reflections | Vegetation | Traffic |
|-------------|-----------|--------------|---------|-------------|------------|---------|
| Low / Mobile| 30        | 0.6–0.75     | off/1 cascade | planar/off | sparse | low |
| Medium      | 60        | 1.0          | 2 cascades | planar | medium | medium |
| High        | 60–120    | 1.0–1.5      | 3–4 cascades | SSR/planar | dense | high |
| Ultra       | 60+       | native       | 4 cascades | SSR | dense | high |

Tier is selected by the benchmark system (SPEC §11) but always user-overridable.

## Feature availability vs. device (examples)

| Feature                  | Desktop | Mobile | Notes |
|--------------------------|---------|--------|-------|
| WebGL2                   | ✅      | ✅     |       |
| Screen-space reflections | ⚠️      | ❌     | Gated by tier |
| Volumetric clouds        | ⚠️      | ❌     | Gated by tier |
| Spatial audio            | ✅      | ✅     | WebAudio PannerNode |
| Persistent save (IndexedDB)| ✅  | ✅     | versioned migrations |

This matrix is updated as prototypes are measured (SPEC §18 step 8).
