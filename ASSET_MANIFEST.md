# DRIVE AMERICA — ASSET MANIFEST

**Status:** Active. Per SPEC §2.10, §15 and MASTER_PROMPT §3.6.

## Policy

Drive America ships with **zero external runtime assets**. All geometry,
materials, textures, audio, and UI are generated procedurally at runtime or
drawn from vertex/instance data. This eliminates redistribution risk and
satisfies the self-contained, non-WASM, no-network constraints.

## Manifest

| Asset | Source | Provenance | License/Permission | Modifications | Intended use |
|-------|--------|------------|--------------------|---------------|--------------|
| All 3D meshes | Generated in code (`DA.World`, `DA.Vehicle`) | First-party procedural | N/A (code) | N/A | World + vehicles |
| All textures | Procedural shaders / noise (`DA.PRNG`, `DA.Render`) | First-party procedural | N/A (code) | N/A | Materials |
| Engine/tyre/wind audio | WebAudio synthesis (`DA.Audio`) | First-party synthesis | N/A (code) | N/A | Vehicle + environment audio |
| UI/fonts | System font stack + canvas drawing | Browser-native | N/A | N/A | HUD/menus |
| Vehicle specs | Public manufacturer data, confidence-tagged | Derived/estimated | Fair-use reference | Marked estimated vs verified | Vehicle dynamics |

## Uncleared / external assets

None committed. If user-supplied assets are later added, they MUST be:
- Cleared for public redistribution, OR
- Kept in a local-only path excluded from the public repo/PR, using a
  procedural placeholder in the shipped build.

Never bypass DRM or access controls. No copyrighted media is embedded.
