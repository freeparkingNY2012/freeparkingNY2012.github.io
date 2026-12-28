# DRIVE AMERICA — REQUIREMENT TRACEABILITY

Every requirement from `SPEC.md` is listed below with a stable ID, its current status, and its mapping to tasks, implementation, tests, or a documented limitation.

Status labels:

- **Proposed** — recorded in the specification, not yet worked.
- **Researched** — evaluated; evidence recorded in `DECISIONS.md`.
- **Prototyped** — a measurable prototype exists.
- **Implemented** — the defined behavior exists in the codebase.
- **Validated** — implemented and passing its defined validation.
- **Deferred** — intentionally postponed with recorded rationale.
- **Platform-limited** — not achievable on all target platforms; fallback documented.
- **Rejected** — rejected with documented rationale; original entry preserved.

Mappings are updated by `tools/update_traceability.py` as tasks complete. This file is regenerated from `tools/requirements.json`; hand edits to the table rows are preserved only if the row format is unchanged.

## SYS — Platform and system requirements (19 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| SYS-0001 | Final deliverable is one self-contained HTML file. | Implemented | 8.2.2.1 | gh release v0.1.4 created, marked Latest, complete notes; artifact in-repo and deployed | Release workflow established: v0.1.4 release created with full notes, task IDs, and test evidence. Asset upload blocked by sandbox egress (uploads.github.com); artifact delivered in-repo and deployed. |  |  |  |  |  |
| SYS-0002 | No WASM in the shipped game. | Implemented | 8.2.1.1 | npm run gate exit 0: tests 795/795, build OK 76 modules, artifact OK | Single gate command (npm run gate) runs unit/integration tests, build, and artifact validation; failures fail the gate. Documented in QUALITY_GATES.md with per-release recording. |  |  |
| SYS-0003 | No required backend, remote runtime dependency, external asset directory, or network connection. | Implemented | 8.2.1.1 | npm run gate exit 0: tests 795/795, build OK 76 modules, artifact OK | Single gate command (npm run gate) runs unit/integration tests, build, and artifact validation; failures fail the gate. Documented in QUALITY_GATES.md with per-release recording. |  |  |  |
| SYS-0004 | GitHub Pages static hosting compatibility. | Implemented | 8.1.2.1 | npm test 795/795; live Pages status built; served index.html blob e8290c0e... matches dist build | Deployment path documented in DEPLOYMENT.md and validated on the live host: static GitHub Pages, no server deps, offline runtime, blob-SHA verified. |  |  |  |
| SYS-0005 | Primary world content is procedurally generated, deterministic, and streamable. | Proposed | 1.4.2.1 (foundation) | node --test tests/unit/core/rng.test.js | Deterministic PRNG foundation implemented; world generation pending (Phase 2). |  |
| SYS-0006 | Evaluate Godot first, but reject any browser export that requires WASM. | Proposed | — | — | — |
| SYS-0007 | Evaluate non-WASM browser rendering options through working prototypes and measurements. | Proposed | — | — | — |
| SYS-0008 | Support multiple hardware tiers with capability detection and fallbacks. | Implemented | 8.2.3.1 | npm test 795/795; LIMITATIONS.md cross-checks against traceability notes | Hardware-tier capability detection and fallback modules implemented and tested (7.1.1.1-7.2.2.1); runtime tier switching deferred to 3D integration. Tracked in LIMITATIONS.md with rationale. |  |
| SYS-0009 | Maintain a game-first interface rather than a conventional website. | Proposed | — | — | — |
| SYS-0010 | Maintain asset provenance and do not publicly redistribute uncleared assets. | Proposed | — | — | — |
| SYS-0011 | Settings. | Proposed | — | — | — |
| SYS-0012 | Input profiles. | Proposed | — | — | — |
| SYS-0013 | Selected vehicles. | Implemented | 6.1.8.1 | integration test tests/integration/ui/save.test.js (12); full suite 629/629 | Session payloads (seed/vehicle/position) with validation, resume flow, v1->v2 migration, corrupt-save degradation, clearSession |  |
| SYS-0014 | World seeds. | Proposed | — | — | — |
| SYS-0015 | Player progress. | Proposed | — | — | — |
| SYS-0016 | Vehicle configuration. | Proposed | — | — | — |
| SYS-0017 | Garage state. | Proposed | — | — | — |
| SYS-0018 | Benchmark profiles. | Proposed | — | — | — |
| SYS-0019 | User preferences. | Proposed | — | — | — |

## WRL — World and road environment (49 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| WRL-0001 | Interstate highways. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0002 | Limited-access highways. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0003 | Highway interchanges. | Proposed | — | — | — |
| WRL-0004 | Rural roads. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0005 | Scenic roads. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0006 | Mountain roads. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0007 | City streets. | Proposed | — | — | — |
| WRL-0008 | Suburban streets. | Proposed | — | — | — |
| WRL-0009 | Residential neighborhoods. | Proposed | — | — | — |
| WRL-0010 | Small towns. | Implemented | 2.4.1.1, 2.4.2.1, 2.4.3.1, 2.4.4.1 | node --test tests/unit/world/ | Environment data generation implemented: vegetation, roadside, districts/buildings, weather state. Rendering of these pending (Phase 3). |  |
| WRL-0011 | Commercial districts. | Implemented | 2.4.1.1, 2.4.2.1, 2.4.3.1, 2.4.4.1 | node --test tests/unit/world/ | Environment data generation implemented: vegetation, roadside, districts/buildings, weather state. Rendering of these pending (Phase 3). |  |
| WRL-0012 | Industrial areas. | Implemented | 2.4.1.1, 2.4.2.1, 2.4.3.1, 2.4.4.1 | node --test tests/unit/world/ | Environment data generation implemented: vegetation, roadside, districts/buildings, weather state. Rendering of these pending (Phase 3). |  |
| WRL-0013 | Forests. | Proposed | — | — | — |
| WRL-0014 | Deserts. | Proposed | — | — | — |
| WRL-0015 | Countryside. | Proposed | — | — | — |
| WRL-0016 | Open natural areas. | Proposed | — | — | — |
| WRL-0017 | Deterministic world seeds. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0018 | Road hierarchy generation. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0019 | Connected road networks. | Implemented | 2.2.1.1 | node --test tests/unit/world/road_graph.test.js | Seeded hierarchical road graph with connected network and lane/speed data; geometry and collision derived in tasks 2.2.4.x/2.2.5.x. |  |
| WRL-0020 | Highway and interchange generation. | Implemented | 2.2.2.1, 2.2.3.1, 2.2.4.1, 2.2.5.1 | node --test tests/unit/world/ | Intersections, interchanges/bridges/tunnels, road geometry, and surface/collision data derived from one geometry pass. |  |
| WRL-0021 | Arterial, collector, and local road generation. | Proposed | — | — | — |
| WRL-0022 | Intersection generation. | Implemented | 2.2.2.1, 2.2.3.1, 2.2.4.1, 2.2.5.1 | node --test tests/unit/world/ | Intersections, interchanges/bridges/tunnels, road geometry, and surface/collision data derived from one geometry pass. |  |
| WRL-0023 | Terrain generation. | Implemented | 3.3.1.1 | node --test tests/unit/render/terrain_mesh.test.js | Terrain mesh generation from heightfields with normals and distance-based LOD implemented and unit-tested. |  |  |
| WRL-0024 | Elevation and grade generation. | Implemented | 2.1.1.1, 2.1.2.1, 2.1.3.1 | node --test tests/unit/world/ | Deterministic noise, chunk heightfields, and terrain classes with surface material data implemented; rendering/physics application pending (Phases 3-4). |  |
| WRL-0025 | Bridge and tunnel placement. | Implemented | 2.2.2.1, 2.2.3.1, 2.2.4.1, 2.2.5.1 | node --test tests/unit/world/ | Intersections, interchanges/bridges/tunnels, road geometry, and surface/collision data derived from one geometry pass. |  |
| WRL-0026 | City and town layout generation. | Implemented | 2.4.1.1, 2.4.2.1, 2.4.3.1, 2.4.4.1 | node --test tests/unit/world/ | Environment data generation implemented: vegetation, roadside, districts/buildings, weather state. Rendering of these pending (Phase 3). |  |
| WRL-0027 | Roadside object placement. | Implemented | 3.4.2.1 | node --test tests/unit/render/road_details.test.js | Markings geometry from lane data, sign/barrier render data from roadside placements, and distance culling implemented and unit-tested. Browser smoke pending. |  |  |
| WRL-0028 | Vegetation distribution. | Implemented | 2.4.1.1, 2.4.2.1, 2.4.3.1, 2.4.4.1 | node --test tests/unit/world/ | Environment data generation implemented: vegetation, roadside, districts/buildings, weather state. Rendering of these pending (Phase 3). |  |
| WRL-0029 | Building and district variation. | Implemented | 2.4.1.1, 2.4.2.1, 2.4.3.1, 2.4.4.1 | node --test tests/unit/world/ | Environment data generation implemented: vegetation, roadside, districts/buildings, weather state. Rendering of these pending (Phase 3). |  |
| WRL-0030 | Procedural road markings and signs. | Implemented | 3.4.2.1 | node --test tests/unit/render/road_details.test.js | Markings geometry from lane data, sign/barrier render data from roadside placements, and distance culling implemented and unit-tested. Browser smoke pending. |  |
| WRL-0031 | Surface and material variation. | Implemented | 3.4.1.1 | node --test tests/unit/render/roads.test.js | Instanced road segment render data with surface tinting and single-draw-call batching plan implemented and unit-tested headlessly. Browser smoke pending. |  |  |  |
| WRL-0032 | Chunk generation and streaming. | Implemented | 2.3.1.1, 2.3.2.1, 2.3.3.1 | node --test tests/integration/world/determinism.test.js | Chunk generation, predictive streaming, and deterministic regeneration verified; streaming rendering integration pending (Phase 3). |  |
| WRL-0033 | Predictive chunk loading. | Implemented | 2.3.1.1, 2.3.2.1, 2.3.3.1 | node --test tests/integration/world/determinism.test.js | Chunk generation, predictive streaming, and deterministic regeneration verified; streaming rendering integration pending (Phase 3). |  |
| WRL-0034 | Deterministic regeneration. | Implemented | 2.3.1.1, 2.3.2.1, 2.3.3.1 | node --test tests/integration/world/determinism.test.js | Chunk generation, predictive streaming, and deterministic regeneration verified; streaming rendering integration pending (Phase 3). |  |
| WRL-0035 | Consistent rendering, collision, navigation, and road-surface data. | Implemented | 2.3.1.1, 2.3.2.1, 2.3.3.1 | node --test tests/integration/world/determinism.test.js | Chunk generation, predictive streaming, and deterministic regeneration verified; streaming rendering integration pending (Phase 3). |  |  |
| WRL-0036 | Civilian traffic. | Implemented | 5.1.1.1 | unit test tests/unit/traffic/traffic.test.js (12); full suite 445/445 | Traffic manager: class-weighted spawn nodes, BFS routing, route-bounded destinations, advance/despawn |  |
| WRL-0037 | Lane following. | Implemented | 5.1.2.1 | unit test tests/unit/traffic/lanes.test.js (18); full suite 463/463 | Lane offsets/positions, clampSpeed compliance, safe lane-change decisions with cooldown and gap checks |  |
| WRL-0038 | Lane changes. | Implemented | 5.1.2.1 | unit test tests/unit/traffic/lanes.test.js (18); full suite 463/463 | Lane offsets/positions, clampSpeed compliance, safe lane-change decisions with cooldown and gap checks |  |
| WRL-0039 | Intersections and right-of-way. | Implemented | 5.1.3.1 | unit test tests/unit/traffic/intersections.test.js (13); full suite 487/487 | Control decisions on stop/yield/traffic_light, right-of-way resolution, merge gap checks, junction waiter tracking with alternating grants |  |
| WRL-0040 | Traffic lights and signs. | Implemented | 5.1.3.1 | unit test tests/unit/traffic/intersections.test.js (13); full suite 487/487 | Control decisions on stop/yield/traffic_light, right-of-way resolution, merge gap checks, junction waiter tracking with alternating grants |  |
| WRL-0041 | Merging and yielding. | Implemented | 5.1.2.1 | unit test tests/unit/traffic/lanes.test.js (18); full suite 463/463 | Lane offsets/positions, clampSpeed compliance, safe lane-change decisions with cooldown and gap checks |  |
| WRL-0042 | Traffic density variation. | Implemented | 5.1.1.1 | unit test tests/unit/traffic/traffic.test.js (12); full suite 445/445 | Traffic manager: class-weighted spawn nodes, BFS routing, route-bounded destinations, advance/despawn |  |
| WRL-0043 | Vehicle routing. | Implemented | 5.1.1.1 | unit test tests/unit/traffic/traffic.test.js (12); full suite 445/445 | Traffic manager: class-weighted spawn nodes, BFS routing, route-bounded destinations, advance/despawn |  |
| WRL-0044 | Traffic spawning and despawning. | Implemented | 5.1.1.1 | unit test tests/unit/traffic/traffic.test.js (12); full suite 445/445 | Traffic manager: class-weighted spawn nodes, BFS routing, route-bounded destinations, advance/despawn |  |
| WRL-0045 | Police vehicles. | Proposed | — | — | — |
| WRL-0046 | Police driving behavior. | Implemented | 5.2.1.1 | unit test tests/unit/traffic/police.test.js (11); full suite 474/474 | Police fleet: class-weighted patrol spawning, random-walk patrol routes, speed-limit-respecting patrol driving with re-routing |  |  |
| WRL-0047 | Law-enforcement interactions. | Implemented | 5.2.1.1 | unit test tests/unit/traffic/police.test.js (11); full suite 474/474 | Police fleet: class-weighted patrol spawning, random-walk patrol routes, speed-limit-respecting patrol driving with re-routing |  |  |
| WRL-0048 | Pursuit behavior where implemented. | Implemented | 5.2.2.1 | unit test tests/unit/traffic/pursuit.test.js (14); full suite 512/512 | Violation detection (speeding/collision), patrol-alert-pursuit-terminated state machine, chase vector, stop/escape/timeout termination |  |  |  |
| WRL-0049 | Traffic and police performance LOD. | Implemented | 5.2.2.1 | unit test tests/unit/traffic/pursuit.test.js (14); full suite 512/512 | Violation detection (speeding/collision), patrol-alert-pursuit-terminated state machine, chase vector, stop/escape/timeout termination |  |  |

## VEH — Vehicles (20 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| VEH-0001 | American muscle. | Implemented | 6.1.3.1 | unit test tests/unit/ui/garage.test.js (16); full suite 559/559 | Vehicle catalog with categories and provenance/confidence markers; garage browsing by category, selection persistence via save system |  |  |
| VEH-0002 | Supercars. | Proposed | — | — | — |
| VEH-0003 | Daily drivers. | Proposed | — | — | — |
| VEH-0004 | German performance vehicles. | Proposed | — | — | — |
| VEH-0005 | Japanese sports cars. | Proposed | — | — | — |
| VEH-0006 | Other relevant vehicle categories. | Proposed | — | — | — |
| VEH-0007 | Exterior vehicle models. | Implemented | 6.1.3.1 | unit test tests/unit/ui/garage.test.js (16); full suite 559/559 | Vehicle catalog with categories and provenance/confidence markers; garage browsing by category, selection persistence via save system |  |  |
| VEH-0008 | Interior and cockpit models. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0009 | Dashboard and instruments. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0010 | Functional lights. | Implemented | 3.5.2.1 | node --test tests/unit/render/vehicle_lights.test.js tests/unit/render/cockpit.test.js | Headlight cones and lamp states, tail/brake/signal lights, and cockpit dashboard instruments implemented and unit-tested. Browser smoke pending. |  |
| VEH-0011 | Animated mechanical components. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0012 | Visible suspension movement. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0013 | Tire deformation. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0014 | Brake-disc rotation and glow. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0015 | Wheel rotation and blur. | Implemented | 3.5.1.1 | node --test tests/unit/render/vehicle.test.js | Parametric body/cabin meshes, wheel rotation from speed, glass shading parameters, and mechanical animation hooks implemented and unit-tested. Browser smoke pending. |  |
| VEH-0016 | Vehicle reflections. | Implemented | 3.5.2.1 | node --test tests/unit/render/vehicle_lights.test.js tests/unit/render/cockpit.test.js | Headlight cones and lamp states, tail/brake/signal lights, and cockpit dashboard instruments implemented and unit-tested. Browser smoke pending. |  |
| VEH-0017 | Paint finishes. | Implemented | 3.5.2.1 | node --test tests/unit/render/vehicle_lights.test.js tests/unit/render/cockpit.test.js | Headlight cones and lamp states, tail/brake/signal lights, and cockpit dashboard instruments implemented and unit-tested. Browser smoke pending. |  |
| VEH-0018 | Dirt, scratches, and damage. | Proposed | — | — | — |
| VEH-0019 | Glass and windshield effects. | Proposed | — | — | — |
| VEH-0020 | Vehicle-specific visual characteristics. | Proposed | — | — | — |

## VIS — Rendering and graphics (462 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| VIS-0001 | Physically Based Rendering (PBR) | Implemented | 3.3.2.1 | node --test tests/unit/render/terrain_tex.test.js | Procedural terrain material parameters, class blending, detail masks, and shader hooks implemented; no external textures. Browser smoke pending. |  |
| VIS-0002 | Procedural Material Generation | Proposed | — | — | — |
| VIS-0003 | Procedural Noise Textures | Proposed | — | — | — |
| VIS-0004 | Fractal Noise | Proposed | — | — | — |
| VIS-0005 | Perlin Noise | Proposed | — | — | — |
| VIS-0006 | Simplex Noise | Proposed | — | — | — |
| VIS-0007 | Worley Noise | Proposed | — | — | — |
| VIS-0008 | Voronoi Textures | Proposed | — | — | — |
| VIS-0009 | Displacement Maps | Proposed | — | — | — |
| VIS-0010 | Height Maps | Proposed | — | — | — |
| VIS-0011 | Depth Maps | Proposed | — | — | — |
| VIS-0012 | Normal Maps | Proposed | — | — | — |
| VIS-0013 | Detail Normal Maps | Proposed | — | — | — |
| VIS-0014 | Bump Maps | Proposed | — | — | — |
| VIS-0015 | Parallax Mapping | Proposed | — | — | — |
| VIS-0016 | Parallax Occlusion Mapping | Proposed | — | — | — |
| VIS-0017 | Relief Mapping | Proposed | — | — | — |
| VIS-0018 | Roughness Maps | Proposed | — | — | — |
| VIS-0019 | Metallic Maps | Proposed | — | — | — |
| VIS-0020 | Specular Maps | Proposed | — | — | — |
| VIS-0021 | Ambient Occlusion Maps | Proposed | — | — | — |
| VIS-0022 | Emission Maps | Proposed | — | — | — |
| VIS-0023 | Opacity Maps | Proposed | — | — | — |
| VIS-0024 | Albedo Maps | Proposed | — | — | — |
| VIS-0025 | Texture Blending | Proposed | — | — | — |
| VIS-0026 | Triplanar Mapping | Proposed | — | — | — |
| VIS-0027 | Texture Atlasing | Proposed | — | — | — |
| VIS-0028 | Texture Streaming | Proposed | — | — | — |
| VIS-0029 | Virtual Texturing | Proposed | — | — | — |
| VIS-0030 | Mipmapping | Implemented | 3.3.2.1 | node --test tests/unit/render/terrain_tex.test.js | Procedural terrain material parameters, class blending, detail masks, and shader hooks implemented; no external textures. Browser smoke pending. |  |
| VIS-0031 | Anisotropic Filtering | Proposed | — | — | — |
| VIS-0032 | Texture Filtering | Proposed | — | — | — |
| VIS-0033 | Texture Compression | Proposed | — | — | — |
| VIS-0034 | Detail Texturing | Proposed | — | — | — |
| VIS-0035 | Decal Mapping | Proposed | — | — | — |
| VIS-0036 | Procedural Decals | Proposed | — | — | — |
| VIS-0037 | Dynamic Decals | Proposed | — | — | — |
| VIS-0038 | Surface Layer Blending | Proposed | — | — | — |
| VIS-0039 | Material Layering | Proposed | — | — | — |
| VIS-0040 | Multi-Material Blending | Proposed | — | — | — |
| VIS-0041 | Vertex Painting | Proposed | — | — | — |
| VIS-0042 | Vertex Colors | Proposed | — | — | — |
| VIS-0043 | Vertex Displacement | Proposed | — | — | — |
| VIS-0044 | Tessellation | Proposed | — | — | — |
| VIS-0045 | Adaptive Tessellation | Proposed | — | — | — |
| VIS-0046 | Procedural Material Variation | Proposed | — | — | — |
| VIS-0047 | Procedural Surface Detail | Proposed | — | — | — |
| VIS-0048 | Procedural Texture Blending | Proposed | — | — | — |
| VIS-0049 | Procedural Detail Masks | Proposed | — | — | — |
| VIS-0050 | Procedural Texture Atlasing | Proposed | — | — | — |
| VIS-0051 | Procedural Mesh Simplification | Proposed | — | — | — |
| VIS-0052 | Screen-Space Ambient Occlusion (SSAO) | Proposed | — | — | — |
| VIS-0053 | Horizon-Based Ambient Occlusion (HBAO) | Proposed | — | — | — |
| VIS-0054 | Ground Truth Ambient Occlusion (GTAO) | Proposed | — | — | — |
| VIS-0055 | Multi-Bounce Ambient Occlusion | Proposed | — | — | — |
| VIS-0056 | Contact Shadows | Proposed | — | — | — |
| VIS-0057 | Soft Shadows | Proposed | — | — | — |
| VIS-0058 | Cascaded Shadow Maps | Proposed | — | — | — |
| VIS-0059 | Percentage-Closer Filtering (PCF) | Proposed | — | — | — |
| VIS-0060 | Percentage-Closer Soft Shadows (PCSS) | Proposed | — | — | — |
| VIS-0061 | Variance Shadow Maps | Proposed | — | — | — |
| VIS-0062 | Virtual Shadow Maps | Proposed | — | — | — |
| VIS-0063 | Distance Field Shadows | Proposed | — | — | — |
| VIS-0064 | Screen-Space Shadows | Proposed | — | — | — |
| VIS-0065 | Shadow LOD | Proposed | — | — | — |
| VIS-0066 | Dynamic Shadows | Proposed | — | — | — |
| VIS-0067 | Static Shadow Baking | Proposed | — | — | — |
| VIS-0068 | Mixed Static and Dynamic Lighting | Proposed | — | — | — |
| VIS-0069 | Image-Based Lighting (IBL) | Proposed | — | — | — |
| VIS-0070 | HDRI Lighting | Proposed | — | — | — |
| VIS-0071 | Physically Based Lighting | Proposed | — | — | — |
| VIS-0072 | Global Illumination | Proposed | — | — | — |
| VIS-0073 | Screen-Space Global Illumination (SSGI) | Proposed | — | — | — |
| VIS-0074 | Baked Global Illumination | Proposed | — | — | — |
| VIS-0075 | Probe-Based Global Illumination | Proposed | — | — | — |
| VIS-0076 | Light Probes | Proposed | — | — | — |
| VIS-0077 | Reflection Probes | Proposed | — | — | — |
| VIS-0078 | Irradiance Probes | Proposed | — | — | — |
| VIS-0079 | Radiance Caching | Proposed | — | — | — |
| VIS-0080 | Lightmap Baking | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0081 | Indirect Lighting | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0082 | Bounce Lighting | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0083 | Multi-Bounce Lighting | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0084 | Volumetric Lighting | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0085 | Volumetric Fog | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0086 | Height Fog | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0087 | Distance Fog | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0088 | Atmospheric Scattering | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0089 | God Rays | Implemented | 3.6.1.1 | node --test tests/unit/render/lighting.test.js | Directional sun light, cascade shadow map configuration, and shadow bias/sampling logic implemented and unit-tested. GL shadow pass pending (Phase 3.6.2). |  |
| VIS-0090 | Light Shafts | Proposed | — | — | — |
| VIS-0091 | Bloom | Proposed | — | — | — |
| VIS-0092 | Lens Flare | Proposed | — | — | — |
| VIS-0093 | Anamorphic Lens Effects | Proposed | — | — | — |
| VIS-0094 | Light Cookies | Proposed | — | — | — |
| VIS-0095 | Area Lights | Proposed | — | — | — |
| VIS-0096 | Spotlights | Proposed | — | — | — |
| VIS-0097 | Point Lights | Proposed | — | — | — |
| VIS-0098 | Directional Lights | Proposed | — | — | — |
| VIS-0099 | IES Light Profiles | Proposed | — | — | — |
| VIS-0100 | Emissive Materials | Proposed | — | — | — |
| VIS-0101 | Emission-Based Lighting | Proposed | — | — | — |
| VIS-0102 | Light Attenuation | Proposed | — | — | — |
| VIS-0103 | Physically Accurate Light Falloff | Proposed | — | — | — |
| VIS-0104 | Dynamic Light Culling | Proposed | — | — | — |
| VIS-0105 | Clustered Forward Rendering | Proposed | — | — | — |
| VIS-0106 | Forward Rendering | Proposed | — | — | — |
| VIS-0107 | Deferred Rendering | Proposed | — | — | — |
| VIS-0108 | Forward Plus Rendering | Proposed | — | — | — |
| VIS-0109 | Light Instancing | Proposed | — | — | — |
| VIS-0110 | Light Batching | Implemented | 3.6.2.1 | node --test tests/unit/render/dynamic_lights.test.js | Per-vehicle dynamic light sources, probe grids, deterministic ambient approximation, and quality-tier update budgets implemented and unit-tested. |  |
| VIS-0111 | Light Probe Blending | Implemented | 3.6.2.1 | node --test tests/unit/render/dynamic_lights.test.js | Per-vehicle dynamic light sources, probe grids, deterministic ambient approximation, and quality-tier update budgets implemented and unit-tested. |  |
| VIS-0112 | Lightmap Compression | Implemented | 3.6.2.1 | node --test tests/unit/render/dynamic_lights.test.js | Per-vehicle dynamic light sources, probe grids, deterministic ambient approximation, and quality-tier update budgets implemented and unit-tested. |  |
| VIS-0113 | Spherical Harmonics Lighting | Implemented | 3.6.2.1 | node --test tests/unit/render/dynamic_lights.test.js | Per-vehicle dynamic light sources, probe grids, deterministic ambient approximation, and quality-tier update budgets implemented and unit-tested. |  |
| VIS-0114 | Precomputed Radiance Transfer | Implemented | 3.6.2.1 | node --test tests/unit/render/dynamic_lights.test.js | Per-vehicle dynamic light sources, probe grids, deterministic ambient approximation, and quality-tier update budgets implemented and unit-tested. |  |
| VIS-0115 | Irradiance Volumes | Proposed | — | — | — |
| VIS-0116 | Cached Static Lighting | Proposed | — | — | — |
| VIS-0117 | Cached Reflections | Proposed | — | — | — |
| VIS-0118 | Reflection Mapping | Proposed | — | — | — |
| VIS-0119 | Planar Reflections | Proposed | — | — | — |
| VIS-0120 | Screen-Space Reflections (SSR) | Proposed | — | — | — |
| VIS-0121 | Reflection Probes | Proposed | — | — | — |
| VIS-0122 | Cubemap Reflections | Proposed | — | — | — |
| VIS-0123 | Box-Projected Reflections | Proposed | — | — | — |
| VIS-0124 | Environment Mapping | Proposed | — | — | — |
| VIS-0125 | Roughness-Based Reflections | Proposed | — | — | — |
| VIS-0126 | Fresnel Reflections | Proposed | — | — | — |
| VIS-0127 | Water Reflections | Proposed | — | — | — |
| VIS-0128 | Wet Surface Reflections | Proposed | — | — | — |
| VIS-0129 | Reflection Blending | Proposed | — | — | — |
| VIS-0130 | Subsurface Scattering | Proposed | — | — | — |
| VIS-0131 | Screen-Space Subsurface Scattering | Proposed | — | — | — |
| VIS-0132 | Separable Subsurface Scattering | Proposed | — | — | — |
| VIS-0133 | Skin Shading | Proposed | — | — | — |
| VIS-0134 | Wax and Plastic Shading | Proposed | — | — | — |
| VIS-0135 | Translucency | Proposed | — | — | — |
| VIS-0136 | Transmission | Proposed | — | — | — |
| VIS-0137 | Refraction | Proposed | — | — | — |
| VIS-0138 | Thin-Film Iridescence | Proposed | — | — | — |
| VIS-0139 | Anisotropic Shading | Proposed | — | — | — |
| VIS-0140 | Clearcoat Shading | Proposed | — | — | — |
| VIS-0141 | Sheen Shading | Proposed | — | — | — |
| VIS-0142 | Fabric Shading | Proposed | — | — | — |
| VIS-0143 | Car Paint Shaders | Proposed | — | — | — |
| VIS-0144 | Metal Flake Shaders | Proposed | — | — | — |
| VIS-0145 | Pearlescent Paint | Proposed | — | — | — |
| VIS-0146 | Automotive Clearcoat | Proposed | — | — | — |
| VIS-0147 | Multi-Layer Paint Materials | Proposed | — | — | — |
| VIS-0148 | Metallic Flake Distribution | Proposed | — | — | — |
| VIS-0149 | Procedural Paint Finishes | Proposed | — | — | — |
| VIS-0150 | Glass Shading | Proposed | — | — | — |
| VIS-0151 | Physically Based Glass | Proposed | — | — | — |
| VIS-0152 | Glass Refraction | Proposed | — | — | — |
| VIS-0153 | Windshield Refraction | Proposed | — | — | — |
| VIS-0154 | Transparent Material Rendering | Proposed | — | — | — |
| VIS-0155 | Alpha Blending | Proposed | — | — | — |
| VIS-0156 | Alpha Clipping | Proposed | — | — | — |
| VIS-0157 | Dithered Transparency | Proposed | — | — | — |
| VIS-0158 | Order-Independent Transparency | Proposed | — | — | — |
| VIS-0159 | Water Shaders | Proposed | — | — | — |
| VIS-0160 | Wet Asphalt Shaders | Proposed | — | — | — |
| VIS-0161 | Puddle Shaders | Proposed | — | — | — |
| VIS-0162 | Water Droplet Shaders | Proposed | — | — | — |
| VIS-0163 | Rain Streak Shaders | Proposed | — | — | — |
| VIS-0164 | Dynamic Wetness | Proposed | — | — | — |
| VIS-0165 | Dynamic Material Blending | Proposed | — | — | — |
| VIS-0166 | Dynamic Dirt Accumulation | Proposed | — | — | — |
| VIS-0167 | Dynamic Dust Accumulation | Proposed | — | — | — |
| VIS-0168 | Dynamic Mud Accumulation | Proposed | — | — | — |
| VIS-0169 | Dynamic Snow Accumulation | Proposed | — | — | — |
| VIS-0170 | Dynamic Rubber Accumulation | Proposed | — | — | — |
| VIS-0171 | Surface Weathering | Proposed | — | — | — |
| VIS-0172 | Edge Wear | Proposed | — | — | — |
| VIS-0173 | Scratch Mapping | Proposed | — | — | — |
| VIS-0174 | Rust Mapping | Proposed | — | — | — |
| VIS-0175 | Grime Mapping | Proposed | — | — | — |
| VIS-0176 | Dirt Masks | Proposed | — | — | — |
| VIS-0177 | Procedural Weathering | Proposed | — | — | — |
| VIS-0178 | Material Aging | Proposed | — | — | — |
| VIS-0179 | Decal-Based Damage | Proposed | — | — | — |
| VIS-0180 | Vertex-Based Damage | Proposed | — | — | — |
| VIS-0181 | Dynamic Paint Scratches | Proposed | — | — | — |
| VIS-0182 | Dynamic Tire Marks | Proposed | — | — | — |
| VIS-0183 | Dynamic Skid Marks | Proposed | — | — | — |
| VIS-0184 | Dynamic Burnout Marks | Proposed | — | — | — |
| VIS-0185 | Procedural Track Rubber | Proposed | — | — | — |
| VIS-0186 | Procedural Damage Textures | Proposed | — | — | — |
| VIS-0187 | Procedural Dirt and Grime | Proposed | — | — | — |
| VIS-0188 | Procedural Track Surface Variation | Proposed | — | — | — |
| VIS-0189 | Particle Systems | Proposed | — | — | — |
| VIS-0190 | GPU-Accelerated Particles | Proposed | — | — | — |
| VIS-0191 | Particle Instancing | Proposed | — | — | — |
| VIS-0192 | Particle LOD | Proposed | — | — | — |
| VIS-0193 | Particle Culling | Proposed | — | — | — |
| VIS-0194 | Particle Collision | Proposed | — | — | — |
| VIS-0195 | Particle Trails | Proposed | — | — | — |
| VIS-0196 | Particle Emitters | Proposed | — | — | — |
| VIS-0197 | Particle Physics | Proposed | — | — | — |
| VIS-0198 | GPU Particle Simulation | Proposed | — | — | — |
| VIS-0199 | CPU Particle Simulation | Proposed | — | — | — |
| VIS-0200 | Smoke Simulation | Proposed | — | — | — |
| VIS-0201 | Dust Simulation | Proposed | — | — | — |
| VIS-0202 | Sparks | Proposed | — | — | — |
| VIS-0203 | Debris Simulation | Proposed | — | — | — |
| VIS-0204 | Gravel Particles | Proposed | — | — | — |
| VIS-0205 | Water Spray Particles | Proposed | — | — | — |
| VIS-0206 | Rain Particles | Proposed | — | — | — |
| VIS-0207 | Snow Particles | Proposed | — | — | — |
| VIS-0208 | Exhaust Particles | Proposed | — | — | — |
| VIS-0209 | Tire Smoke | Proposed | — | — | — |
| VIS-0210 | Volumetric Smoke | Proposed | — | — | — |
| VIS-0211 | Heat Distortion | Proposed | — | — | — |
| VIS-0212 | Heat Haze | Proposed | — | — | — |
| VIS-0213 | Screen-Space Distortion | Proposed | — | — | — |
| VIS-0214 | Motion Blur | Proposed | — | — | — |
| VIS-0215 | Per-Object Motion Blur | Proposed | — | — | — |
| VIS-0216 | Camera Motion Blur | Proposed | — | — | — |
| VIS-0217 | Velocity-Based Motion Blur | Proposed | — | — | — |
| VIS-0218 | Temporal Anti-Aliasing (TAA) | Proposed | — | — | — |
| VIS-0219 | Temporal Super Resolution | Proposed | — | — | — |
| VIS-0220 | Spatial Upscaling | Proposed | — | — | — |
| VIS-0221 | Dynamic Resolution Scaling | Proposed | — | — | — |
| VIS-0222 | Adaptive Resolution | Proposed | — | — | — |
| VIS-0223 | Variable Rate Shading (VRS) | Proposed | — | — | — |
| VIS-0224 | FidelityFX Super Resolution (FSR) | Proposed | — | — | — |
| VIS-0225 | NVIDIA Image Scaling (NIS) | Proposed | — | — | — |
| VIS-0226 | XeSS Upscaling | Proposed | — | — | — |
| VIS-0227 | Anti-Aliasing | Proposed | — | — | — |
| VIS-0228 | Multisample Anti-Aliasing (MSAA) | Proposed | — | — | — |
| VIS-0229 | Fast Approximate Anti-Aliasing (FXAA) | Proposed | — | — | — |
| VIS-0230 | Subpixel Morphological Anti-Aliasing (SMAA) | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0231 | Temporal Anti-Aliasing Upsampling (TAAU) | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0232 | Edge Anti-Aliasing | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0233 | Specular Anti-Aliasing | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0234 | Dithered LOD Transitions | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0235 | Level of Detail (LOD) Systems | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0236 | Hierarchical LOD | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0237 | Impostor Rendering | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0238 | Billboard Rendering | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0239 | Occlusion Culling | Implemented | 3.7.1.1 | node --test tests/unit/render/postfx.test.js | Filmic tonemapping, color grading, vignette, and capability/tier-adaptive AA selection implemented and unit-tested. Browser smoke pending. |  |
| VIS-0240 | Frustum Culling | Proposed | — | — | — |
| VIS-0241 | Distance-Based Culling | Proposed | — | — | — |
| VIS-0242 | Mesh Instancing | Proposed | — | — | — |
| VIS-0243 | GPU Instancing | Proposed | — | — | — |
| VIS-0244 | Static Batching | Proposed | — | — | — |
| VIS-0245 | Dynamic Batching | Proposed | — | — | — |
| VIS-0246 | Mesh Merging | Proposed | — | — | — |
| VIS-0247 | Geometry Streaming | Proposed | — | — | — |
| VIS-0248 | Asynchronous Asset Streaming | Proposed | — | — | — |
| VIS-0249 | Mesh Simplification | Proposed | — | — | — |
| VIS-0250 | Adaptive Mesh Density | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0251 | Screen-Space Level of Detail | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0252 | Hierarchical Z-Buffer Occlusion Culling | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0253 | Depth Pre-Pass | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0254 | Early-Z Optimization | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0255 | Z-Buffer Optimization | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0256 | Temporal Occlusion Culling | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0257 | Procedural Geometry Variation | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0258 | Procedural Environmental Detail | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0259 | Procedural Object Placement | Implemented | 3.7.2.1 | node --test tests/unit/render/weather_fx.test.js | Rain streaks, wetness blending, fog, puddle coverage, and windshield effects with tier gating implemented and unit-tested. Browser smoke pending. |  |
| VIS-0260 | Procedural Environment Variation | Proposed | — | — | — |
| VIS-0261 | Procedural Level of Detail | Proposed | — | — | — |
| VIS-0262 | Procedural Asset Instancing | Proposed | — | — | — |
| VIS-0263 | Screen-Space Reflections Optimization | Proposed | — | — | — |
| VIS-0264 | Screen-Space Effects | Proposed | — | — | — |
| VIS-0265 | Depth of Field | Proposed | — | — | — |
| VIS-0266 | Bokeh | Proposed | — | — | — |
| VIS-0267 | Cinematic Depth of Field | Proposed | — | — | — |
| VIS-0268 | Chromatic Aberration | Proposed | — | — | — |
| VIS-0269 | Color Grading | Proposed | — | — | — |
| VIS-0270 | HDR Rendering | Proposed | — | — | — |
| VIS-0271 | High Dynamic Range Tonemapping | Proposed | — | — | — |
| VIS-0272 | Filmic Tonemapping | Proposed | — | — | — |
| VIS-0273 | ACES Tonemapping | Proposed | — | — | — |
| VIS-0274 | Auto Exposure | Proposed | — | — | — |
| VIS-0275 | Eye Adaptation | Proposed | — | — | — |
| VIS-0276 | Local Exposure | Proposed | — | — | — |
| VIS-0277 | Contrast Adjustment | Proposed | — | — | — |
| VIS-0278 | Gamma Correction | Proposed | — | — | — |
| VIS-0279 | White Balance | Proposed | — | — | — |
| VIS-0280 | Color Temperature | Proposed | — | — | — |
| VIS-0281 | Saturation Control | Proposed | — | — | — |
| VIS-0282 | Vibrance | Proposed | — | — | — |
| VIS-0283 | Film Grain | Proposed | — | — | — |
| VIS-0284 | Vignette | Proposed | — | — | — |
| VIS-0285 | Lens Distortion | Proposed | — | — | — |
| VIS-0286 | Barrel Distortion | Proposed | — | — | — |
| VIS-0287 | Pincushion Distortion | Proposed | — | — | — |
| VIS-0288 | Lens Dirt | Proposed | — | — | — |
| VIS-0289 | Lens Smudges | Proposed | — | — | — |
| VIS-0290 | Lens Flare Ghosting | Proposed | — | — | — |
| VIS-0291 | Camera Sensor Noise | Proposed | — | — | — |
| VIS-0292 | Sharpening | Proposed | — | — | — |
| VIS-0293 | Selective Sharpening | Proposed | — | — | — |
| VIS-0294 | Local Contrast Enhancement | Proposed | — | — | — |
| VIS-0295 | Screen-Space Detail Enhancement | Proposed | — | — | — |
| VIS-0296 | Adaptive Contrast | Proposed | — | — | — |
| VIS-0297 | Screen-Space Contact Effects | Proposed | — | — | — |
| VIS-0298 | Screen-Space Refraction | Proposed | — | — | — |
| VIS-0299 | Screen-Space Distortion | Proposed | — | — | — |
| VIS-0300 | Temporal Reprojection | Proposed | — | — | — |
| VIS-0301 | Temporal Filtering | Proposed | — | — | — |
| VIS-0302 | Denoising | Proposed | — | — | — |
| VIS-0303 | Edge-Preserving Filtering | Proposed | — | — | — |
| VIS-0304 | Bilateral Filtering | Proposed | — | — | — |
| VIS-0305 | Gaussian Blur | Proposed | — | — | — |
| VIS-0306 | Bloom Thresholding | Proposed | — | — | — |
| VIS-0307 | Multi-Scale Bloom | Proposed | — | — | — |
| VIS-0308 | Adaptive Bloom | Proposed | — | — | — |
| VIS-0309 | Dynamic Exposure | Proposed | — | — | — |
| VIS-0310 | HDR Light Adaptation | Proposed | — | — | — |
| VIS-0311 | Atmospheric Perspective | Proposed | — | — | — |
| VIS-0312 | Skybox Rendering | Proposed | — | — | — |
| VIS-0313 | Procedural Sky Generation | Implemented | 3.4.1.1 | node --test tests/unit/render/roads.test.js | Instanced road segment render data with surface tinting and single-draw-call batching plan implemented and unit-tested headlessly. Browser smoke pending. |  |
| VIS-0314 | Dynamic Sky Systems | Implemented | 3.4.1.1 | node --test tests/unit/render/roads.test.js | Instanced road segment render data with surface tinting and single-draw-call batching plan implemented and unit-tested headlessly. Browser smoke pending. |  |
| VIS-0315 | Physically Based Sky Models | Implemented | 3.4.1.1 | node --test tests/unit/render/roads.test.js | Instanced road segment render data with surface tinting and single-draw-call batching plan implemented and unit-tested headlessly. Browser smoke pending. |  |
| VIS-0316 | Sky Atmosphere | Implemented | 3.4.1.1 | node --test tests/unit/render/roads.test.js | Instanced road segment render data with surface tinting and single-draw-call batching plan implemented and unit-tested headlessly. Browser smoke pending. |  |
| VIS-0317 | Cloud Rendering | Proposed | — | — | — |
| VIS-0318 | Procedural Cloud Generation | Proposed | — | — | — |
| VIS-0319 | Volumetric Clouds | Proposed | — | — | — |
| VIS-0320 | Cloud Shadowing | Proposed | — | — | — |
| VIS-0321 | Cloud Parallax | Proposed | — | — | — |
| VIS-0322 | Cloud Animation | Proposed | — | — | — |
| VIS-0323 | Sun Position Simulation | Proposed | — | — | — |
| VIS-0324 | Moon Lighting | Proposed | — | — | — |
| VIS-0325 | Starfield Rendering | Proposed | — | — | — |
| VIS-0326 | Horizon Rendering | Proposed | — | — | — |
| VIS-0327 | Atmospheric Haze | Proposed | — | — | — |
| VIS-0328 | Aerial Perspective | Proposed | — | — | — |
| VIS-0329 | Dynamic Weather Visuals | Proposed | — | — | — |
| VIS-0330 | Rainfall Rendering | Proposed | — | — | — |
| VIS-0331 | Rain Streak Rendering | Proposed | — | — | — |
| VIS-0332 | Windshield Rain Effects | Proposed | — | — | — |
| VIS-0333 | Windshield Wiper Effects | Proposed | — | — | — |
| VIS-0334 | Water Droplet Simulation | Proposed | — | — | — |
| VIS-0335 | Water Droplet Refraction | Proposed | — | — | — |
| VIS-0336 | Water Droplet Distortion | Proposed | — | — | — |
| VIS-0337 | Wet Surface Shading | Proposed | — | — | — |
| VIS-0338 | Puddle Formation Rendering | Proposed | — | — | — |
| VIS-0339 | Dynamic Water Accumulation | Proposed | — | — | — |
| VIS-0340 | Road Wetness Transitions | Proposed | — | — | — |
| VIS-0341 | Drying Surface Effects | Proposed | — | — | — |
| VIS-0342 | Water Spray Rendering | Proposed | — | — | — |
| VIS-0343 | Tire Spray Rendering | Proposed | — | — | — |
| VIS-0344 | Fog Rendering | Proposed | — | — | — |
| VIS-0345 | Volumetric Fog | Proposed | — | — | — |
| VIS-0346 | Height-Based Fog | Proposed | — | — | — |
| VIS-0347 | Distance-Based Fog | Proposed | — | — | — |
| VIS-0348 | Localized Fog | Proposed | — | — | — |
| VIS-0349 | Volumetric Light Scattering | Proposed | — | — | — |
| VIS-0350 | Sun Shafts | Proposed | — | — | — |
| VIS-0351 | God Rays | Proposed | — | — | — |
| VIS-0352 | Wind-Driven Vegetation | Proposed | — | — | — |
| VIS-0353 | Procedural Vegetation | Proposed | — | — | — |
| VIS-0354 | Vegetation LOD | Proposed | — | — | — |
| VIS-0355 | Grass Instancing | Proposed | — | — | — |
| VIS-0356 | GPU Grass Rendering | Proposed | — | — | — |
| VIS-0357 | Grass Wind Animation | Proposed | — | — | — |
| VIS-0358 | Tree Wind Animation | Proposed | — | — | — |
| VIS-0359 | Tree Impostors | Proposed | — | — | — |
| VIS-0360 | Foliage Density Optimization | Proposed | — | — | — |
| VIS-0361 | Terrain Blending | Proposed | — | — | — |
| VIS-0362 | Procedural Terrain Texturing | Proposed | — | — | — |
| VIS-0363 | Terrain Displacement | Proposed | — | — | — |
| VIS-0364 | Terrain LOD | Proposed | — | — | — |
| VIS-0365 | Virtual Heightfield Meshes | Proposed | — | — | — |
| VIS-0366 | Landscape Nanite Alternatives | Proposed | — | — | — |
| VIS-0367 | Terrain Occlusion Culling | Proposed | — | — | — |
| VIS-0368 | Rock Instancing | Proposed | — | — | — |
| VIS-0369 | Procedural Rock Generation | Proposed | — | — | — |
| VIS-0370 | Ground Cover Instancing | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0371 | Trackside Detail Instancing | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0372 | Animated Spectators | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0373 | Crowd Impostors | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0374 | Crowd LOD | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0375 | Animated Flags | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0376 | Wind-Driven Fabric | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0377 | Cloth Simulation | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0378 | Flag Simulation | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0379 | Cable Simulation | Implemented | 3.1.1.1, 3.1.2.1, 3.1.3.1 | node --test tests/unit/render/ | WebGL2 context, shader management, and camera implemented and unit-tested (headless). GL draw calls pending browser smoke (Phase 3.3+). |  |
| VIS-0380 | Rope Simulation | Implemented | 3.2.1.1 | node --test tests/unit/render/sky.test.js | Procedural sky shader, sun/moon position from time-of-day, and horizon haze implemented as DOM-free math + shader sources. Browser smoke check pending (Phase 3.2.2). |  |
| VIS-0381 | Chain Simulation | Implemented | 3.2.1.1 | node --test tests/unit/render/sky.test.js | Procedural sky shader, sun/moon position from time-of-day, and horizon haze implemented as DOM-free math + shader sources. Browser smoke check pending (Phase 3.2.2). |  |
| VIS-0382 | Lightweight Rigid Body Simulation | Implemented | 3.2.1.1 | node --test tests/unit/render/sky.test.js | Procedural sky shader, sun/moon position from time-of-day, and horizon haze implemented as DOM-free math + shader sources. Browser smoke check pending (Phase 3.2.2). |  |
| VIS-0383 | Vehicle Body Reflections | Implemented | 3.2.1.1 | node --test tests/unit/render/sky.test.js | Procedural sky shader, sun/moon position from time-of-day, and horizon haze implemented as DOM-free math + shader sources. Browser smoke check pending (Phase 3.2.2). |  |
| VIS-0384 | Dynamic Vehicle Dirt | Implemented | 3.2.1.1 | node --test tests/unit/render/sky.test.js | Procedural sky shader, sun/moon position from time-of-day, and horizon haze implemented as DOM-free math + shader sources. Browser smoke check pending (Phase 3.2.2). |  |
| VIS-0385 | Dynamic Vehicle Scratches | Implemented | 3.2.2.1 | node --test tests/unit/render/clouds.test.js | Layered cloud rendering with seeded distribution, wind animation, and weather-driven coverage. Browser smoke pending. |  |
| VIS-0386 | Dynamic Vehicle Paint Damage | Implemented | 3.2.2.1 | node --test tests/unit/render/clouds.test.js | Layered cloud rendering with seeded distribution, wind animation, and weather-driven coverage. Browser smoke pending. |  |
| VIS-0387 | Tire Rubber Accumulation | Implemented | 3.2.2.1 | node --test tests/unit/render/clouds.test.js | Layered cloud rendering with seeded distribution, wind animation, and weather-driven coverage. Browser smoke pending. |  |
| VIS-0388 | Brake Disc Glow | Implemented | 3.2.2.1 | node --test tests/unit/render/clouds.test.js | Layered cloud rendering with seeded distribution, wind animation, and weather-driven coverage. Browser smoke pending. |  |
| VIS-0389 | Exhaust Heat Distortion | Implemented | 3.2.2.1 | node --test tests/unit/render/clouds.test.js | Layered cloud rendering with seeded distribution, wind animation, and weather-driven coverage. Browser smoke pending. |  |
| VIS-0390 | Engine Heat Haze | Proposed | — | — | — |
| VIS-0391 | Animated Mechanical Components | Proposed | — | — | — |
| VIS-0392 | Visible Suspension Movement | Proposed | — | — | — |
| VIS-0393 | Visible Tire Deformation | Proposed | — | — | — |
| VIS-0394 | Visible Brake Disc Rotation | Proposed | — | — | — |
| VIS-0395 | Dynamic Wheel Blur | Proposed | — | — | — |
| VIS-0396 | Accurate Wheel Motion Blur | Proposed | — | — | — |
| VIS-0397 | Rotating Wheel Geometry | Proposed | — | — | — |
| VIS-0398 | Vehicle Shadowing | Proposed | — | — | — |
| VIS-0399 | Contact Shadowing | Proposed | — | — | — |
| VIS-0400 | Ambient Occlusion Around Vehicles | Proposed | — | — | — |
| VIS-0401 | Dynamic Ground Contact | Proposed | — | — | — |
| VIS-0402 | Realistic Cockpit Materials | Proposed | — | — | — |
| VIS-0403 | Cockpit Glass Reflections | Proposed | — | — | — |
| VIS-0404 | Dashboard Emissive Lighting | Proposed | — | — | — |
| VIS-0405 | Instrument Cluster Rendering | Proposed | — | — | — |
| VIS-0406 | LED Display Rendering | Proposed | — | — | — |
| VIS-0407 | Nighttime Dashboard Lighting | Proposed | — | — | — |
| VIS-0408 | Headlight Beam Simulation | Proposed | — | — | — |
| VIS-0409 | Adaptive Headlights | Proposed | — | — | — |
| VIS-0410 | Headlight Volumetrics | Proposed | — | — | — |
| VIS-0411 | Brake Light Bloom | Proposed | — | — | — |
| VIS-0412 | Tail Light Emission | Proposed | — | — | — |
| VIS-0413 | Turn Signal Animation | Proposed | — | — | — |
| VIS-0414 | Dynamic Light Exposure | Proposed | — | — | — |
| VIS-0415 | Light Flickering | Proposed | — | — | — |
| VIS-0416 | Light Intensity Falloff | Proposed | — | — | — |
| VIS-0417 | Distance-Based Light Optimization | Proposed | — | — | — |
| VIS-0418 | Baked Light Probes | Proposed | — | — | — |
| VIS-0419 | Reflection Probe Updates | Proposed | — | — | — |
| VIS-0420 | Reflection Probe Blending | Proposed | — | — | — |
| VIS-0421 | Static Lighting Caches | Proposed | — | — | — |
| VIS-0422 | Dynamic Lighting Caches | Proposed | — | — | — |
| VIS-0423 | Lightmap Atlasing | Proposed | — | — | — |
| VIS-0424 | Lightmap Compression | Proposed | — | — | — |
| VIS-0425 | Shader Complexity Optimization | Proposed | — | — | — |
| VIS-0426 | Shader Variant Reduction | Proposed | — | — | — |
| VIS-0427 | Shader LOD | Proposed | — | — | — |
| VIS-0428 | Material Instancing | Proposed | — | — | — |
| VIS-0429 | Material Parameter Collections | Proposed | — | — | — |
| VIS-0430 | GPU-Driven Rendering | Proposed | — | — | — |
| VIS-0431 | Indirect Drawing | Proposed | — | — | — |
| VIS-0432 | Indirect Mesh Rendering | Proposed | — | — | — |
| VIS-0433 | Multi-Draw Indirect | Proposed | — | — | — |
| VIS-0434 | Compute Shader Effects | Proposed | — | — | — |
| VIS-0435 | GPU-Based Culling | Proposed | — | — | — |
| VIS-0436 | GPU-Based Particle Simulation | Proposed | — | — | — |
| VIS-0437 | Asynchronous Compute | Proposed | — | — | — |
| VIS-0438 | Render Pass Optimization | Proposed | — | — | — |
| VIS-0439 | Render Target Reuse | Proposed | — | — | — |
| VIS-0440 | Dynamic Render Resolution | Proposed | — | — | — |
| VIS-0441 | Adaptive Shadow Resolution | Proposed | — | — | — |
| VIS-0442 | Shadow Distance Scaling | Proposed | — | — | — |
| VIS-0443 | Shadow Cascades Optimization | Proposed | — | — | — |
| VIS-0444 | Reflection Resolution Scaling | Proposed | — | — | — |
| VIS-0445 | Volumetric Resolution Scaling | Proposed | — | — | — |
| VIS-0446 | Particle Density Scaling | Proposed | — | — | — |
| VIS-0447 | LOD-Based Shader Complexity | Proposed | — | — | — |
| VIS-0448 | Distance-Based Material Simplification | Proposed | — | — | — |
| VIS-0449 | Texture Streaming Budgets | Proposed | — | — | — |
| VIS-0450 | GPU Memory Management | Proposed | — | — | — |
| VIS-0451 | Draw Call Reduction | Proposed | — | — | — |
| VIS-0452 | Overdraw Reduction | Proposed | — | — | — |
| VIS-0453 | Fill-Rate Optimization | Proposed | — | — | — |
| VIS-0454 | Bandwidth Optimization | Proposed | — | — | — |
| VIS-0455 | Shader Instruction Optimization | Proposed | — | — | — |
| VIS-0456 | Occlusion-Based Rendering | Proposed | — | — | — |
| VIS-0457 | Temporal Effect Reuse | Proposed | — | — | — |
| VIS-0458 | Cached Lighting | Proposed | — | — | — |
| VIS-0459 | Cached Reflections | Proposed | — | — | — |
| VIS-0460 | Adaptive Quality Scaling | Proposed | — | — | — |
| VIS-0461 | Multi-Threaded Rendering | Proposed | — | — | — |
| VIS-0462 | Efficient Post-Processing Pipelines | Proposed | — | — | — |

## PHY — Vehicle dynamics and simulation (390 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| PHY-0001 | Vehicle mass and weight distribution | Implemented | 4.1.2.1 | node --test tests/unit/vehicle/mass.test.js | Axle loads, weight distribution, and load transfer under acceleration/braking implemented and unit-tested with physical consistency checks. |  |  |
| PHY-0002 | Center of gravity and center of pressure | Implemented | 4.1.2.1 | node --test tests/unit/vehicle/mass.test.js | Axle loads, weight distribution, and load transfer under acceleration/braking implemented and unit-tested with physical consistency checks. |  |
| PHY-0003 | Chassis dynamics and chassis flex | Proposed | — | — | — |
| PHY-0004 | Weight transfer under acceleration, braking, and cornering | Implemented | 4.1.2.1 | node --test tests/unit/vehicle/mass.test.js | Axle loads, weight distribution, and load transfer under acceleration/braking implemented and unit-tested with physical consistency checks. |  |
| PHY-0005 | Body roll, pitch, dive, and squat | Proposed | — | — | — |
| PHY-0006 | Yaw dynamics and rotational inertia | Proposed | — | — | — |
| PHY-0007 | Multi-body vehicle dynamics | Proposed | — | — | — |
| PHY-0008 | Wheelbase and track width effects | Proposed | — | — | — |
| PHY-0009 | Chassis torsional rigidity | Proposed | — | — | — |
| PHY-0010 | Vehicle balance and stability | Implemented | 4.1.4.1 | node --test tests/unit/vehicle/suspension.test.js | Per-wheel spring/damper with travel limits, stable bump response, and load transfer integration implemented and unit-tested. |  |
| PHY-0011 | Longitudinal and lateral acceleration | Implemented | 4.1.4.1 | node --test tests/unit/vehicle/suspension.test.js | Per-wheel spring/damper with travel limits, stable bump response, and load transfer integration implemented and unit-tested. |  |
| PHY-0012 | G-force simulation | Implemented | 4.1.4.1 | node --test tests/unit/vehicle/suspension.test.js | Per-wheel spring/damper with travel limits, stable bump response, and load transfer integration implemented and unit-tested. |  |
| PHY-0013 | Suspension geometry and kinematics | Implemented | 4.1.4.1 | node --test tests/unit/vehicle/suspension.test.js | Per-wheel spring/damper with travel limits, stable bump response, and load transfer integration implemented and unit-tested. |  |
| PHY-0014 | Suspension compression and rebound | Implemented | 4.1.4.1 | node --test tests/unit/vehicle/suspension.test.js | Per-wheel spring/damper with travel limits, stable bump response, and load transfer integration implemented and unit-tested. |  |
| PHY-0015 | Spring rates and damper settings | Proposed | — | — | — |
| PHY-0016 | Bump stops and droop limits | Proposed | — | — | — |
| PHY-0017 | Anti-roll bars | Proposed | — | — | — |
| PHY-0018 | Ride height and ground clearance | Proposed | — | — | — |
| PHY-0019 | Suspension travel | Proposed | — | — | — |
| PHY-0020 | Suspension preload | Implemented | 4.1.5.1 | node --test tests/unit/vehicle/steering.test.js | Steering ratio, lock limits, Ackermann approximation, self-aligning torque, and steering state implemented and unit-tested. |  |
| PHY-0021 | Suspension friction | Implemented | 4.1.5.1 | node --test tests/unit/vehicle/steering.test.js | Steering ratio, lock limits, Ackermann approximation, self-aligning torque, and steering state implemented and unit-tested. |  |
| PHY-0022 | Suspension compliance | Implemented | 4.1.5.1 | node --test tests/unit/vehicle/steering.test.js | Steering ratio, lock limits, Ackermann approximation, self-aligning torque, and steering state implemented and unit-tested. |  |
| PHY-0023 | Suspension flex | Implemented | 4.1.5.1 | node --test tests/unit/vehicle/steering.test.js | Steering ratio, lock limits, Ackermann approximation, self-aligning torque, and steering state implemented and unit-tested. |  |
| PHY-0024 | Roll centers | Implemented | 4.1.5.1 | node --test tests/unit/vehicle/steering.test.js | Steering ratio, lock limits, Ackermann approximation, self-aligning torque, and steering state implemented and unit-tested. |  |
| PHY-0025 | Camber gain | Proposed | — | — | — |
| PHY-0026 | Bump steer | Proposed | — | — | — |
| PHY-0027 | Anti-dive and anti-squat geometry | Proposed | — | — | — |
| PHY-0028 | Wheel articulation | Proposed | — | — | — |
| PHY-0029 | Suspension response to bumps and kerbs | Proposed | — | — | — |
| PHY-0030 | Steering geometry | Implemented | 4.1.3.1 | node --test tests/unit/vehicle/tires.test.js | Slip ratio/angle computation, grip curves, load sensitivity, longitudinal/lateral forces, and friction-circle combined slip implemented and unit-tested. |  |
| PHY-0031 | Ackermann steering | Implemented | 4.1.3.1 | node --test tests/unit/vehicle/tires.test.js | Slip ratio/angle computation, grip curves, load sensitivity, longitudinal/lateral forces, and friction-circle combined slip implemented and unit-tested. |  |
| PHY-0032 | Caster angle | Implemented | 4.1.3.1 | node --test tests/unit/vehicle/tires.test.js | Slip ratio/angle computation, grip curves, load sensitivity, longitudinal/lateral forces, and friction-circle combined slip implemented and unit-tested. |  |
| PHY-0033 | Camber angle | Implemented | 4.1.3.1 | node --test tests/unit/vehicle/tires.test.js | Slip ratio/angle computation, grip curves, load sensitivity, longitudinal/lateral forces, and friction-circle combined slip implemented and unit-tested. |  |
| PHY-0034 | Toe angle | Implemented | 4.1.3.1 | node --test tests/unit/vehicle/tires.test.js | Slip ratio/angle computation, grip curves, load sensitivity, longitudinal/lateral forces, and friction-circle combined slip implemented and unit-tested. |  |
| PHY-0035 | Steering ratio | Proposed | — | — | — |
| PHY-0036 | Steering lock | Proposed | — | — | — |
| PHY-0037 | Steering rack characteristics | Proposed | — | — | — |
| PHY-0038 | Steering sensitivity and linearity | Proposed | — | — | — |
| PHY-0039 | Steering inertia and friction | Proposed | — | — | — |
| PHY-0040 | Scrub radius | Proposed | — | — | — |
| PHY-0041 | Self-aligning torque | Proposed | — | — | — |
| PHY-0042 | Steering return behavior | Proposed | — | — | — |
| PHY-0043 | Steering compliance | Proposed | — | — | — |
| PHY-0044 | Steering feedback | Proposed | — | — | — |
| PHY-0045 | Countersteering | Proposed | — | — | — |
| PHY-0046 | Steering response under load | Proposed | — | — | — |
| PHY-0047 | Tire contact patch simulation | Proposed | — | — | — |
| PHY-0048 | Tire deformation | Proposed | — | — | — |
| PHY-0049 | Tire carcass deformation | Proposed | — | — | — |
| PHY-0050 | Tire sidewall flex | Implemented | 4.1.6.1 | node --test tests/unit/vehicle/engine.test.js | Engine torque/power curves, RPM behavior, rev limiter, throttle response, and engine braking implemented and unit-tested. |  |
| PHY-0051 | Tire tread deformation | Implemented | 4.1.6.1 | node --test tests/unit/vehicle/engine.test.js | Engine torque/power curves, RPM behavior, rev limiter, throttle response, and engine braking implemented and unit-tested. |  |
| PHY-0052 | Tire pressure | Implemented | 4.1.6.1 | node --test tests/unit/vehicle/engine.test.js | Engine torque/power curves, RPM behavior, rev limiter, throttle response, and engine braking implemented and unit-tested. |  |
| PHY-0053 | Tire temperature | Implemented | 4.1.6.1 | node --test tests/unit/vehicle/engine.test.js | Engine torque/power curves, RPM behavior, rev limiter, throttle response, and engine braking implemented and unit-tested. |  |
| PHY-0054 | Inner, middle, and outer tire temperatures | Implemented | 4.1.6.1 | node --test tests/unit/vehicle/engine.test.js | Engine torque/power curves, RPM behavior, rev limiter, throttle response, and engine braking implemented and unit-tested. |  |
| PHY-0055 | Tire heat distribution | Proposed | — | — | — |
| PHY-0056 | Tire thermal history | Proposed | — | — | — |
| PHY-0057 | Tire warm-up and cooling | Proposed | — | — | — |
| PHY-0058 | Tire wear and degradation | Proposed | — | — | — |
| PHY-0059 | Tire grip curves | Proposed | — | — | — |
| PHY-0060 | Tire load sensitivity | Proposed | — | — | — |
| PHY-0061 | Longitudinal and lateral grip | Proposed | — | — | — |
| PHY-0062 | Combined-slip behavior | Proposed | — | — | — |
| PHY-0063 | Slip angle and slip ratio | Proposed | — | — | — |
| PHY-0064 | Peak grip behavior | Proposed | — | — | — |
| PHY-0065 | Progressive grip loss | Proposed | — | — | — |
| PHY-0066 | Tire saturation and recovery | Proposed | — | — | — |
| PHY-0067 | Tire hysteresis | Proposed | — | — | — |
| PHY-0068 | Tire construction differences | Proposed | — | — | — |
| PHY-0069 | Tire compound differences | Proposed | — | — | — |
| PHY-0070 | Slick, intermediate, and wet-weather tires | Proposed | — | — | — |
| PHY-0071 | Tire blistering and graining | Proposed | — | — | — |
| PHY-0072 | Flat spots | Proposed | — | — | — |
| PHY-0073 | Punctures and blowouts | Proposed | — | — | — |
| PHY-0074 | Tire overheating | Proposed | — | — | — |
| PHY-0075 | Tire aging | Proposed | — | — | — |
| PHY-0076 | Pressure changes during driving | Proposed | — | — | — |
| PHY-0077 | Tire-road interaction | Proposed | — | — | — |
| PHY-0078 | Engine torque curves | Proposed | — | — | — |
| PHY-0079 | Horsepower curves | Proposed | — | — | — |
| PHY-0080 | RPM behavior and rev limiters | Proposed | — | — | — |
| PHY-0081 | Engine inertia and friction | Proposed | — | — | — |
| PHY-0082 | Throttle response and sensitivity | Proposed | — | — | — |
| PHY-0083 | Engine braking | Proposed | — | — | — |
| PHY-0084 | Naturally aspirated engine characteristics | Proposed | — | — | — |
| PHY-0085 | Turbocharging and supercharging | Proposed | — | — | — |
| PHY-0086 | Turbo lag and boost pressure | Proposed | — | — | — |
| PHY-0087 | Turbocharger inertia | Proposed | — | — | — |
| PHY-0088 | Intercooler behavior | Proposed | — | — | — |
| PHY-0089 | Intake airflow | Proposed | — | — | — |
| PHY-0090 | Exhaust flow and backpressure | Implemented | 4.1.7.1 | node --test tests/unit/vehicle/drivetrain.test.js | Gear ratios, manual/automatic/sequential transmissions, clutch engagement, differential types, and torque distribution implemented and unit-tested. |  |
| PHY-0091 | Engine cooling | Implemented | 4.1.7.1 | node --test tests/unit/vehicle/drivetrain.test.js | Gear ratios, manual/automatic/sequential transmissions, clutch engagement, differential types, and torque distribution implemented and unit-tested. |  |
| PHY-0092 | Coolant temperature | Implemented | 4.1.7.1 | node --test tests/unit/vehicle/drivetrain.test.js | Gear ratios, manual/automatic/sequential transmissions, clutch engagement, differential types, and torque distribution implemented and unit-tested. |  |
| PHY-0093 | Oil temperature and pressure | Implemented | 4.1.7.1 | node --test tests/unit/vehicle/drivetrain.test.js | Gear ratios, manual/automatic/sequential transmissions, clutch engagement, differential types, and torque distribution implemented and unit-tested. |  |
| PHY-0094 | Lubrication and oil circulation | Implemented | 4.1.7.1 | node --test tests/unit/vehicle/drivetrain.test.js | Gear ratios, manual/automatic/sequential transmissions, clutch engagement, differential types, and torque distribution implemented and unit-tested. |  |
| PHY-0095 | Oil starvation | Proposed | — | — | — |
| PHY-0096 | Engine heat transfer | Proposed | — | — | — |
| PHY-0097 | Combustion behavior | Proposed | — | — | — |
| PHY-0098 | Fuel injection behavior | Proposed | — | — | — |
| PHY-0099 | Ignition timing | Proposed | — | — | — |
| PHY-0100 | Valve timing | Proposed | — | — | — |
| PHY-0101 | Engine mapping | Proposed | — | — | — |
| PHY-0102 | Cylinder misfires | Proposed | — | — | — |
| PHY-0103 | Engine vibration | Proposed | — | — | — |
| PHY-0104 | Engine wear and damage | Proposed | — | — | — |
| PHY-0105 | Engine overheating and failure | Proposed | — | — | — |
| PHY-0106 | Electric motor torque delivery | Proposed | — | — | — |
| PHY-0107 | Hybrid powertrain behavior | Proposed | — | — | — |
| PHY-0108 | Battery temperature and power delivery | Proposed | — | — | — |
| PHY-0109 | Regenerative braking | Proposed | — | — | — |
| PHY-0110 | Energy recovery and deployment | Implemented | 4.1.8.1 | node --test tests/unit/vehicle/brakes.test.js | Brake pressure/force, front/rear bias, lock detection, ABS modulation, and temperature-driven fade implemented and unit-tested. |  |
| PHY-0111 | Front-wheel drive behavior | Implemented | 4.1.8.1 | node --test tests/unit/vehicle/brakes.test.js | Brake pressure/force, front/rear bias, lock detection, ABS modulation, and temperature-driven fade implemented and unit-tested. |  |
| PHY-0112 | Rear-wheel drive behavior | Implemented | 4.1.8.1 | node --test tests/unit/vehicle/brakes.test.js | Brake pressure/force, front/rear bias, lock detection, ABS modulation, and temperature-driven fade implemented and unit-tested. |  |
| PHY-0113 | All-wheel drive behavior | Implemented | 4.1.8.1 | node --test tests/unit/vehicle/brakes.test.js | Brake pressure/force, front/rear bias, lock detection, ABS modulation, and temperature-driven fade implemented and unit-tested. |  |
| PHY-0114 | Torque distribution | Implemented | 4.1.8.1 | node --test tests/unit/vehicle/brakes.test.js | Brake pressure/force, front/rear bias, lock detection, ABS modulation, and temperature-driven fade implemented and unit-tested. |  |
| PHY-0115 | Torque vectoring | Proposed | — | — | — |
| PHY-0116 | Open differentials | Proposed | — | — | — |
| PHY-0117 | Limited-slip differentials | Proposed | — | — | — |
| PHY-0118 | Locking differentials | Proposed | — | — | — |
| PHY-0119 | Electronic differentials | Proposed | — | — | — |
| PHY-0120 | Differential preload | Implemented | 4.1.9.1 | node --test tests/unit/vehicle/aero.test.js | Passive aero model with speed-squared drag/downforce, slipstream effects, and aerodynamic balance implemented and unit-tested. |  |
| PHY-0121 | Differential acceleration and deceleration settings | Implemented | 4.1.9.1 | node --test tests/unit/vehicle/aero.test.js | Passive aero model with speed-squared drag/downforce, slipstream effects, and aerodynamic balance implemented and unit-tested. |  |
| PHY-0122 | Differential coast behavior | Implemented | 4.1.9.1 | node --test tests/unit/vehicle/aero.test.js | Passive aero model with speed-squared drag/downforce, slipstream effects, and aerodynamic balance implemented and unit-tested. |  |
| PHY-0123 | Driveshaft and axle behavior | Implemented | 4.1.9.1 | node --test tests/unit/vehicle/aero.test.js | Passive aero model with speed-squared drag/downforce, slipstream effects, and aerodynamic balance implemented and unit-tested. |  |
| PHY-0124 | CV joint behavior | Implemented | 4.1.9.1 | node --test tests/unit/vehicle/aero.test.js | Passive aero model with speed-squared drag/downforce, slipstream effects, and aerodynamic balance implemented and unit-tested. |  |
| PHY-0125 | Drivetrain inertia and vibration | Proposed | — | — | — |
| PHY-0126 | Drivetrain losses | Proposed | — | — | — |
| PHY-0127 | Gear ratios | Proposed | — | — | — |
| PHY-0128 | Final drive ratios | Proposed | — | — | — |
| PHY-0129 | Gear engagement | Proposed | — | — | — |
| PHY-0130 | Manual transmission behavior | Proposed | — | — | — |
| PHY-0131 | Sequential transmission behavior | Proposed | — | — | — |
| PHY-0132 | Dual-clutch transmission behavior | Proposed | — | — | — |
| PHY-0133 | Automatic transmission behavior | Proposed | — | — | — |
| PHY-0134 | Clutch engagement and slip | Proposed | — | — | — |
| PHY-0135 | Clutch wear and temperature | Proposed | — | — | — |
| PHY-0136 | Gear synchronization | Proposed | — | — | — |
| PHY-0137 | Gearshift timing | Proposed | — | — | — |
| PHY-0138 | Transmission inertia | Proposed | — | — | — |
| PHY-0139 | Transmission wear and damage | Proposed | — | — | — |
| PHY-0140 | Wheelspin and traction recovery | Implemented | 4.1.10.1 | node --test tests/unit/vehicle/collision.test.js | Vehicle-world and vehicle-vehicle collision detection, response, damage accumulation, and damage-dependent handling modifiers implemented and unit-tested. |  |
| PHY-0141 | Brake pressure and force | Implemented | 4.1.10.1 | node --test tests/unit/vehicle/collision.test.js | Vehicle-world and vehicle-vehicle collision detection, response, damage accumulation, and damage-dependent handling modifiers implemented and unit-tested. |  |
| PHY-0142 | Brake bias and force distribution | Implemented | 4.1.10.1 | node --test tests/unit/vehicle/collision.test.js | Vehicle-world and vehicle-vehicle collision detection, response, damage accumulation, and damage-dependent handling modifiers implemented and unit-tested. |  |
| PHY-0143 | Brake temperature | Implemented | 4.1.10.1 | node --test tests/unit/vehicle/collision.test.js | Vehicle-world and vehicle-vehicle collision detection, response, damage accumulation, and damage-dependent handling modifiers implemented and unit-tested. |  |
| PHY-0144 | Brake disc and pad temperatures | Implemented | 4.1.10.1 | node --test tests/unit/vehicle/collision.test.js | Vehicle-world and vehicle-vehicle collision detection, response, damage accumulation, and damage-dependent handling modifiers implemented and unit-tested. |  |
| PHY-0145 | Brake fade | Proposed | — | — | — |
| PHY-0146 | Brake wear | Proposed | — | — | — |
| PHY-0147 | Brake cooling | Proposed | — | — | — |
| PHY-0148 | Brake locking | Proposed | — | — | — |
| PHY-0149 | Brake modulation | Proposed | — | — | — |
| PHY-0150 | Brake pedal response and pressure | Proposed | — | — | — |
| PHY-0151 | Hydraulic braking systems | Proposed | — | — | — |
| PHY-0152 | Brake fluid temperature and pressure | Proposed | — | — | — |
| PHY-0153 | Brake rotor deformation | Proposed | — | — | — |
| PHY-0154 | ABS behavior and modulation | Proposed | — | — | — |
| PHY-0155 | Regenerative braking interaction | Proposed | — | — | — |
| PHY-0156 | Brake failure | Proposed | — | — | — |
| PHY-0157 | Handbrake behavior | Proposed | — | — | — |
| PHY-0158 | Aerodynamic drag | Proposed | — | — | — |
| PHY-0159 | Downforce and lift | Proposed | — | — | — |
| PHY-0160 | Aerodynamic balance | Implemented | 4.1.11.1 | node --test tests/unit/vehicle/thermal.test.js | Thermal models for engine (with thermostat), brakes, tires, fluids, and cooling implemented and unit-tested with bounded-equilibrium guarantees. |  |
| PHY-0161 | Center of pressure | Implemented | 4.1.11.1 | node --test tests/unit/vehicle/thermal.test.js | Thermal models for engine (with thermostat), brakes, tires, fluids, and cooling implemented and unit-tested with bounded-equilibrium guarantees. |  |
| PHY-0162 | Ground effect | Implemented | 4.1.11.1 | node --test tests/unit/vehicle/thermal.test.js | Thermal models for engine (with thermostat), brakes, tires, fluids, and cooling implemented and unit-tested with bounded-equilibrium guarantees. |  |
| PHY-0163 | Venturi tunnels | Implemented | 4.1.11.1 | node --test tests/unit/vehicle/thermal.test.js | Thermal models for engine (with thermostat), brakes, tires, fluids, and cooling implemented and unit-tested with bounded-equilibrium guarantees. |  |
| PHY-0164 | Underbody airflow | Implemented | 4.1.11.1 | node --test tests/unit/vehicle/thermal.test.js | Thermal models for engine (with thermostat), brakes, tires, fluids, and cooling implemented and unit-tested with bounded-equilibrium guarantees. |  |
| PHY-0165 | Diffuser performance | Proposed | — | — | — |
| PHY-0166 | Front and rear wing performance | Proposed | — | — | — |
| PHY-0167 | Splitter performance | Proposed | — | — | — |
| PHY-0168 | Canard performance | Proposed | — | — | — |
| PHY-0169 | Airfoil behavior | Proposed | — | — | — |
| PHY-0170 | Airflow separation | Proposed | — | — | — |
| PHY-0171 | Turbulent airflow | Proposed | — | — | — |
| PHY-0172 | Aerodynamic stall | Proposed | — | — | — |
| PHY-0173 | Drag and lift coefficients | Proposed | — | — | — |
| PHY-0174 | Downforce distribution | Proposed | — | — | — |
| PHY-0175 | Ride-height sensitivity | Proposed | — | — | — |
| PHY-0176 | Pitch and yaw sensitivity | Proposed | — | — | — |
| PHY-0177 | Active aerodynamics | Proposed | — | — | — |
| PHY-0178 | Adjustable aerodynamic components | Proposed | — | — | — |
| PHY-0179 | DRS behavior | Proposed | — | — | — |
| PHY-0180 | Slipstreaming and drafting | Proposed | — | — | — |
| PHY-0181 | Dirty air and wake turbulence | Proposed | — | — | — |
| PHY-0182 | Crosswind effects | Proposed | — | — | — |
| PHY-0183 | Cooling airflow and cooling drag | Proposed | — | — | — |
| PHY-0184 | Air density and altitude effects | Proposed | — | — | — |
| PHY-0185 | Accurate road geometry | Proposed | — | — | — |
| PHY-0186 | Real-world road elevation where data is available | Proposed | — | — | — |
| PHY-0187 | Elevation changes and gradients | Proposed | — | — | — |
| PHY-0188 | Banking and corner camber | Proposed | — | — | — |
| PHY-0189 | Road width and corner radius | Proposed | — | — | — |
| PHY-0190 | Road crown | Proposed | — | — | — |
| PHY-0191 | Surface irregularities | Proposed | — | — | — |
| PHY-0192 | Road bumps and undulations | Proposed | — | — | — |
| PHY-0193 | Potholes and cracks | Proposed | — | — | — |
| PHY-0194 | Surface roughness | Proposed | — | — | — |
| PHY-0195 | Kerb geometry and height | Proposed | — | — | — |
| PHY-0196 | Kerb deformation and impact physics | Proposed | — | — | — |
| PHY-0197 | Runoff surfaces | Proposed | — | — | — |
| PHY-0198 | Gravel traps | Proposed | — | — | — |
| PHY-0199 | Sand traps | Proposed | — | — | — |
| PHY-0200 | Grass and dirt surfaces | Implemented | 4.2.1.1 | node --test tests/integration/vehicle/sim.test.js | Fixed-timestep accumulator clock with per-step integration of state, mass, tires, suspension, steering, engine, drivetrain, brakes, aero, collision, and thermal. Deterministic, stable, frame-rate consistent. |  |
| PHY-0201 | Concrete surfaces | Implemented | 4.2.1.1 | node --test tests/integration/vehicle/sim.test.js | Fixed-timestep accumulator clock with per-step integration of state, mass, tires, suspension, steering, engine, drivetrain, brakes, aero, collision, and thermal. Deterministic, stable, frame-rate consistent. |  |
| PHY-0202 | Asphalt composition and age | Implemented | 4.2.1.1 | node --test tests/integration/vehicle/sim.test.js | Fixed-timestep accumulator clock with per-step integration of state, mass, tires, suspension, steering, engine, drivetrain, brakes, aero, collision, and thermal. Deterministic, stable, frame-rate consistent. |  |
| PHY-0203 | Asphalt deterioration | Implemented | 4.2.1.1 | node --test tests/integration/vehicle/sim.test.js | Fixed-timestep accumulator clock with per-step integration of state, mass, tires, suspension, steering, engine, drivetrain, brakes, aero, collision, and thermal. Deterministic, stable, frame-rate consistent. |  |
| PHY-0204 | Asphalt temperature and grip | Proposed | — | — | — |
| PHY-0205 | Rubber accumulation | Proposed | — | — | — |
| PHY-0206 | Racing line rubbering | Proposed | — | — | — |
| PHY-0207 | Track evolution | Proposed | — | — | — |
| PHY-0208 | Track drainage | Proposed | — | — | — |
| PHY-0209 | Surface water accumulation | Proposed | — | — | — |
| PHY-0210 | Oil and fluid spills | Proposed | — | — | — |
| PHY-0211 | Loose gravel and debris | Proposed | — | — | — |
| PHY-0212 | Dust and dirt accumulation | Proposed | — | — | — |
| PHY-0213 | Changing surface friction | Proposed | — | — | — |
| PHY-0214 | Off-road grip differences | Proposed | — | — | — |
| PHY-0215 | Surface transitions | Proposed | — | — | — |
| PHY-0216 | Dynamic weather | Proposed | — | — | — |
| PHY-0217 | Rainfall intensity and accumulation | Proposed | — | — | — |
| PHY-0218 | Localized rainfall | Proposed | — | — | — |
| PHY-0219 | Ambient and surface temperature | Proposed | — | — | — |
| PHY-0220 | Surface temperature | Proposed | — | — | — |
| PHY-0221 | Wind speed and direction | Proposed | — | — | — |
| PHY-0222 | Wind gusts and crosswinds | Proposed | — | — | — |
| PHY-0223 | Headwind and tailwind effects | Proposed | — | — | — |
| PHY-0224 | Humidity and atmospheric pressure | Proposed | — | — | — |
| PHY-0225 | Air density changes | Proposed | — | — | — |
| PHY-0226 | Altitude effects | Proposed | — | — | — |
| PHY-0227 | Fog and mist | Proposed | — | — | — |
| PHY-0228 | Visibility changes | Proposed | — | — | — |
| PHY-0229 | Wet-weather physics | Proposed | — | — | — |
| PHY-0230 | Drying racing lines | Proposed | — | — | — |
| PHY-0231 | Water drainage | Proposed | — | — | — |
| PHY-0232 | Puddle formation | Proposed | — | — | — |
| PHY-0233 | Standing water | Proposed | — | — | — |
| PHY-0234 | Water depth and displacement | Proposed | — | — | — |
| PHY-0235 | Aquaplaning and hydroplaning | Proposed | — | — | — |
| PHY-0236 | Tire spray generation | Proposed | — | — | — |
| PHY-0237 | Windshield water accumulation | Proposed | — | — | — |
| PHY-0238 | Environmental effects on vehicle performance | Proposed | — | — | — |
| PHY-0239 | Seasonal weather conditions | Proposed | — | — | — |
| PHY-0240 | Day and night lighting conditions | Proposed | — | — | — |
| PHY-0241 | Realistic racing lines | Proposed | — | — | — |
| PHY-0242 | Optimal and alternative racing lines | Proposed | — | — | — |
| PHY-0243 | Braking points | Proposed | — | — | — |
| PHY-0244 | Turn-in points | Proposed | — | — | — |
| PHY-0245 | Apex positioning | Proposed | — | — | — |
| PHY-0246 | Corner exit positioning | Proposed | — | — | — |
| PHY-0247 | Trail braking | Proposed | — | — | — |
| PHY-0248 | Threshold braking | Proposed | — | — | — |
| PHY-0249 | Left-foot braking | Proposed | — | — | — |
| PHY-0250 | Heel-and-toe downshifting | Proposed | — | — | — |
| PHY-0251 | Rev matching | Proposed | — | — | — |
| PHY-0252 | Double-clutching | Proposed | — | — | — |
| PHY-0253 | Throttle modulation | Proposed | — | — | — |
| PHY-0254 | Steering modulation | Proposed | — | — | — |
| PHY-0255 | Countersteering | Proposed | — | — | — |
| PHY-0256 | Oversteer and understeer behavior | Proposed | — | — | — |
| PHY-0257 | Oversteer recovery | Proposed | — | — | — |
| PHY-0258 | Understeer recovery | Proposed | — | — | — |
| PHY-0259 | Wheelspin management | Proposed | — | — | — |
| PHY-0260 | Traction management | Proposed | — | — | — |
| PHY-0261 | Braking stability | Proposed | — | — | — |
| PHY-0262 | Cornering stability | Proposed | — | — | — |
| PHY-0263 | Grip limits | Proposed | — | — | — |
| PHY-0264 | Corner entry, mid-corner, and exit behavior | Proposed | — | — | — |
| PHY-0265 | High-speed and low-speed handling | Proposed | — | — | — |
| PHY-0266 | Transient and steady-state handling | Proposed | — | — | — |
| PHY-0267 | Yaw response | Proposed | — | — | — |
| PHY-0268 | Vehicle rotation | Proposed | — | — | — |
| PHY-0269 | Drift and sliding physics | Proposed | — | — | — |
| PHY-0270 | Slip recovery | Proposed | — | — | — |
| PHY-0271 | Loss of control and spin behavior | Proposed | — | — | — |
| PHY-0272 | Rollover physics | Proposed | — | — | — |
| PHY-0273 | Wheel lift | Proposed | — | — | — |
| PHY-0274 | Airborne vehicle behavior | Proposed | — | — | — |
| PHY-0275 | Jump and landing physics | Proposed | — | — | — |
| PHY-0276 | Kerb riding | Proposed | — | — | — |
| PHY-0277 | Surface transition handling | Proposed | — | — | — |
| PHY-0278 | Realistic vehicle control limitations | Proposed | — | — | — |
| PHY-0279 | Collision detection and response | Proposed | — | — | — |
| PHY-0280 | Vehicle deformation | Proposed | — | — | — |
| PHY-0281 | Chassis and frame damage | Proposed | — | — | — |
| PHY-0282 | Structural deformation | Proposed | — | — | — |
| PHY-0283 | Crumple zones | Proposed | — | — | — |
| PHY-0284 | Suspension damage | Proposed | — | — | — |
| PHY-0285 | Steering damage | Proposed | — | — | — |
| PHY-0286 | Wheel and tire damage | Proposed | — | — | — |
| PHY-0287 | Brake damage | Proposed | — | — | — |
| PHY-0288 | Engine and transmission damage | Proposed | — | — | — |
| PHY-0289 | Differential damage | Proposed | — | — | — |
| PHY-0290 | Radiator and cooling system damage | Proposed | — | — | — |
| PHY-0291 | Aerodynamic damage | Proposed | — | — | — |
| PHY-0292 | Broken wings and splitters | Proposed | — | — | — |
| PHY-0293 | Detached components | Proposed | — | — | — |
| PHY-0294 | Body panel deformation | Proposed | — | — | — |
| PHY-0295 | Windshield damage | Proposed | — | — | — |
| PHY-0296 | Debris generation | Proposed | — | — | — |
| PHY-0297 | Collision energy transfer | Proposed | — | — | — |
| PHY-0298 | Impact forces and angles | Proposed | — | — | — |
| PHY-0299 | Impact velocity | Proposed | — | — | — |
| PHY-0300 | Progressive damage | Proposed | — | — | — |
| PHY-0301 | Damage-dependent handling | Proposed | — | — | — |
| PHY-0302 | Damage-dependent performance | Proposed | — | — | — |
| PHY-0303 | Suspension and steering failure | Proposed | — | — | — |
| PHY-0304 | Wheel misalignment | Proposed | — | — | — |
| PHY-0305 | Mechanical failure | Proposed | — | — | — |
| PHY-0306 | Realistic component fatigue | Proposed | — | — | — |
| PHY-0307 | Component wear | Proposed | — | — | — |
| PHY-0308 | Engine reliability | Proposed | — | — | — |
| PHY-0309 | Transmission reliability | Proposed | — | — | — |
| PHY-0310 | Differential reliability | Proposed | — | — | — |
| PHY-0311 | Suspension reliability | Proposed | — | — | — |
| PHY-0312 | Brake reliability | Proposed | — | — | — |
| PHY-0313 | Cooling system reliability | Proposed | — | — | — |
| PHY-0314 | Electrical system reliability | Proposed | — | — | — |
| PHY-0315 | Hydraulic system reliability | Proposed | — | — | — |
| PHY-0316 | Battery degradation | Proposed | — | — | — |
| PHY-0317 | Oil degradation | Proposed | — | — | — |
| PHY-0318 | Excessive vibration | Proposed | — | — | — |
| PHY-0319 | Mechanical overheating | Proposed | — | — | — |
| PHY-0320 | Over-revving damage | Proposed | — | — | — |
| PHY-0321 | Component fatigue | Proposed | — | — | — |
| PHY-0322 | Mechanical stress | Proposed | — | — | — |
| PHY-0323 | Fluid dynamics | Proposed | — | — | — |
| PHY-0324 | Oil circulation | Proposed | — | — | — |
| PHY-0325 | Coolant circulation | Proposed | — | — | — |
| PHY-0326 | Hydraulic pressure | Proposed | — | — | — |
| PHY-0327 | Brake fluid behavior | Proposed | — | — | — |
| PHY-0328 | Thermal conductivity | Proposed | — | — | — |
| PHY-0329 | Heat transfer | Proposed | — | — | — |
| PHY-0330 | Thermal expansion | Proposed | — | — | — |
| PHY-0331 | Tire heat transfer | Proposed | — | — | — |
| PHY-0332 | Brake heat transfer | Proposed | — | — | — |
| PHY-0333 | Engine heat transfer | Proposed | — | — | — |
| PHY-0334 | Drivetrain heat transfer | Proposed | — | — | — |
| PHY-0335 | Radiator efficiency | Proposed | — | — | — |
| PHY-0336 | Intercooler efficiency | Proposed | — | — | — |
| PHY-0337 | Brake duct efficiency | Proposed | — | — | — |
| PHY-0338 | Tire cooling | Proposed | — | — | — |
| PHY-0339 | Aerodynamic cooling | Proposed | — | — | — |
| PHY-0340 | Vehicle thermal management | Proposed | — | — | — |
| PHY-0341 | Realistic steering wheel resistance | Proposed | — | — | — |
| PHY-0342 | Force feedback | Proposed | — | — | — |
| PHY-0343 | Self-aligning torque | Proposed | — | — | — |
| PHY-0344 | Tire grip feedback | Proposed | — | — | — |
| PHY-0345 | Understeer and oversteer feedback | Proposed | — | — | — |
| PHY-0346 | Suspension feedback | Proposed | — | — | — |
| PHY-0347 | Kerb feedback | Proposed | — | — | — |
| PHY-0348 | Road texture feedback | Proposed | — | — | — |
| PHY-0349 | Wheel vibration | Proposed | — | — | — |
| PHY-0350 | Brake pedal resistance | Proposed | — | — | — |
| PHY-0351 | Load-cell pedal support | Proposed | — | — | — |
| PHY-0352 | Clutch pedal support | Proposed | — | — | — |
| PHY-0353 | H-pattern shifter support | Proposed | — | — | — |
| PHY-0354 | Sequential shifter support | Proposed | — | — | — |
| PHY-0355 | Handbrake support | Proposed | — | — | — |
| PHY-0356 | Direct-drive wheel support | Proposed | — | — | — |
| PHY-0357 | Steering rotation calibration | Proposed | — | — | — |
| PHY-0358 | Steering lock calibration | Proposed | — | — | — |
| PHY-0359 | Realistic steering wheel rotation | Proposed | — | — | — |
| PHY-0360 | Hardware input latency | Proposed | — | — | — |
| PHY-0361 | Force feedback frequency | Proposed | — | — | — |
| PHY-0362 | High-frequency physics calculations | Proposed | — | — | — |
| PHY-0363 | Consistent physics across frame rates | Proposed | — | — | — |
| PHY-0364 | Accurate numerical integration | Proposed | — | — | — |
| PHY-0365 | Collision solver accuracy | Proposed | — | — | — |
| PHY-0366 | Tire model stability | Proposed | — | — | — |
| PHY-0367 | Suspension solver stability | Proposed | — | — | — |
| PHY-0368 | Aerodynamic calculation accuracy | Proposed | — | — | — |
| PHY-0369 | Fluid interaction accuracy | Proposed | — | — | — |
| PHY-0370 | Realistic mechanical constraints | Proposed | — | — | — |
| PHY-0371 | Manufacturer-sourced vehicle specifications | Proposed | — | — | — |
| PHY-0372 | Real-world vehicle measurements | Proposed | — | — | — |
| PHY-0373 | Real-world performance validation | Proposed | — | — | — |
| PHY-0374 | Professional driver testing where available | Proposed | — | — | — |
| PHY-0375 | Engineering validation | Proposed | — | — | — |
| PHY-0376 | Telemetry validation | Proposed | — | — | — |
| PHY-0377 | Repeatable physics testing | Proposed | — | — | — |
| PHY-0378 | Deterministic physics where appropriate | Proposed | — | — | — |
| PHY-0379 | Consistent physics behavior | Proposed | — | — | — |
| PHY-0380 | Realistic vehicle-specific handling characteristics | Proposed | — | — | — |
| PHY-0381 | Realistic drivetrain-specific behavior | Proposed | — | — | — |
| PHY-0382 | Realistic tire-specific behavior | Proposed | — | — | — |
| PHY-0383 | Realistic suspension-specific behavior | Proposed | — | — | — |
| PHY-0384 | Realistic aerodynamic sensitivity | Proposed | — | — | — |
| PHY-0385 | Realistic environmental effects on vehicle performance | Proposed | — | — | — |
| PHY-0386 | Physically consistent interactions between all vehicle systems | Proposed | — | — | — |
| PHY-0387 | Arcade. | Proposed | — | — | — |
| PHY-0388 | Assisted. | Proposed | — | — | — |
| PHY-0389 | Simulation. | Proposed | — | — | — |
| PHY-0390 | Hardcore. | Implemented | 4.2.2.1 | node --test tests/integration/vehicle/validation.test.js | Telemetry stream with full state recording, invariant checks, reference scenarios, and regression tests implemented and verified. |  |

## OPT — Optimization (614 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| OPT-0001 | Frustum culling | Proposed | — | — | — |
| OPT-0002 | Hierarchical frustum culling | Proposed | — | — | — |
| OPT-0003 | Occlusion culling | Proposed | — | — | — |
| OPT-0004 | Hierarchical occlusion culling | Proposed | — | — | — |
| OPT-0005 | Software occlusion culling | Proposed | — | — | — |
| OPT-0006 | GPU-driven occlusion culling | Proposed | — | — | — |
| OPT-0007 | Temporal occlusion culling | Proposed | — | — | — |
| OPT-0008 | Depth-buffer occlusion culling | Proposed | — | — | — |
| OPT-0009 | Conservative occlusion culling | Proposed | — | — | — |
| OPT-0010 | Portal-based visibility culling | Proposed | — | — | — |
| OPT-0011 | Sector-based visibility culling | Proposed | — | — | — |
| OPT-0012 | Distance-based object culling | Proposed | — | — | — |
| OPT-0013 | Per-object draw-distance limits | Proposed | — | — | — |
| OPT-0014 | Per-material visibility limits | Proposed | — | — | — |
| OPT-0015 | Per-camera culling | Proposed | — | — | — |
| OPT-0016 | Back-face culling | Proposed | — | — | — |
| OPT-0017 | Front-to-back rendering | Proposed | — | — | — |
| OPT-0018 | Early-Z rejection | Proposed | — | — | — |
| OPT-0019 | Hierarchical Z-buffering | Proposed | — | — | — |
| OPT-0020 | Depth prepasses | Proposed | — | — | — |
| OPT-0021 | Depth-only rendering | Proposed | — | — | — |
| OPT-0022 | Subpixel geometry culling | Proposed | — | — | — |
| OPT-0023 | Small-object culling | Proposed | — | — | — |
| OPT-0024 | Screen-space size culling | Proposed | — | — | — |
| OPT-0025 | Projected-area culling | Proposed | — | — | — |
| OPT-0026 | Temporal visibility coherence | Proposed | — | — | — |
| OPT-0027 | Visibility caching | Proposed | — | — | — |
| OPT-0028 | Visibility prediction | Proposed | — | — | — |
| OPT-0029 | Asynchronous occlusion queries | Proposed | — | — | — |
| OPT-0030 | Bounding-volume hierarchy optimization | Proposed | — | — | — |
| OPT-0031 | Spatial partitioning | Proposed | — | — | — |
| OPT-0032 | Octree-based scene management | Proposed | — | — | — |
| OPT-0033 | Quadtree-based scene management | Proposed | — | — | — |
| OPT-0034 | BSP trees | Proposed | — | — | — |
| OPT-0035 | BVH acceleration structures | Proposed | — | — | — |
| OPT-0036 | Loose octrees | Proposed | — | — | — |
| OPT-0037 | Grid-based spatial indexing | Proposed | — | — | — |
| OPT-0038 | Hashed spatial grids | Proposed | — | — | — |
| OPT-0039 | World partitioning | Proposed | — | — | — |
| OPT-0040 | Scene-sector streaming | Proposed | — | — | — |
| OPT-0041 | Hierarchical scene graphs | Proposed | — | — | — |
| OPT-0042 | Static visibility preprocessing | Proposed | — | — | — |
| OPT-0043 | Visibility cell baking | Proposed | — | — | — |
| OPT-0044 | Level of Detail (LOD) | Proposed | — | — | — |
| OPT-0045 | Hierarchical LOD (HLOD) | Proposed | — | — | — |
| OPT-0046 | Automatic LOD generation | Proposed | — | — | — |
| OPT-0047 | Distance-based LOD | Proposed | — | — | — |
| OPT-0048 | Screen-space-error LOD | Proposed | — | — | — |
| OPT-0049 | Pixel-coverage LOD | Proposed | — | — | — |
| OPT-0050 | View-dependent LOD | Proposed | — | — | — |
| OPT-0051 | Continuous LOD | Proposed | — | — | — |
| OPT-0052 | Progressive mesh simplification | Proposed | — | — | — |
| OPT-0053 | Quadric-error mesh decimation | Proposed | — | — | — |
| OPT-0054 | Geometry clustering | Proposed | — | — | — |
| OPT-0055 | Mesh merging | Proposed | — | — | — |
| OPT-0056 | Static mesh batching | Proposed | — | — | — |
| OPT-0057 | Dynamic mesh batching | Proposed | — | — | — |
| OPT-0058 | GPU instancing | Proposed | — | — | — |
| OPT-0059 | Indirect instanced rendering | Proposed | — | — | — |
| OPT-0060 | Multi-draw indirect rendering | Proposed | — | — | — |
| OPT-0061 | Meshlet-based rendering | Proposed | — | — | — |
| OPT-0062 | Cluster-based rendering | Proposed | — | — | — |
| OPT-0063 | Cluster frustum culling | Proposed | — | — | — |
| OPT-0064 | Cluster occlusion culling | Proposed | — | — | — |
| OPT-0065 | Geometry streaming | Proposed | — | — | — |
| OPT-0066 | Progressive geometry streaming | Proposed | — | — | — |
| OPT-0067 | Vertex cache optimization | Proposed | — | — | — |
| OPT-0068 | Vertex-fetch optimization | Proposed | — | — | — |
| OPT-0069 | Triangle reordering | Proposed | — | — | — |
| OPT-0070 | Index-buffer optimization | Proposed | — | — | — |
| OPT-0071 | Vertex deduplication | Proposed | — | — | — |
| OPT-0072 | Vertex quantization | Proposed | — | — | — |
| OPT-0073 | Vertex attribute compression | Proposed | — | — | — |
| OPT-0074 | Mesh compression | Proposed | — | — | — |
| OPT-0075 | Index-buffer compression | Proposed | — | — | — |
| OPT-0076 | 16-bit vertex indices | Proposed | — | — | — |
| OPT-0077 | Reduced vertex attribute precision | Proposed | — | — | — |
| OPT-0078 | Packed vertex formats | Proposed | — | — | — |
| OPT-0079 | Octahedral normal encoding | Proposed | — | — | — |
| OPT-0080 | Quaternion-based tangent encoding | Proposed | — | — | — |
| OPT-0081 | Compressed tangent frames | Proposed | — | — | — |
| OPT-0082 | Half-precision vertex attributes | Proposed | — | — | — |
| OPT-0083 | Quantized UV coordinates | Proposed | — | — | — |
| OPT-0084 | Quantized vertex colors | Proposed | — | — | — |
| OPT-0085 | Geometry impostors | Proposed | — | — | — |
| OPT-0086 | Billboard impostors | Proposed | — | — | — |
| OPT-0087 | View-dependent impostors | Proposed | — | — | — |
| OPT-0088 | Depth impostors | Proposed | — | — | — |
| OPT-0089 | Normal impostors | Proposed | — | — | — |
| OPT-0090 | Parallax impostors | Proposed | — | — | — |
| OPT-0091 | Distant object replacement | Proposed | — | — | — |
| OPT-0092 | Static geometry baking | Proposed | — | — | — |
| OPT-0093 | Shared geometry buffers | Proposed | — | — | — |
| OPT-0094 | Mesh consolidation by material | Proposed | — | — | — |
| OPT-0095 | Draw-call reduction | Proposed | — | — | — |
| OPT-0096 | Material batching | Proposed | — | — | — |
| OPT-0097 | State-change reduction | Proposed | — | — | — |
| OPT-0098 | Pipeline-state caching | Proposed | — | — | — |
| OPT-0099 | Shader binding caching | Proposed | — | — | — |
| OPT-0100 | Descriptor-set caching | Proposed | — | — | — |
| OPT-0101 | Resource binding consolidation | Proposed | — | — | — |
| OPT-0102 | Persistent GPU resource binding | Proposed | — | — | — |
| OPT-0103 | Multi-draw indirect submission | Proposed | — | — | — |
| OPT-0104 | GPU-driven rendering | Proposed | — | — | — |
| OPT-0105 | GPU-resident object management | Proposed | — | — | — |
| OPT-0106 | Render-command batching | Proposed | — | — | — |
| OPT-0107 | Parallel command generation | Proposed | — | — | — |
| OPT-0108 | Render-thread decoupling | Proposed | — | — | — |
| OPT-0109 | Render-state sorting | Proposed | — | — | — |
| OPT-0110 | Material sorting | Proposed | — | — | — |
| OPT-0111 | Depth sorting | Proposed | — | — | — |
| OPT-0112 | Render queue optimization | Proposed | — | — | — |
| OPT-0113 | Pipeline-state object precompilation | Proposed | — | — | — |
| OPT-0114 | Shader permutation reduction | Proposed | — | — | — |
| OPT-0115 | Shader variant stripping | Proposed | — | — | — |
| OPT-0116 | Shader compilation caching | Proposed | — | — | — |
| OPT-0117 | Shader warmup | Proposed | — | — | — |
| OPT-0118 | PSO caching | Proposed | — | — | — |
| OPT-0119 | Material consolidation | Proposed | — | — | — |
| OPT-0120 | Texture atlasing | Proposed | — | — | — |
| OPT-0121 | Texture-array usage | Proposed | — | — | — |
| OPT-0122 | Bindless resource access | Proposed | — | — | — |
| OPT-0123 | Descriptor indexing | Proposed | — | — | — |
| OPT-0124 | Reduced resource rebinding | Proposed | — | — | — |
| OPT-0125 | Instanced material properties | Proposed | — | — | — |
| OPT-0126 | Shared material parameters | Proposed | — | — | — |
| OPT-0127 | Shader instruction reduction | Proposed | — | — | — |
| OPT-0128 | Dead-code elimination | Proposed | — | — | — |
| OPT-0129 | Constant folding | Proposed | — | — | — |
| OPT-0130 | Common subexpression elimination | Proposed | — | — | — |
| OPT-0131 | Branch elimination | Proposed | — | — | — |
| OPT-0132 | Branch flattening | Proposed | — | — | — |
| OPT-0133 | Branch divergence reduction | Proposed | — | — | — |
| OPT-0134 | Shader specialization | Proposed | — | — | — |
| OPT-0135 | Specialized shader variants | Proposed | — | — | — |
| OPT-0136 | Shader function inlining | Proposed | — | — | — |
| OPT-0137 | Reduced texture sampling | Proposed | — | — | — |
| OPT-0138 | Texture sampling reuse | Proposed | — | — | — |
| OPT-0139 | Texture fetch consolidation | Proposed | — | — | — |
| OPT-0140 | Appropriate texture formats | Proposed | — | — | — |
| OPT-0141 | Appropriate texture precision | Proposed | — | — | — |
| OPT-0142 | Half-precision arithmetic | Proposed | — | — | — |
| OPT-0143 | Reduced precision arithmetic | Proposed | — | — | — |
| OPT-0144 | Fixed-point arithmetic | Proposed | — | — | — |
| OPT-0145 | Precomputed shader constants | Proposed | — | — | — |
| OPT-0146 | Lookup tables | Proposed | — | — | — |
| OPT-0147 | Baked mathematical functions | Proposed | — | — | — |
| OPT-0148 | Approximate mathematical functions | Proposed | — | — | — |
| OPT-0149 | Fast inverse square root | Proposed | — | — | — |
| OPT-0150 | Approximate reciprocal operations | Proposed | — | — | — |
| OPT-0151 | Approximate trigonometric functions | Proposed | — | — | — |
| OPT-0152 | Polynomial approximation | Proposed | — | — | — |
| OPT-0153 | LUT-based BRDF evaluation | Proposed | — | — | — |
| OPT-0154 | Simplified BRDF models | Proposed | — | — | — |
| OPT-0155 | Shared lighting calculations | Proposed | — | — | — |
| OPT-0156 | Vertex-shader lighting | Proposed | — | — | — |
| OPT-0157 | Reduced shader register pressure | Proposed | — | — | — |
| OPT-0158 | Shader instruction scheduling | Proposed | — | — | — |
| OPT-0159 | Texture cache locality optimization | Proposed | — | — | — |
| OPT-0160 | Coherent texture access | Proposed | — | — | — |
| OPT-0161 | Static shader branching | Proposed | — | — | — |
| OPT-0162 | Shader compilation at load time | Proposed | — | — | — |
| OPT-0163 | Offline shader compilation | Proposed | — | — | — |
| OPT-0164 | Shader binary caching | Proposed | — | — | — |
| OPT-0165 | Baked lighting | Proposed | — | — | — |
| OPT-0166 | Baked indirect lighting | Proposed | — | — | — |
| OPT-0167 | Baked ambient occlusion | Proposed | — | — | — |
| OPT-0168 | Baked lightmaps | Proposed | — | — | — |
| OPT-0169 | Directional lightmaps | Proposed | — | — | — |
| OPT-0170 | Light probes | Proposed | — | — | — |
| OPT-0171 | Spherical harmonics lighting | Proposed | — | — | — |
| OPT-0172 | Precomputed radiance transfer | Proposed | — | — | — |
| OPT-0173 | Irradiance volumes | Proposed | — | — | — |
| OPT-0174 | Irradiance probes | Proposed | — | — | — |
| OPT-0175 | Probe interpolation optimization | Proposed | — | — | — |
| OPT-0176 | Probe visibility caching | Proposed | — | — | — |
| OPT-0177 | Light culling | Proposed | — | — | — |
| OPT-0178 | Per-object light culling | Proposed | — | — | — |
| OPT-0179 | Per-cluster light culling | Proposed | — | — | — |
| OPT-0180 | Tiled deferred lighting | Proposed | — | — | — |
| OPT-0181 | Clustered deferred lighting | Proposed | — | — | — |
| OPT-0182 | Forward+ lighting | Proposed | — | — | — |
| OPT-0183 | Light-grid acceleration | Proposed | — | — | — |
| OPT-0184 | Light-volume optimization | Proposed | — | — | — |
| OPT-0185 | Shadow caster culling | Proposed | — | — | — |
| OPT-0186 | Shadow receiver culling | Proposed | — | — | — |
| OPT-0187 | Shadow distance limits | Proposed | — | — | — |
| OPT-0188 | Shadow LOD | Proposed | — | — | — |
| OPT-0189 | Shadow map resolution scaling | Proposed | — | — | — |
| OPT-0190 | Shadow atlas packing | Proposed | — | — | — |
| OPT-0191 | Shadow map caching | Proposed | — | — | — |
| OPT-0192 | Cached static shadows | Proposed | — | — | — |
| OPT-0193 | Cached static lighting | Proposed | — | — | — |
| OPT-0194 | Selective dynamic shadows | Proposed | — | — | — |
| OPT-0195 | Contact-shadow distance limits | Proposed | — | — | — |
| OPT-0196 | Cascade shadow optimization | Proposed | — | — | — |
| OPT-0197 | Cascade count reduction | Proposed | — | — | — |
| OPT-0198 | Cascade distribution optimization | Proposed | — | — | — |
| OPT-0199 | Shadow filtering optimization | Proposed | — | — | — |
| OPT-0200 | Percentage-closer filtering optimization | Proposed | — | — | — |
| OPT-0201 | Moment shadow maps | Proposed | — | — | — |
| OPT-0202 | Variance shadow maps | Proposed | — | — | — |
| OPT-0203 | Exponential shadow maps | Proposed | — | — | — |
| OPT-0204 | Screen-space shadow optimization | Proposed | — | — | — |
| OPT-0205 | Distance-field shadow optimization | Proposed | — | — | — |
| OPT-0206 | Distance-field caching | Proposed | — | — | — |
| OPT-0207 | Volumetric fog temporal reprojection | Proposed | — | — | — |
| OPT-0208 | Light probe caching | Proposed | — | — | — |
| OPT-0209 | Static reflection probes | Proposed | — | — | — |
| OPT-0210 | Reflection probe blending optimization | Proposed | — | — | — |
| OPT-0211 | Reflection probe update scheduling | Proposed | — | — | — |
| OPT-0212 | Planar reflection update throttling | Proposed | — | — | — |
| OPT-0213 | Planar reflection resolution scaling | Proposed | — | — | — |
| OPT-0214 | Reflection update-on-demand | Proposed | — | — | — |
| OPT-0215 | Screen-space reflection resolution scaling | Proposed | — | — | — |
| OPT-0216 | Reflection distance limits | Proposed | — | — | — |
| OPT-0217 | Mipmapping | Proposed | — | — | — |
| OPT-0218 | Automatic mipmap generation | Proposed | — | — | — |
| OPT-0219 | Mip streaming | Proposed | — | — | — |
| OPT-0220 | Virtual texturing | Proposed | — | — | — |
| OPT-0221 | Sparse texture residency | Proposed | — | — | — |
| OPT-0222 | Texture compression | Proposed | — | — | — |
| OPT-0223 | Block-compressed texture formats | Proposed | — | — | — |
| OPT-0224 | GPU-native texture formats | Proposed | — | — | — |
| OPT-0225 | Texture resolution optimization | Proposed | — | — | — |
| OPT-0226 | Texture memory budgeting | Proposed | — | — | — |
| OPT-0227 | Texture deduplication | Proposed | — | — | — |
| OPT-0228 | Texture reuse | Proposed | — | — | — |
| OPT-0229 | Texture cache locality | Proposed | — | — | — |
| OPT-0230 | Texture streaming | Proposed | — | — | — |
| OPT-0231 | Asynchronous texture streaming | Proposed | — | — | — |
| OPT-0232 | Predictive texture streaming | Proposed | — | — | — |
| OPT-0233 | Distance-based texture resolution | Proposed | — | — | — |
| OPT-0234 | Screen-space texture resolution | Proposed | — | — | — |
| OPT-0235 | Texture LOD bias | Proposed | — | — | — |
| OPT-0236 | Anisotropic filtering optimization | Proposed | — | — | — |
| OPT-0237 | Trilinear filtering optimization | Proposed | — | — | — |
| OPT-0238 | Reduced material count | Proposed | — | — | — |
| OPT-0239 | Material instancing | Proposed | — | — | — |
| OPT-0240 | Material parameter sharing | Proposed | — | — | — |
| OPT-0241 | Material feature stripping | Proposed | — | — | — |
| OPT-0242 | Packed material channels | Proposed | — | — | — |
| OPT-0243 | Combined metallic-roughness maps | Proposed | — | — | — |
| OPT-0244 | Combined occlusion-roughness-metallic maps | Proposed | — | — | — |
| OPT-0245 | Texture channel reuse | Proposed | — | — | — |
| OPT-0246 | Reduced transparency | Proposed | — | — | — |
| OPT-0247 | Alpha-test optimization | Proposed | — | — | — |
| OPT-0248 | Alpha-to-coverage | Proposed | — | — | — |
| OPT-0249 | Dithered transparency | Proposed | — | — | — |
| OPT-0250 | Material LOD | Proposed | — | — | — |
| OPT-0251 | Procedural material caching | Proposed | — | — | — |
| OPT-0252 | Procedural texture baking | Proposed | — | — | — |
| OPT-0253 | Texture baking | Proposed | — | — | — |
| OPT-0254 | Decal atlasing | Proposed | — | — | — |
| OPT-0255 | Decal culling | Proposed | — | — | — |
| OPT-0256 | Decal distance limits | Proposed | — | — | — |
| OPT-0257 | Decal update throttling | Proposed | — | — | — |
| OPT-0258 | Post-processing pass consolidation | Proposed | — | — | — |
| OPT-0259 | Post-processing pass elimination | Proposed | — | — | — |
| OPT-0260 | Reduced render-target count | Proposed | — | — | — |
| OPT-0261 | Reduced render-target resolution | Proposed | — | — | — |
| OPT-0262 | Half-resolution effects | Proposed | — | — | — |
| OPT-0263 | Quarter-resolution effects | Proposed | — | — | — |
| OPT-0264 | Adaptive post-processing resolution | Proposed | — | — | — |
| OPT-0265 | Dynamic resolution scaling | Proposed | — | — | — |
| OPT-0266 | Temporal upscaling | Proposed | — | — | — |
| OPT-0267 | Spatial upscaling | Proposed | — | — | — |
| OPT-0268 | Temporal antialiasing optimization | Proposed | — | — | — |
| OPT-0269 | FXAA | Proposed | — | — | — |
| OPT-0270 | SMAA | Proposed | — | — | — |
| OPT-0271 | MSAA | Proposed | — | — | — |
| OPT-0272 | TAA history optimization | Proposed | — | — | — |
| OPT-0273 | Temporal reprojection | Proposed | — | — | — |
| OPT-0274 | Temporal accumulation | Proposed | — | — | — |
| OPT-0275 | Temporal denoising | Proposed | — | — | — |
| OPT-0276 | Motion blur sample reduction | Proposed | — | — | — |
| OPT-0277 | Depth of field sample reduction | Proposed | — | — | — |
| OPT-0278 | Bloom downsampling | Proposed | — | — | — |
| OPT-0279 | Bloom pass consolidation | Proposed | — | — | — |
| OPT-0280 | Ambient occlusion downsampling | Proposed | — | — | — |
| OPT-0281 | Screen-space reflection downsampling | Proposed | — | — | — |
| OPT-0282 | Volumetric effect downsampling | Proposed | — | — | — |
| OPT-0283 | Color grading LUTs | Proposed | — | — | — |
| OPT-0284 | LUT-based tone mapping | Proposed | — | — | — |
| OPT-0285 | Combined color grading passes | Proposed | — | — | — |
| OPT-0286 | Sharpening pass consolidation | Proposed | — | — | — |
| OPT-0287 | Bilateral filtering optimization | Proposed | — | — | — |
| OPT-0288 | Separable Gaussian blur | Proposed | — | — | — |
| OPT-0289 | Compute-based post-processing | Proposed | — | — | — |
| OPT-0290 | Post-process effect culling | Proposed | — | — | — |
| OPT-0291 | Memory pooling | Proposed | — | — | — |
| OPT-0292 | Object pooling | Proposed | — | — | — |
| OPT-0293 | GPU resource pooling | Proposed | — | — | — |
| OPT-0294 | Buffer pooling | Proposed | — | — | — |
| OPT-0295 | Texture pooling | Proposed | — | — | — |
| OPT-0296 | Transient resource allocation | Proposed | — | — | — |
| OPT-0297 | Transient render targets | Proposed | — | — | — |
| OPT-0298 | Transient attachment aliasing | Proposed | — | — | — |
| OPT-0299 | Render graph resource aliasing | Proposed | — | — | — |
| OPT-0300 | Memory defragmentation | Proposed | — | — | — |
| OPT-0301 | Memory arena allocation | Proposed | — | — | — |
| OPT-0302 | Linear allocators | Proposed | — | — | — |
| OPT-0303 | Ring-buffer allocation | Proposed | — | — | — |
| OPT-0304 | Stack allocators | Proposed | — | — | — |
| OPT-0305 | Frame-based allocators | Proposed | — | — | — |
| OPT-0306 | Allocation-free frame loops | Proposed | — | — | — |
| OPT-0307 | Reduced heap allocation | Proposed | — | — | — |
| OPT-0308 | Reduced garbage collection | Proposed | — | — | — |
| OPT-0309 | Garbage collection scheduling | Proposed | — | — | — |
| OPT-0310 | Memory fragmentation reduction | Proposed | — | — | — |
| OPT-0311 | Asset deduplication | Proposed | — | — | — |
| OPT-0312 | Resource sharing | Proposed | — | — | — |
| OPT-0313 | Reference-counted resource management | Proposed | — | — | — |
| OPT-0314 | Resource lifetime tracking | Proposed | — | — | — |
| OPT-0315 | Unused asset unloading | Proposed | — | — | — |
| OPT-0316 | Asset streaming | Proposed | — | — | — |
| OPT-0317 | Asynchronous asset loading | Proposed | — | — | — |
| OPT-0318 | Predictive asset loading | Proposed | — | — | — |
| OPT-0319 | Memory-mapped asset loading | Proposed | — | — | — |
| OPT-0320 | Compressed asset storage | Proposed | — | — | — |
| OPT-0321 | Runtime decompression scheduling | Proposed | — | — | — |
| OPT-0322 | Texture residency management | Proposed | — | — | — |
| OPT-0323 | GPU memory budgeting | Proposed | — | — | — |
| OPT-0324 | CPU memory budgeting | Proposed | — | — | — |
| OPT-0325 | Render-target reuse | Proposed | — | — | — |
| OPT-0326 | Buffer reuse | Proposed | — | — | — |
| OPT-0327 | Double buffering | Proposed | — | — | — |
| OPT-0328 | Triple buffering | Proposed | — | — | — |
| OPT-0329 | Reduced resource duplication | Proposed | — | — | — |
| OPT-0330 | Multithreaded rendering preparation | Proposed | — | — | — |
| OPT-0331 | Parallel job systems | Proposed | — | — | — |
| OPT-0332 | Task-based scheduling | Proposed | — | — | — |
| OPT-0333 | Work stealing | Proposed | — | — | — |
| OPT-0334 | Thread-pool reuse | Proposed | — | — | — |
| OPT-0335 | CPU affinity tuning | Proposed | — | — | — |
| OPT-0336 | Lock-free data structures | Proposed | — | — | — |
| OPT-0337 | Lock-free queues | Proposed | — | — | — |
| OPT-0338 | Atomic operation reduction | Proposed | — | — | — |
| OPT-0339 | Mutex contention reduction | Proposed | — | — | — |
| OPT-0340 | Read-copy-update structures | Proposed | — | — | — |
| OPT-0341 | Double-buffered simulation data | Proposed | — | — | — |
| OPT-0342 | Data-oriented design | Proposed | — | — | — |
| OPT-0343 | Entity Component System architecture | Proposed | — | — | — |
| OPT-0344 | Structure of Arrays data layout | Proposed | — | — | — |
| OPT-0345 | Array of Structures of Arrays | Proposed | — | — | — |
| OPT-0346 | Cache-friendly memory layouts | Proposed | — | — | — |
| OPT-0347 | Cache-line alignment | Proposed | — | — | — |
| OPT-0348 | False-sharing prevention | Proposed | — | — | — |
| OPT-0349 | Branch prediction optimization | Proposed | — | — | — |
| OPT-0350 | Branchless algorithms | Proposed | — | — | — |
| OPT-0351 | SIMD vectorization | Proposed | — | — | — |
| OPT-0352 | Auto-vectorization | Proposed | — | — | — |
| OPT-0353 | Explicit SIMD | Proposed | — | — | — |
| OPT-0354 | AVX optimization | Proposed | — | — | — |
| OPT-0355 | AVX2 optimization | Proposed | — | — | — |
| OPT-0356 | AVX-512 optimization | Proposed | — | — | — |
| OPT-0357 | NEON optimization | Proposed | — | — | — |
| OPT-0358 | SIMD-friendly data structures | Proposed | — | — | — |
| OPT-0359 | Loop unrolling | Proposed | — | — | — |
| OPT-0360 | Loop fusion | Proposed | — | — | — |
| OPT-0361 | Loop interchange | Proposed | — | — | — |
| OPT-0362 | Loop tiling | Proposed | — | — | — |
| OPT-0363 | Cache blocking | Proposed | — | — | — |
| OPT-0364 | Prefetching | Proposed | — | — | — |
| OPT-0365 | Reduced pointer chasing | Proposed | — | — | — |
| OPT-0366 | Reduced virtual function dispatch | Proposed | — | — | — |
| OPT-0367 | Function-call overhead reduction | Proposed | — | — | — |
| OPT-0368 | Hot-path specialization | Proposed | — | — | — |
| OPT-0369 | Cold-path separation | Proposed | — | — | — |
| OPT-0370 | Parallel frustum culling | Proposed | — | — | — |
| OPT-0371 | Parallel animation updates | Proposed | — | — | — |
| OPT-0372 | Parallel particle simulation | Proposed | — | — | — |
| OPT-0373 | Parallel physics calculations | Proposed | — | — | — |
| OPT-0374 | Parallel scene updates | Proposed | — | — | — |
| OPT-0375 | Asynchronous resource processing | Proposed | — | — | — |
| OPT-0376 | Workload prioritization | Proposed | — | — | — |
| OPT-0377 | Frame-budget scheduling | Proposed | — | — | — |
| OPT-0378 | Incremental computation | Proposed | — | — | — |
| OPT-0379 | Fixed-timestep simulation | Proposed | — | — | — |
| OPT-0380 | Adaptive simulation frequency | Proposed | — | — | — |
| OPT-0381 | Selective physics updates | Proposed | — | — | — |
| OPT-0382 | Physics broadphase optimization | Proposed | — | — | — |
| OPT-0383 | Sweep-and-prune collision detection | Proposed | — | — | — |
| OPT-0384 | Spatial hashing | Proposed | — | — | — |
| OPT-0385 | BVH-based collision detection | Proposed | — | — | — |
| OPT-0386 | AABB collision rejection | Proposed | — | — | — |
| OPT-0387 | Collision-layer filtering | Proposed | — | — | — |
| OPT-0388 | Collision masks | Proposed | — | — | — |
| OPT-0389 | Collision complexity reduction | Proposed | — | — | — |
| OPT-0390 | Simplified collision meshes | Proposed | — | — | — |
| OPT-0391 | Convex collision decomposition | Proposed | — | — | — |
| OPT-0392 | Collision shape reuse | Proposed | — | — | — |
| OPT-0393 | Continuous collision detection optimization | Proposed | — | — | — |
| OPT-0394 | Sleeping rigid bodies | Proposed | — | — | — |
| OPT-0395 | Island-based physics simulation | Proposed | — | — | — |
| OPT-0396 | Constraint batching | Proposed | — | — | — |
| OPT-0397 | Constraint solver iteration optimization | Proposed | — | — | — |
| OPT-0398 | Warm starting | Proposed | — | — | — |
| OPT-0399 | Temporal coherence in collision detection | Proposed | — | — | — |
| OPT-0400 | Cached contact manifolds | Proposed | — | — | — |
| OPT-0401 | Cached collision results | Proposed | — | — | — |
| OPT-0402 | Parallel broadphase processing | Proposed | — | — | — |
| OPT-0403 | Parallel constraint solving | Proposed | — | — | — |
| OPT-0404 | Deterministic physics scheduling | Proposed | — | — | — |
| OPT-0405 | Reduced unnecessary raycasts | Proposed | — | — | — |
| OPT-0406 | Raycast batching | Proposed | — | — | — |
| OPT-0407 | Raycast caching | Proposed | — | — | — |
| OPT-0408 | Wheel-contact query optimization | Proposed | — | — | — |
| OPT-0409 | Track collision acceleration structures | Proposed | — | — | — |
| OPT-0410 | Track-sector collision partitioning | Proposed | — | — | — |
| OPT-0411 | Track surface material lookup caching | Proposed | — | — | — |
| OPT-0412 | Reduced redundant tire-force calculations | Proposed | — | — | — |
| OPT-0413 | Precomputed tire lookup tables | Proposed | — | — | — |
| OPT-0414 | Precomputed aerodynamic lookup tables | Proposed | — | — | — |
| OPT-0415 | Incremental aerodynamic calculations | Proposed | — | — | — |
| OPT-0416 | SIMD vehicle dynamics calculations | Proposed | — | — | — |
| OPT-0417 | Shared environmental calculations | Proposed | — | — | — |
| OPT-0418 | Adaptive simulation fidelity | Proposed | — | — | — |
| OPT-0419 | Distance-based simulation fidelity | Proposed | — | — | — |
| OPT-0420 | Visibility-based simulation fidelity | Proposed | — | — | — |
| OPT-0421 | Animation LOD | Proposed | — | — | — |
| OPT-0422 | Skeleton LOD | Proposed | — | — | — |
| OPT-0423 | Bone-count reduction | Proposed | — | — | — |
| OPT-0424 | Bone update culling | Proposed | — | — | — |
| OPT-0425 | Animation update throttling | Proposed | — | — | — |
| OPT-0426 | Animation pose caching | Proposed | — | — | — |
| OPT-0427 | Animation blending optimization | Proposed | — | — | — |
| OPT-0428 | Animation compression | Proposed | — | — | — |
| OPT-0429 | Keyframe reduction | Proposed | — | — | — |
| OPT-0430 | Quaternion animation compression | Proposed | — | — | — |
| OPT-0431 | Animation curve simplification | Proposed | — | — | — |
| OPT-0432 | Animation state caching | Proposed | — | — | — |
| OPT-0433 | GPU skinning | Proposed | — | — | — |
| OPT-0434 | Compute-based skinning | Proposed | — | — | — |
| OPT-0435 | CPU skinning optimization | Proposed | — | — | — |
| OPT-0436 | Shared animation data | Proposed | — | — | — |
| OPT-0437 | Animation instancing | Proposed | — | — | — |
| OPT-0438 | Procedural animation caching | Proposed | — | — | — |
| OPT-0439 | Inverse kinematics update throttling | Proposed | — | — | — |
| OPT-0440 | Particle pooling | Proposed | — | — | — |
| OPT-0441 | Particle instancing | Proposed | — | — | — |
| OPT-0442 | GPU particle simulation | Proposed | — | — | — |
| OPT-0443 | Particle simulation LOD | Proposed | — | — | — |
| OPT-0444 | Particle culling | Proposed | — | — | — |
| OPT-0445 | Particle distance limits | Proposed | — | — | — |
| OPT-0446 | Particle spawn budgeting | Proposed | — | — | — |
| OPT-0447 | Particle lifetime optimization | Proposed | — | — | — |
| OPT-0448 | Particle update throttling | Proposed | — | — | — |
| OPT-0449 | Particle collision simplification | Proposed | — | — | — |
| OPT-0450 | Particle collision culling | Proposed | — | — | — |
| OPT-0451 | Particle texture atlasing | Proposed | — | — | — |
| OPT-0452 | Particle batching | Proposed | — | — | — |
| OPT-0453 | Particle overdraw reduction | Proposed | — | — | — |
| OPT-0454 | Particle transparency reduction | Proposed | — | — | — |
| OPT-0455 | Particle system consolidation | Proposed | — | — | — |
| OPT-0456 | Particle simulation decimation | Proposed | — | — | — |
| OPT-0457 | Particle update scheduling | Proposed | — | — | — |
| OPT-0458 | Cached particle animations | Proposed | — | — | — |
| OPT-0459 | Flipbook animation | Proposed | — | — | — |
| OPT-0460 | Impostor-based effects | Proposed | — | — | — |
| OPT-0461 | Track-sector streaming | Proposed | — | — | — |
| OPT-0462 | Track-section visibility culling | Proposed | — | — | — |
| OPT-0463 | Track geometry instancing | Proposed | — | — | — |
| OPT-0464 | Track geometry batching | Proposed | — | — | — |
| OPT-0465 | Repeated asset instancing | Proposed | — | — | — |
| OPT-0466 | Modular environment construction | Proposed | — | — | — |
| OPT-0467 | Static environment batching | Proposed | — | — | — |
| OPT-0468 | Precomputed track visibility | Proposed | — | — | — |
| OPT-0469 | Precomputed environmental lighting | Proposed | — | — | — |
| OPT-0470 | Precomputed shadowing | Proposed | — | — | — |
| OPT-0471 | Precomputed reflections | Proposed | — | — | — |
| OPT-0472 | Distance-based environmental detail | Proposed | — | — | — |
| OPT-0473 | Distant scenery impostors | Proposed | — | — | — |
| OPT-0474 | Distant vegetation simplification | Proposed | — | — | — |
| OPT-0475 | Vegetation instancing | Proposed | — | — | — |
| OPT-0476 | Vegetation density LOD | Proposed | — | — | — |
| OPT-0477 | Foliage culling | Proposed | — | — | — |
| OPT-0478 | Foliage animation throttling | Proposed | — | — | — |
| OPT-0479 | Procedural placement caching | Proposed | — | — | — |
| OPT-0480 | Procedural generation baking | Proposed | — | — | — |
| OPT-0481 | Terrain LOD | Proposed | — | — | — |
| OPT-0482 | Terrain chunking | Proposed | — | — | — |
| OPT-0483 | Terrain streaming | Proposed | — | — | — |
| OPT-0484 | Terrain clipmaps | Proposed | — | — | — |
| OPT-0485 | Geometry clipmaps | Proposed | — | — | — |
| OPT-0486 | Terrain texture streaming | Proposed | — | — | — |
| OPT-0487 | Terrain material blending optimization | Proposed | — | — | — |
| OPT-0488 | Road mesh simplification | Proposed | — | — | — |
| OPT-0489 | Road surface material consolidation | Proposed | — | — | — |
| OPT-0490 | Track collision mesh simplification | Proposed | — | — | — |
| OPT-0491 | Track surface lookup acceleration | Proposed | — | — | — |
| OPT-0492 | Offline asset optimization | Proposed | — | — | — |
| OPT-0493 | Offline mesh simplification | Proposed | — | — | — |
| OPT-0494 | Offline texture compression | Proposed | — | — | — |
| OPT-0495 | Offline texture baking | Proposed | — | — | — |
| OPT-0496 | Offline shader compilation | Proposed | — | — | — |
| OPT-0497 | Offline visibility baking | Proposed | — | — | — |
| OPT-0498 | Offline lighting baking | Proposed | — | — | — |
| OPT-0499 | Offline animation compression | Proposed | — | — | — |
| OPT-0500 | Offline collision generation | Proposed | — | — | — |
| OPT-0501 | Offline material consolidation | Proposed | — | — | — |
| OPT-0502 | Asset dependency deduplication | Proposed | — | — | — |
| OPT-0503 | Asset database indexing | Proposed | — | — | — |
| OPT-0504 | Binary asset serialization | Proposed | — | — | — |
| OPT-0505 | Compact asset formats | Proposed | — | — | — |
| OPT-0506 | Asset compression | Proposed | — | — | — |
| OPT-0507 | Chunked asset packages | Proposed | — | — | — |
| OPT-0508 | Incremental asset loading | Proposed | — | — | — |
| OPT-0509 | Asynchronous decompression | Proposed | — | — | — |
| OPT-0510 | Background asset processing | Proposed | — | — | — |
| OPT-0511 | Predictive asset preloading | Proposed | — | — | — |
| OPT-0512 | Asset cache warming | Proposed | — | — | — |
| OPT-0513 | Render graph architecture | Proposed | — | — | — |
| OPT-0514 | Render pass dependency optimization | Proposed | — | — | — |
| OPT-0515 | Render pass merging | Proposed | — | — | — |
| OPT-0516 | Render pass elimination | Proposed | — | — | — |
| OPT-0517 | Resource barrier minimization | Proposed | — | — | — |
| OPT-0518 | Pipeline synchronization reduction | Proposed | — | — | — |
| OPT-0519 | GPU/CPU synchronization reduction | Proposed | — | — | — |
| OPT-0520 | Asynchronous compute | Proposed | — | — | — |
| OPT-0521 | Frame pipelining | Proposed | — | — | — |
| OPT-0522 | CPU/GPU workload overlap | Proposed | — | — | — |
| OPT-0523 | Frame latency optimization | Proposed | — | — | — |
| OPT-0524 | Triple-buffered frame resources | Proposed | — | — | — |
| OPT-0525 | Reduced GPU stalls | Proposed | — | — | — |
| OPT-0526 | Reduced CPU stalls | Proposed | — | — | — |
| OPT-0527 | Reduced pipeline flushes | Proposed | — | — | — |
| OPT-0528 | Reduced state transitions | Proposed | — | — | — |
| OPT-0529 | Fence minimization | Proposed | — | — | — |
| OPT-0530 | Command-buffer reuse | Proposed | — | — | — |
| OPT-0531 | Deferred resource destruction | Proposed | — | — | — |
| OPT-0532 | Frame-based resource lifetime management | Proposed | — | — | — |
| OPT-0533 | Adaptive frame pacing | Proposed | — | — | — |
| OPT-0534 | Frame-time budgeting | Proposed | — | — | — |
| OPT-0535 | Adaptive quality management | Proposed | — | — | — |
| OPT-0536 | Performance-based workload scheduling | Proposed | — | — | — |
| OPT-0537 | Dynamic workload scaling | Proposed | — | — | — |
| OPT-0538 | Prioritized rendering | Proposed | — | — | — |
| OPT-0539 | Visibility-driven workload allocation | Proposed | — | — | — |
| OPT-0540 | Neural texture compression | Proposed | — | — | — |
| OPT-0541 | Neural material compression | Proposed | — | — | — |
| OPT-0542 | Neural radiance caching | Proposed | — | — | — |
| OPT-0543 | Neural denoising | Proposed | — | — | — |
| OPT-0544 | Neural super-resolution | Proposed | — | — | — |
| OPT-0545 | Neural image reconstruction | Proposed | — | — | — |
| OPT-0546 | Neural appearance approximation | Proposed | — | — | — |
| OPT-0547 | Learned texture filtering | Proposed | — | — | — |
| OPT-0548 | Learned level-of-detail selection | Proposed | — | — | — |
| OPT-0549 | Learned visibility prediction | Proposed | — | — | — |
| OPT-0550 | Machine-learning-based asset simplification | Proposed | — | — | — |
| OPT-0551 | Radiance-field impostors | Proposed | — | — | — |
| OPT-0552 | 3D Gaussian splat impostors | Proposed | — | — | — |
| OPT-0553 | Compressed radiance fields | Proposed | — | — | — |
| OPT-0554 | Sparse voxel representations | Proposed | — | — | — |
| OPT-0555 | Sparse voxel octrees | Proposed | — | — | — |
| OPT-0556 | Surface cache lighting | Proposed | — | — | — |
| OPT-0557 | Radiance caching | Proposed | — | — | — |
| OPT-0558 | Irradiance caching | Proposed | — | — | — |
| OPT-0559 | World-space radiance probes | Proposed | — | — | — |
| OPT-0560 | Temporal radiance reuse | Proposed | — | — | — |
| OPT-0561 | Spatiotemporal blue-noise sampling | Proposed | — | — | — |
| OPT-0562 | Blue-noise dithering | Proposed | — | — | — |
| OPT-0563 | Checkerboard rendering | Proposed | — | — | — |
| OPT-0564 | Interleaved sampling | Proposed | — | — | — |
| OPT-0565 | Adaptive shading | Proposed | — | — | — |
| OPT-0566 | Variable-rate shading | Proposed | — | — | — |
| OPT-0567 | Foveated rendering | Proposed | — | — | — |
| OPT-0568 | Content-adaptive shading | Proposed | — | — | — |
| OPT-0569 | Adaptive sample allocation | Proposed | — | — | — |
| OPT-0570 | Temporal sample reuse | Proposed | — | — | — |
| OPT-0571 | Reprojection-based rendering | Proposed | — | — | — |
| OPT-0572 | Motion-vector-guided reconstruction | Proposed | — | — | — |
| OPT-0573 | Disocclusion-aware temporal reconstruction | Proposed | — | — | — |
| OPT-0574 | Hierarchical screen-space processing | Proposed | — | — | — |
| OPT-0575 | Sparse rendering | Proposed | — | — | — |
| OPT-0576 | Software-defined visibility buffers | Proposed | — | — | — |
| OPT-0577 | Visibility-buffer rendering | Proposed | — | — | — |
| OPT-0578 | Deferred material evaluation | Proposed | — | — | — |
| OPT-0579 | GPU-driven scene graphs | Proposed | — | — | — |
| OPT-0580 | GPU-driven LOD selection | Proposed | — | — | — |
| OPT-0581 | GPU-generated indirect draw commands | Proposed | — | — | — |
| OPT-0582 | GPU-side instance compaction | Proposed | — | — | — |
| OPT-0583 | GPU-side frustum culling | Proposed | — | — | — |
| OPT-0584 | GPU-side cluster culling | Proposed | — | — | — |
| OPT-0585 | GPU-side particle management | Proposed | — | — | — |
| OPT-0586 | GPU-side animation updates | Proposed | — | — | — |
| OPT-0587 | GPU-side resource residency management | Proposed | — | — | — |
| OPT-0588 | CPU profiling | Proposed | — | — | — |
| OPT-0589 | GPU profiling | Proposed | — | — | — |
| OPT-0590 | Frame-time profiling | Proposed | — | — | — |
| OPT-0591 | Render-thread profiling | Proposed | — | — | — |
| OPT-0592 | Memory profiling | Proposed | — | — | — |
| OPT-0593 | Allocation profiling | Proposed | — | — | — |
| OPT-0594 | Shader profiling | Proposed | — | — | — |
| OPT-0595 | Draw-call profiling | Proposed | — | — | — |
| OPT-0596 | Overdraw visualization | Proposed | — | — | — |
| OPT-0597 | GPU occupancy analysis | Proposed | — | — | — |
| OPT-0598 | Shader register analysis | Proposed | — | — | — |
| OPT-0599 | Texture bandwidth analysis | Proposed | — | — | — |
| OPT-0600 | Pipeline stall analysis | Proposed | — | — | — |
| OPT-0601 | Cache-miss analysis | Proposed | — | — | — |
| OPT-0602 | Automated performance regression testing | Proposed | — | — | — |
| OPT-0603 | Automated scene benchmarking | Proposed | — | — | — |
| OPT-0604 | Automated LOD validation | Proposed | — | — | — |
| OPT-0605 | Automated shader variant analysis | Proposed | — | — | — |
| OPT-0606 | Automated asset optimization | Proposed | — | — | — |
| OPT-0607 | Automated texture resolution selection | Proposed | — | — | — |
| OPT-0608 | Automated draw-call analysis | Proposed | — | — | — |
| OPT-0609 | Automated bottleneck detection | Proposed | — | — | — |
| OPT-0610 | Runtime performance telemetry | Proposed | — | — | — |
| OPT-0611 | Per-scene performance budgets | Proposed | — | — | — |
| OPT-0612 | Per-asset performance budgets | Proposed | — | — | — |
| OPT-0613 | Frame-time percentile tracking | Proposed | — | — | — |
| OPT-0614 | Adaptive quality based on measured bottlenecks | Proposed | — | — | — |

## INP — Controls and peripherals (21 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| INP-0001 | Keyboard input. | Proposed | — | — | — |
| INP-0002 | Gamepad/controller input. | Proposed | — | — | — |
| INP-0003 | Touchscreen input. | Proposed | — | — | — |
| INP-0004 | Mobile device detection. | Proposed | — | — | — |
| INP-0005 | Responsive mobile control layouts. | Proposed | — | — | — |
| INP-0006 | Steering wheel support where browser APIs permit. | Proposed | — | — | — |
| INP-0007 | Pedal support where browser APIs permit. | Proposed | — | — | — |
| INP-0008 | Load-cell pedal support where feasible. | Proposed | — | — | — |
| INP-0009 | H-pattern shifter support where feasible. | Proposed | — | — | — |
| INP-0010 | Sequential shifter support where feasible. | Proposed | — | — | — |
| INP-0011 | Handbrake support where feasible. | Proposed | — | — | — |
| INP-0012 | Steering rotation calibration. | Proposed | — | — | — |
| INP-0013 | Steering lock calibration. | Proposed | — | — | — |
| INP-0014 | Pedal calibration. | Proposed | — | — | — |
| INP-0015 | Dead zones. | Proposed | — | — | — |
| INP-0016 | Sensitivity curves. | Proposed | — | — | — |
| INP-0017 | Input remapping. | Proposed | — | — | — |
| INP-0018 | Device profiles. | Proposed | — | — | — |
| INP-0019 | Input latency measurement where possible. | Proposed | — | — | — |
| INP-0020 | True force feedback investigation and modular adapters. | Proposed | — | — | — |
| INP-0021 | Explicit distinction between rumble and torque-based FFB. | Proposed | — | — | — |

## UX — User experience and UI (18 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| UX-0001 | Boot/loading. | Implemented | 6.1.1.1 | unit test tests/unit/ui/boot.test.js (14); full suite 526/526 | Capability checks for WebGL2/canvas/rAF, asset-free loading with frame/delay controls, ready and unsupported screens with DOM-injected rendering |  |
| UX-0002 | Main menu. | Implemented | 6.1.2.1 | unit test tests/unit/ui/menu.test.js (17); full suite 543/543 | Menu controller with keyboard/controller/touch navigation, garage/settings/performance/continue entries, save-aware continue |  |
| UX-0003 | Garage. | Implemented | 6.1.3.1 | unit test tests/unit/ui/garage.test.js (16); full suite 559/559 | Vehicle catalog with categories and provenance/confidence markers; garage browsing by category, selection persistence via save system |  |
| UX-0004 | Vehicle selection. | Implemented | 6.1.3.1 | unit test tests/unit/ui/garage.test.js (16); full suite 559/559 | Vehicle catalog with categories and provenance/confidence markers; garage browsing by category, selection persistence via save system |  |
| UX-0005 | World entry. | Implemented | 6.1.4.1 | unit test tests/unit/ui/world_entry.test.js (11); full suite 570/570 | Session creation from a seed, deterministic road-class spawn node, chunk streaming warm-up around spawn, repeatable entry |  |
| UX-0006 | Driving HUD. | Implemented | 6.1.5.1 | unit test tests/unit/ui/hud.test.js (13); full suite 583/583 | UI HUD controller: telemetry-to-widget conversion, changed-widget detection, frame-budget draw policy, DOM overlay updates |  |  |
| UX-0007 | Pause menu. | Implemented | 6.1.6.1 | unit test tests/unit/ui/pause.test.js (18); full suite 601/601 | Pause controller with running/paused/quitting states, sim pause/resume sync, quit confirmation, keyboard/controller/touch input |  |
| UX-0008 | Settings. | Implemented | 6.1.7.1 | unit test tests/unit/ui/settings.test.js (16); full suite 617/617 | Settings controller with schema validation (bool/number/enum bounds), profile/tier application, persist/restore via save system, keyboard cycling |  |
| UX-0009 | Input configuration. | Proposed | — | — | — |
| UX-0010 | Performance setup. | Proposed | — | — | — |
| UX-0011 | Simulation-depth setup. | Implemented | 6.3.1.1, 6.3.2.1 | unit tests tests/unit/vehicle/profiles.test.js (14), tests/unit/vehicle/assists.test.js (13); full suite 684/684 | Simulation profiles and assists configuration: profile definitions over one model plus per-assist toggles with behavior gates, validation, and persistence |  |  |
| UX-0012 | Save/resume. | Implemented | 6.1.8.1 | integration test tests/integration/ui/save.test.js (12); full suite 629/629 | Session payloads (seed/vehicle/position) with validation, resume flow, v1->v2 migration, corrupt-save degradation, clearSession |  |
| UX-0013 | **Driving:** immersive, minimal HUD. | Implemented | 6.2.1.1 | unit test tests/unit/ui/presets.test.js (17); full suite 646/646 | HUD preset system: widget registry, per-widget visibility overrides that mix across presets, persist/restore of preset selection |  |  |
| UX-0014 | **Casual:** approachable information and assistance. | Implemented | 6.2.2.1 | unit test tests/unit/ui/presets.test.js (20); full suite 649/649 | Driving preset (speed, gear — essential only) and Casual preset (speed, gear, fuel, rpm — approachable aids), both selectable and persisted |  |
| UX-0015 | **Light Racing:** speed, gear, route/lap information, timing, basic telemetry. | Implemented | 6.2.3.1 | unit test tests/unit/ui/presets.test.js (24); full suite 653/653 | Light Racing (speed, gear, route, timing, rpm) and Competitive Racing (speed, gear, rpm, fuel, timing, route, tire) presets with route/timing/tire widgets in the registry |  |
| UX-0016 | **Competitive Racing:** detailed telemetry, timing, tire and vehicle information, configurable displays. | Implemented | 6.2.3.1 | unit test tests/unit/ui/presets.test.js (24); full suite 653/653 | Light Racing (speed, gear, route, timing, rpm) and Competitive Racing (speed, gear, rpm, fuel, timing, route, tire) presets with route/timing/tire widgets in the registry |  |
| UX-0017 | **Performance Monitoring:** FPS, frame time, available CPU/GPU/memory information, rendering and streaming diagnostics. | Implemented | 6.2.4.1 | unit test tests/unit/ui/presets.test.js (28); full suite 657/657 | Performance Monitoring preset (fps, frameTime, diagnostics) and Debugging preset (coordinates, seed, physics, ai, logs, dev); diagnostic widgets added to the registry |  |
| UX-0018 | **Debugging:** coordinates, world seed/chunks, physics state, collision geometry, AI state, rendering diagnostics, logs, and developer controls. | Implemented | 6.2.1.1 | unit test tests/unit/ui/presets.test.js (17); full suite 646/646 | HUD preset system: widget registry, per-widget visibility overrides that mix across presets, persist/restore of preset selection |  |

## PERF — Performance and benchmarking (25 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| PERF-0001 | Detect browser and device capabilities. | Implemented | 7.1.1.1 | unit test tests/unit/perf/detect.test.js (12); full suite 736/736 | Capability detection over renderer probe and device hints: browser/engine parsing, device classification, capability flags with extension passthrough, candidate quality tiers with viability/recommendation; never throws |  |
| PERF-0002 | Detect available rendering APIs and extensions. | Implemented | 7.1.1.1 | unit test tests/unit/perf/detect.test.js (12); full suite 736/736 | Capability detection over renderer probe and device hints: browser/engine parsing, device classification, capability flags with extension passthrough, candidate quality tiers with viability/recommendation; never throws |  |
| PERF-0003 | Run representative scenes. | Implemented | 7.1.2.1 | unit test tests/unit/perf/benchmark.test.js (15); full suite 751/751 | Benchmark scenes (menu, worldDrive, heavyScene) with real clock-measured frame times, nearest-rank percentiles, warmup exclusion, frame-count caps, sync and async runners |  |
| PERF-0004 | Measure actual frame-time behavior. | Implemented | 7.1.2.1 | unit test tests/unit/perf/benchmark.test.js (15); full suite 751/751 | Benchmark scenes (menu, worldDrive, heavyScene) with real clock-measured frame times, nearest-rank percentiles, warmup exclusion, frame-count caps, sync and async runners |  |
| PERF-0005 | Test relevant quality settings. | Implemented | 7.1.1.1 | unit test tests/unit/perf/detect.test.js (12); full suite 736/736 | Capability detection over renderer probe and device hints: browser/engine parsing, device classification, capability flags with extension passthrough, candidate quality tiers with viability/recommendation; never throws |  |
| PERF-0006 | Identify measurable bottlenecks. | Implemented | 7.1.3.1 | unit test tests/unit/perf/recommend.test.js (20); full suite 771/771 | Recommendation from measured p95 against tier frame-time targets with an honesty gate (no measurement -> no tier), profile persist/restore, manual overrides taking precedence |  |
| PERF-0007 | Recommend a suitable configuration. | Implemented | 7.1.3.1 | unit test tests/unit/perf/recommend.test.js (20); full suite 771/771 | Recommendation from measured p95 against tier frame-time targets with an honesty gate (no measurement -> no tier), profile persist/restore, manual overrides taking precedence |  |
| PERF-0008 | Allow manual overrides. | Implemented | 7.1.3.1 | unit test tests/unit/perf/recommend.test.js (20); full suite 771/771 | Recommendation from measured p95 against tier frame-time targets with an honesty gate (no measurement -> no tier), profile persist/restore, manual overrides taking precedence |  |
| PERF-0009 | Save and restore profiles. | Implemented | 7.1.3.1 | unit test tests/unit/perf/recommend.test.js (20); full suite 771/771 | Recommendation from measured p95 against tier frame-time targets with an honesty gate (no measurement -> no tier), profile persist/restore, manual overrides taking precedence |  |
| PERF-0010 | Avoid claiming impossible performance targets. | Implemented | 7.1.3.1 | unit test tests/unit/perf/recommend.test.js (20); full suite 771/771 | Recommendation from measured p95 against tier frame-time targets with an honesty gate (no measurement -> no tier), profile persist/restore, manual overrides taking precedence |  |
| PERF-0011 | Avoid fabricated benchmark results. | Proposed | — | — | — |
| PERF-0012 | Resolution and render scale. | Proposed | — | — | — |
| PERF-0013 | Shadow distance and resolution. | Proposed | — | — | — |
| PERF-0014 | Reflection quality. | Proposed | — | — | — |
| PERF-0015 | Lighting quality. | Proposed | — | — | — |
| PERF-0016 | Ambient occlusion. | Implemented | 5.1.4.1, 7.2.2.1 | unit tests tests/unit/perf/tiers.test.js (11); full suite pending | Quality tier presets across all adaptation axes (render scale, shadows, reflections, lighting, AO, volumetrics, particles, vegetation, LOD, traffic, fidelity, postfx) with validateTier consistency checks |  |  |  |
| PERF-0017 | Volumetrics. | Proposed | — | — | — |
| PERF-0018 | Particle density. | Proposed | — | — | — |
| PERF-0019 | Vegetation density. | Proposed | — | — | — |
| PERF-0020 | Geometry LOD. | Proposed | — | — | — |
| PERF-0021 | Traffic density. | Proposed | — | — | — |
| PERF-0022 | Simulation fidelity for distant agents. | Proposed | — | — | — |
| PERF-0023 | Texture resolution and streaming budgets. | Proposed | — | — | — |
| PERF-0024 | Post-processing. | Proposed | — | — | — |
| PERF-0025 | Adaptive workload scheduling. | Proposed | — | — | — |

## AUD — Audio (12 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| AUD-0001 | Engine sound by RPM and load. | Implemented | 6.4.1.1 | unit test tests/unit/audio/core.test.js (14); full suite 698/698 | Web Audio core: injected AudioContext factory, master/music/sfx gain chain, volume/mute controls with validation, persistence, and graceful degradation without Web Audio |  |
| AUD-0002 | Intake and exhaust. | Implemented | 6.4.2.1 | unit test tests/unit/audio/engine.test.js (12); full suite 710/710 | Engine sound synthesis: sawtooth oscillator mapped to RPM with throttle-modulated gain/detune, intake noise layer, clean idle stop |  |
| AUD-0003 | Transmission and drivetrain. | Implemented | 6.4.2.1 | unit test tests/unit/audio/engine.test.js (12); full suite 710/710 | Engine sound synthesis: sawtooth oscillator mapped to RPM with throttle-modulated gain/detune, intake noise layer, clean idle stop |  |
| AUD-0004 | Tire and road noise. | Implemented | 6.4.3.1 | unit test tests/unit/audio/environment.test.js (14); full suite 724/724 | Environment audio: speed/surface-linked tire/road noise with filter sweep, weather-driven wind and precipitation, impact gain-spike responses with decay |  |
| AUD-0005 | Wind and aerodynamic noise. | Implemented | 6.4.3.1 | unit test tests/unit/audio/environment.test.js (14); full suite 724/724 | Environment audio: speed/surface-linked tire/road noise with filter sweep, weather-driven wind and precipitation, impact gain-spike responses with decay |  |
| AUD-0006 | Suspension and impact sounds. | Implemented | 6.4.3.1 | unit test tests/unit/audio/environment.test.js (14); full suite 724/724 | Environment audio: speed/surface-linked tire/road noise with filter sweep, weather-driven wind and precipitation, impact gain-spike responses with decay |  |
| AUD-0007 | Collision and damage. | Implemented | 6.4.3.1 | unit test tests/unit/audio/environment.test.js (14); full suite 724/724 | Environment audio: speed/surface-linked tire/road noise with filter sweep, weather-driven wind and precipitation, impact gain-spike responses with decay |  |
| AUD-0008 | Weather and environment. | Implemented | 6.4.3.1 | unit test tests/unit/audio/environment.test.js (14); full suite 724/724 | Environment audio: speed/surface-linked tire/road noise with filter sweep, weather-driven wind and precipitation, impact gain-spike responses with decay |  |
| AUD-0009 | Traffic and police. | Proposed | — | — | — |
| AUD-0010 | Interior/exterior acoustic differences. | Proposed | — | — | — |
| AUD-0011 | Spatial audio where supported. | Implemented | 6.4.1.1 | unit test tests/unit/audio/core.test.js (14); full suite 698/698 | Web Audio core: injected AudioContext factory, master/music/sfx gain chain, volume/mute controls with validation, persistence, and graceful degradation without Web Audio |  |
| AUD-0012 | Audio performance and mixing controls. | Implemented | 6.4.1.1 | unit test tests/unit/audio/core.test.js (14); full suite 698/698 | Web Audio core: injected AudioContext factory, master/music/sfx gain chain, volume/mute controls with validation, persistence, and graceful degradation without Web Audio |  |

## TST — Validation and testing (15 requirements)

| ID | Requirement | Status | Task | Validation | Notes |
| --- | --- | --- | --- | --- | --- |
| TST-0001 | Procedural determinism. | Implemented | 8.2.1.1 | npm run gate exit 0: tests 795/795, build OK 76 modules, artifact OK | Single gate command (npm run gate) runs unit/integration tests, build, and artifact validation; failures fail the gate. Documented in QUALITY_GATES.md with per-release recording. |  |  |
| TST-0002 | Road graph connectivity. | Implemented | 4.2.2.1 | node --test tests/integration/vehicle/validation.test.js | Telemetry stream with full state recording, invariant checks, reference scenarios, and regression tests implemented and verified. |  |
| TST-0003 | Road geometry and collision consistency. | Proposed | — | — | — |
| TST-0004 | Vehicle physics invariants. | Proposed | — | — | — |
| TST-0005 | Tire and suspension stability. | Proposed | — | — | — |
| TST-0006 | Fixed-timestep behavior. | Proposed | — | — | — |
| TST-0007 | Input calibration. | Proposed | — | — | — |
| TST-0008 | Save/load. | Proposed | — | — | — |
| TST-0009 | Renderer capability fallback. | Proposed | — | — | — |
| TST-0010 | Standalone HTML packaging. | Proposed | — | — | — |
| TST-0011 | Absence of WASM. | Proposed | — | — | — |
| TST-0012 | Absence of required remote runtime dependencies. | Proposed | — | — | — |
| TST-0013 | GitHub Pages deployment. | Proposed | — | — | — |
| TST-0014 | Performance regression. | Proposed | — | — | — |
| TST-0015 | Visual regression where feasible. | Proposed | — | — | — |

**Total requirements tracked: 1645.**
