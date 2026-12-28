# DRIVE AMERICA — COMPLETE PRODUCT AND TECHNICAL SPECIFICATION

**Status:** Living authoritative specification  
**Project:** Drive America  
**Production target:** One self-contained, non-WASM HTML file  
**Primary environment:** Procedurally generated American public-road world  
**Hosting target:** Static GitHub Pages

> This document is the product requirements source of truth. Preserve individual requirements, even when they overlap or are not yet implementable. Do not replace detailed inventories with broad summaries. Expand this document as requirements are decomposed and validated.

## 1. Product vision

Drive America is a realistic, non-cartoonish, open-world American driving simulator. It prioritizes believable public-road driving, vehicle behavior, environmental detail, traffic, police, and a game-first experience.

The product must support a broad spectrum from accessible casual driving to demanding simulation.

The project must retain the full long-term vision. Engineering constraints determine implementation strategy and compatibility, not whether a requirement is worth preserving.

## 2. Hard constraints

- **SYS-0001** Final deliverable is one self-contained HTML file.
- **SYS-0002** No WASM in the shipped game.
- **SYS-0003** No required backend, remote runtime dependency, external asset directory, or network connection.
- **SYS-0004** GitHub Pages static hosting compatibility.
- **SYS-0005** Primary world content is procedurally generated, deterministic, and streamable.
- **SYS-0006** Evaluate Godot first, but reject any browser export that requires WASM.
- **SYS-0007** Evaluate non-WASM browser rendering options through working prototypes and measurements.
- **SYS-0008** Support multiple hardware tiers with capability detection and fallbacks.
- **SYS-0009** Maintain a game-first interface rather than a conventional website.
- **SYS-0010** Maintain asset provenance and do not publicly redistribute uncleared assets.

## 3. World and road environment

### 3.1 Environment types

- **WRL-0001** Interstate highways.
- **WRL-0002** Limited-access highways.
- **WRL-0003** Highway interchanges.
- **WRL-0004** Rural roads.
- **WRL-0005** Scenic roads.
- **WRL-0006** Mountain roads.
- **WRL-0007** City streets.
- **WRL-0008** Suburban streets.
- **WRL-0009** Residential neighborhoods.
- **WRL-0010** Small towns.
- **WRL-0011** Commercial districts.
- **WRL-0012** Industrial areas.
- **WRL-0013** Forests.
- **WRL-0014** Deserts.
- **WRL-0015** Countryside.
- **WRL-0016** Open natural areas.

### 3.2 Procedural generation

- **WRL-0017** Deterministic world seeds.
- **WRL-0018** Road hierarchy generation.
- **WRL-0019** Connected road networks.
- **WRL-0020** Highway and interchange generation.
- **WRL-0021** Arterial, collector, and local road generation.
- **WRL-0022** Intersection generation.
- **WRL-0023** Terrain generation.
- **WRL-0024** Elevation and grade generation.
- **WRL-0025** Bridge and tunnel placement.
- **WRL-0026** City and town layout generation.
- **WRL-0027** Roadside object placement.
- **WRL-0028** Vegetation distribution.
- **WRL-0029** Building and district variation.
- **WRL-0030** Procedural road markings and signs.
- **WRL-0031** Surface and material variation.
- **WRL-0032** Chunk generation and streaming.
- **WRL-0033** Predictive chunk loading.
- **WRL-0034** Deterministic regeneration.
- **WRL-0035** Consistent rendering, collision, navigation, and road-surface data.

Exact real-world road replication may be explored as a distinct optional mode. It must not displace procedural generation as the primary world architecture.

### 3.3 Traffic and police

- **WRL-0036** Civilian traffic.
- **WRL-0037** Lane following.
- **WRL-0038** Lane changes.
- **WRL-0039** Intersections and right-of-way.
- **WRL-0040** Traffic lights and signs.
- **WRL-0041** Merging and yielding.
- **WRL-0042** Traffic density variation.
- **WRL-0043** Vehicle routing.
- **WRL-0044** Traffic spawning and despawning.
- **WRL-0045** Police vehicles.
- **WRL-0046** Police driving behavior.
- **WRL-0047** Law-enforcement interactions.
- **WRL-0048** Pursuit behavior where implemented.
- **WRL-0049** Traffic and police performance LOD.

## 4. Vehicles

### 4.1 Vehicle selection

Support a broad and recognizable selection of real-world vehicle types:
- **VEH-0001** American muscle.
- **VEH-0002** Supercars.
- **VEH-0003** Daily drivers.
- **VEH-0004** German performance vehicles.
- **VEH-0005** Japanese sports cars.
- **VEH-0006** Other relevant vehicle categories.

Track manufacturer, model, year/trim where verified, source, and confidence level for vehicle specifications.

Do not invent real specifications and present them as verified.

### 4.2 Vehicle presentation

- **VEH-0007** Exterior vehicle models.
- **VEH-0008** Interior and cockpit models.
- **VEH-0009** Dashboard and instruments.
- **VEH-0010** Functional lights.
- **VEH-0011** Animated mechanical components.
- **VEH-0012** Visible suspension movement.
- **VEH-0013** Tire deformation.
- **VEH-0014** Brake-disc rotation and glow.
- **VEH-0015** Wheel rotation and blur.
- **VEH-0016** Vehicle reflections.
- **VEH-0017** Paint finishes.
- **VEH-0018** Dirt, scratches, and damage.
- **VEH-0019** Glass and windshield effects.
- **VEH-0020** Vehicle-specific visual characteristics.

## 5. Rendering and graphics inventory

The following catalog must be preserved as individual requirements. Techniques may be alternatives, platform-dependent, experimental, or unsuitable for a particular renderer. Record those relationships rather than deleting entries.

### 5.1 Materials, textures, and surface construction

- **VIS-0001** Physically Based Rendering (PBR)
- **VIS-0002** Procedural Material Generation
- **VIS-0003** Procedural Noise Textures
- **VIS-0004** Fractal Noise
- **VIS-0005** Perlin Noise
- **VIS-0006** Simplex Noise
- **VIS-0007** Worley Noise
- **VIS-0008** Voronoi Textures
- **VIS-0009** Displacement Maps
- **VIS-0010** Height Maps
- **VIS-0011** Depth Maps
- **VIS-0012** Normal Maps
- **VIS-0013** Detail Normal Maps
- **VIS-0014** Bump Maps
- **VIS-0015** Parallax Mapping
- **VIS-0016** Parallax Occlusion Mapping
- **VIS-0017** Relief Mapping
- **VIS-0018** Roughness Maps
- **VIS-0019** Metallic Maps
- **VIS-0020** Specular Maps
- **VIS-0021** Ambient Occlusion Maps
- **VIS-0022** Emission Maps
- **VIS-0023** Opacity Maps
- **VIS-0024** Albedo Maps
- **VIS-0025** Texture Blending
- **VIS-0026** Triplanar Mapping
- **VIS-0027** Texture Atlasing
- **VIS-0028** Texture Streaming
- **VIS-0029** Virtual Texturing
- **VIS-0030** Mipmapping
- **VIS-0031** Anisotropic Filtering
- **VIS-0032** Texture Filtering
- **VIS-0033** Texture Compression
- **VIS-0034** Detail Texturing
- **VIS-0035** Decal Mapping
- **VIS-0036** Procedural Decals
- **VIS-0037** Dynamic Decals
- **VIS-0038** Surface Layer Blending
- **VIS-0039** Material Layering
- **VIS-0040** Multi-Material Blending
- **VIS-0041** Vertex Painting
- **VIS-0042** Vertex Colors
- **VIS-0043** Vertex Displacement
- **VIS-0044** Tessellation
- **VIS-0045** Adaptive Tessellation
- **VIS-0046** Procedural Material Variation
- **VIS-0047** Procedural Surface Detail
- **VIS-0048** Procedural Texture Blending
- **VIS-0049** Procedural Detail Masks
- **VIS-0050** Procedural Texture Atlasing
- **VIS-0051** Procedural Mesh Simplification

### 5.2 Ambient occlusion, shadows, and lighting

- **VIS-0052** Screen-Space Ambient Occlusion (SSAO)
- **VIS-0053** Horizon-Based Ambient Occlusion (HBAO)
- **VIS-0054** Ground Truth Ambient Occlusion (GTAO)
- **VIS-0055** Multi-Bounce Ambient Occlusion
- **VIS-0056** Contact Shadows
- **VIS-0057** Soft Shadows
- **VIS-0058** Cascaded Shadow Maps
- **VIS-0059** Percentage-Closer Filtering (PCF)
- **VIS-0060** Percentage-Closer Soft Shadows (PCSS)
- **VIS-0061** Variance Shadow Maps
- **VIS-0062** Virtual Shadow Maps
- **VIS-0063** Distance Field Shadows
- **VIS-0064** Screen-Space Shadows
- **VIS-0065** Shadow LOD
- **VIS-0066** Dynamic Shadows
- **VIS-0067** Static Shadow Baking
- **VIS-0068** Mixed Static and Dynamic Lighting
- **VIS-0069** Image-Based Lighting (IBL)
- **VIS-0070** HDRI Lighting
- **VIS-0071** Physically Based Lighting
- **VIS-0072** Global Illumination
- **VIS-0073** Screen-Space Global Illumination (SSGI)
- **VIS-0074** Baked Global Illumination
- **VIS-0075** Probe-Based Global Illumination
- **VIS-0076** Light Probes
- **VIS-0077** Reflection Probes
- **VIS-0078** Irradiance Probes
- **VIS-0079** Radiance Caching
- **VIS-0080** Lightmap Baking
- **VIS-0081** Indirect Lighting
- **VIS-0082** Bounce Lighting
- **VIS-0083** Multi-Bounce Lighting
- **VIS-0084** Volumetric Lighting
- **VIS-0085** Volumetric Fog
- **VIS-0086** Height Fog
- **VIS-0087** Distance Fog
- **VIS-0088** Atmospheric Scattering
- **VIS-0089** God Rays
- **VIS-0090** Light Shafts
- **VIS-0091** Bloom
- **VIS-0092** Lens Flare
- **VIS-0093** Anamorphic Lens Effects
- **VIS-0094** Light Cookies
- **VIS-0095** Area Lights
- **VIS-0096** Spotlights
- **VIS-0097** Point Lights
- **VIS-0098** Directional Lights
- **VIS-0099** IES Light Profiles
- **VIS-0100** Emissive Materials
- **VIS-0101** Emission-Based Lighting
- **VIS-0102** Light Attenuation
- **VIS-0103** Physically Accurate Light Falloff
- **VIS-0104** Dynamic Light Culling
- **VIS-0105** Clustered Forward Rendering
- **VIS-0106** Forward Rendering
- **VIS-0107** Deferred Rendering
- **VIS-0108** Forward Plus Rendering
- **VIS-0109** Light Instancing
- **VIS-0110** Light Batching
- **VIS-0111** Light Probe Blending
- **VIS-0112** Lightmap Compression
- **VIS-0113** Spherical Harmonics Lighting
- **VIS-0114** Precomputed Radiance Transfer
- **VIS-0115** Irradiance Volumes
- **VIS-0116** Cached Static Lighting
- **VIS-0117** Cached Reflections

Aggressively investigate baked lighting. Use baked/cached static indirect lighting where it can be reconciled with procedural generation, changing weather, and time of day. Preserve dynamic lighting where required for vehicles, headlights, weather, and moving objects.

### 5.3 Reflections, shading, and transparency

- **VIS-0118** Reflection Mapping
- **VIS-0119** Planar Reflections
- **VIS-0120** Screen-Space Reflections (SSR)
- **VIS-0121** Reflection Probes
- **VIS-0122** Cubemap Reflections
- **VIS-0123** Box-Projected Reflections
- **VIS-0124** Environment Mapping
- **VIS-0125** Roughness-Based Reflections
- **VIS-0126** Fresnel Reflections
- **VIS-0127** Water Reflections
- **VIS-0128** Wet Surface Reflections
- **VIS-0129** Reflection Blending
- **VIS-0130** Subsurface Scattering
- **VIS-0131** Screen-Space Subsurface Scattering
- **VIS-0132** Separable Subsurface Scattering
- **VIS-0133** Skin Shading
- **VIS-0134** Wax and Plastic Shading
- **VIS-0135** Translucency
- **VIS-0136** Transmission
- **VIS-0137** Refraction
- **VIS-0138** Thin-Film Iridescence
- **VIS-0139** Anisotropic Shading
- **VIS-0140** Clearcoat Shading
- **VIS-0141** Sheen Shading
- **VIS-0142** Fabric Shading
- **VIS-0143** Car Paint Shaders
- **VIS-0144** Metal Flake Shaders
- **VIS-0145** Pearlescent Paint
- **VIS-0146** Automotive Clearcoat
- **VIS-0147** Multi-Layer Paint Materials
- **VIS-0148** Metallic Flake Distribution
- **VIS-0149** Procedural Paint Finishes
- **VIS-0150** Glass Shading
- **VIS-0151** Physically Based Glass
- **VIS-0152** Glass Refraction
- **VIS-0153** Windshield Refraction
- **VIS-0154** Transparent Material Rendering
- **VIS-0155** Alpha Blending
- **VIS-0156** Alpha Clipping
- **VIS-0157** Dithered Transparency
- **VIS-0158** Order-Independent Transparency

### 5.4 Weathering, dirt, damage, and surface effects

- **VIS-0159** Water Shaders
- **VIS-0160** Wet Asphalt Shaders
- **VIS-0161** Puddle Shaders
- **VIS-0162** Water Droplet Shaders
- **VIS-0163** Rain Streak Shaders
- **VIS-0164** Dynamic Wetness
- **VIS-0165** Dynamic Material Blending
- **VIS-0166** Dynamic Dirt Accumulation
- **VIS-0167** Dynamic Dust Accumulation
- **VIS-0168** Dynamic Mud Accumulation
- **VIS-0169** Dynamic Snow Accumulation
- **VIS-0170** Dynamic Rubber Accumulation
- **VIS-0171** Surface Weathering
- **VIS-0172** Edge Wear
- **VIS-0173** Scratch Mapping
- **VIS-0174** Rust Mapping
- **VIS-0175** Grime Mapping
- **VIS-0176** Dirt Masks
- **VIS-0177** Procedural Weathering
- **VIS-0178** Material Aging
- **VIS-0179** Decal-Based Damage
- **VIS-0180** Vertex-Based Damage
- **VIS-0181** Dynamic Paint Scratches
- **VIS-0182** Dynamic Tire Marks
- **VIS-0183** Dynamic Skid Marks
- **VIS-0184** Dynamic Burnout Marks
- **VIS-0185** Procedural Track Rubber
- **VIS-0186** Procedural Damage Textures
- **VIS-0187** Procedural Dirt and Grime
- **VIS-0188** Procedural Track Surface Variation

### 5.5 Particles, smoke, and distortion

- **VIS-0189** Particle Systems
- **VIS-0190** GPU-Accelerated Particles
- **VIS-0191** Particle Instancing
- **VIS-0192** Particle LOD
- **VIS-0193** Particle Culling
- **VIS-0194** Particle Collision
- **VIS-0195** Particle Trails
- **VIS-0196** Particle Emitters
- **VIS-0197** Particle Physics
- **VIS-0198** GPU Particle Simulation
- **VIS-0199** CPU Particle Simulation
- **VIS-0200** Smoke Simulation
- **VIS-0201** Dust Simulation
- **VIS-0202** Sparks
- **VIS-0203** Debris Simulation
- **VIS-0204** Gravel Particles
- **VIS-0205** Water Spray Particles
- **VIS-0206** Rain Particles
- **VIS-0207** Snow Particles
- **VIS-0208** Exhaust Particles
- **VIS-0209** Tire Smoke
- **VIS-0210** Volumetric Smoke
- **VIS-0211** Heat Distortion
- **VIS-0212** Heat Haze
- **VIS-0213** Screen-Space Distortion

### 5.6 Anti-aliasing, upscaling, and resolution

- **VIS-0214** Motion Blur
- **VIS-0215** Per-Object Motion Blur
- **VIS-0216** Camera Motion Blur
- **VIS-0217** Velocity-Based Motion Blur
- **VIS-0218** Temporal Anti-Aliasing (TAA)
- **VIS-0219** Temporal Super Resolution
- **VIS-0220** Spatial Upscaling
- **VIS-0221** Dynamic Resolution Scaling
- **VIS-0222** Adaptive Resolution
- **VIS-0223** Variable Rate Shading (VRS)
- **VIS-0224** FidelityFX Super Resolution (FSR)
- **VIS-0225** NVIDIA Image Scaling (NIS)
- **VIS-0226** XeSS Upscaling
- **VIS-0227** Anti-Aliasing
- **VIS-0228** Multisample Anti-Aliasing (MSAA)
- **VIS-0229** Fast Approximate Anti-Aliasing (FXAA)
- **VIS-0230** Subpixel Morphological Anti-Aliasing (SMAA)
- **VIS-0231** Temporal Anti-Aliasing Upsampling (TAAU)
- **VIS-0232** Edge Anti-Aliasing
- **VIS-0233** Specular Anti-Aliasing
- **VIS-0234** Dithered LOD Transitions

### 5.7 Geometry, visibility, and LOD

- **VIS-0235** Level of Detail (LOD) Systems
- **VIS-0236** Hierarchical LOD
- **VIS-0237** Impostor Rendering
- **VIS-0238** Billboard Rendering
- **VIS-0239** Occlusion Culling
- **VIS-0240** Frustum Culling
- **VIS-0241** Distance-Based Culling
- **VIS-0242** Mesh Instancing
- **VIS-0243** GPU Instancing
- **VIS-0244** Static Batching
- **VIS-0245** Dynamic Batching
- **VIS-0246** Mesh Merging
- **VIS-0247** Geometry Streaming
- **VIS-0248** Asynchronous Asset Streaming
- **VIS-0249** Mesh Simplification
- **VIS-0250** Adaptive Mesh Density
- **VIS-0251** Screen-Space Level of Detail
- **VIS-0252** Hierarchical Z-Buffer Occlusion Culling
- **VIS-0253** Depth Pre-Pass
- **VIS-0254** Early-Z Optimization
- **VIS-0255** Z-Buffer Optimization
- **VIS-0256** Temporal Occlusion Culling
- **VIS-0257** Procedural Geometry Variation
- **VIS-0258** Procedural Environmental Detail
- **VIS-0259** Procedural Object Placement
- **VIS-0260** Procedural Environment Variation
- **VIS-0261** Procedural Level of Detail
- **VIS-0262** Procedural Asset Instancing

### 5.8 Post-processing and camera

- **VIS-0263** Screen-Space Reflections Optimization
- **VIS-0264** Screen-Space Effects
- **VIS-0265** Depth of Field
- **VIS-0266** Bokeh
- **VIS-0267** Cinematic Depth of Field
- **VIS-0268** Chromatic Aberration
- **VIS-0269** Color Grading
- **VIS-0270** HDR Rendering
- **VIS-0271** High Dynamic Range Tonemapping
- **VIS-0272** Filmic Tonemapping
- **VIS-0273** ACES Tonemapping
- **VIS-0274** Auto Exposure
- **VIS-0275** Eye Adaptation
- **VIS-0276** Local Exposure
- **VIS-0277** Contrast Adjustment
- **VIS-0278** Gamma Correction
- **VIS-0279** White Balance
- **VIS-0280** Color Temperature
- **VIS-0281** Saturation Control
- **VIS-0282** Vibrance
- **VIS-0283** Film Grain
- **VIS-0284** Vignette
- **VIS-0285** Lens Distortion
- **VIS-0286** Barrel Distortion
- **VIS-0287** Pincushion Distortion
- **VIS-0288** Lens Dirt
- **VIS-0289** Lens Smudges
- **VIS-0290** Lens Flare Ghosting
- **VIS-0291** Camera Sensor Noise
- **VIS-0292** Sharpening
- **VIS-0293** Selective Sharpening
- **VIS-0294** Local Contrast Enhancement
- **VIS-0295** Screen-Space Detail Enhancement
- **VIS-0296** Adaptive Contrast
- **VIS-0297** Screen-Space Contact Effects
- **VIS-0298** Screen-Space Refraction
- **VIS-0299** Screen-Space Distortion
- **VIS-0300** Temporal Reprojection
- **VIS-0301** Temporal Filtering
- **VIS-0302** Denoising
- **VIS-0303** Edge-Preserving Filtering
- **VIS-0304** Bilateral Filtering
- **VIS-0305** Gaussian Blur
- **VIS-0306** Bloom Thresholding
- **VIS-0307** Multi-Scale Bloom
- **VIS-0308** Adaptive Bloom
- **VIS-0309** Dynamic Exposure
- **VIS-0310** HDR Light Adaptation

### 5.9 Sky, atmosphere, and weather visuals

- **VIS-0311** Atmospheric Perspective
- **VIS-0312** Skybox Rendering
- **VIS-0313** Procedural Sky Generation
- **VIS-0314** Dynamic Sky Systems
- **VIS-0315** Physically Based Sky Models
- **VIS-0316** Sky Atmosphere
- **VIS-0317** Cloud Rendering
- **VIS-0318** Procedural Cloud Generation
- **VIS-0319** Volumetric Clouds
- **VIS-0320** Cloud Shadowing
- **VIS-0321** Cloud Parallax
- **VIS-0322** Cloud Animation
- **VIS-0323** Sun Position Simulation
- **VIS-0324** Moon Lighting
- **VIS-0325** Starfield Rendering
- **VIS-0326** Horizon Rendering
- **VIS-0327** Atmospheric Haze
- **VIS-0328** Aerial Perspective
- **VIS-0329** Dynamic Weather Visuals
- **VIS-0330** Rainfall Rendering
- **VIS-0331** Rain Streak Rendering
- **VIS-0332** Windshield Rain Effects
- **VIS-0333** Windshield Wiper Effects
- **VIS-0334** Water Droplet Simulation
- **VIS-0335** Water Droplet Refraction
- **VIS-0336** Water Droplet Distortion
- **VIS-0337** Wet Surface Shading
- **VIS-0338** Puddle Formation Rendering
- **VIS-0339** Dynamic Water Accumulation
- **VIS-0340** Road Wetness Transitions
- **VIS-0341** Drying Surface Effects
- **VIS-0342** Water Spray Rendering
- **VIS-0343** Tire Spray Rendering
- **VIS-0344** Fog Rendering
- **VIS-0345** Volumetric Fog
- **VIS-0346** Height-Based Fog
- **VIS-0347** Distance-Based Fog
- **VIS-0348** Localized Fog
- **VIS-0349** Volumetric Light Scattering
- **VIS-0350** Sun Shafts
- **VIS-0351** God Rays
- **VIS-0352** Wind-Driven Vegetation

### 5.10 Vegetation, terrain, crowds, and environmental objects

- **VIS-0353** Procedural Vegetation
- **VIS-0354** Vegetation LOD
- **VIS-0355** Grass Instancing
- **VIS-0356** GPU Grass Rendering
- **VIS-0357** Grass Wind Animation
- **VIS-0358** Tree Wind Animation
- **VIS-0359** Tree Impostors
- **VIS-0360** Foliage Density Optimization
- **VIS-0361** Terrain Blending
- **VIS-0362** Procedural Terrain Texturing
- **VIS-0363** Terrain Displacement
- **VIS-0364** Terrain LOD
- **VIS-0365** Virtual Heightfield Meshes
- **VIS-0366** Landscape Nanite Alternatives
- **VIS-0367** Terrain Occlusion Culling
- **VIS-0368** Rock Instancing
- **VIS-0369** Procedural Rock Generation
- **VIS-0370** Ground Cover Instancing
- **VIS-0371** Trackside Detail Instancing
- **VIS-0372** Animated Spectators
- **VIS-0373** Crowd Impostors
- **VIS-0374** Crowd LOD
- **VIS-0375** Animated Flags
- **VIS-0376** Wind-Driven Fabric
- **VIS-0377** Cloth Simulation
- **VIS-0378** Flag Simulation
- **VIS-0379** Cable Simulation
- **VIS-0380** Rope Simulation
- **VIS-0381** Chain Simulation
- **VIS-0382** Lightweight Rigid Body Simulation

### 5.11 Vehicle-specific visual features

- **VIS-0383** Vehicle Body Reflections
- **VIS-0384** Dynamic Vehicle Dirt
- **VIS-0385** Dynamic Vehicle Scratches
- **VIS-0386** Dynamic Vehicle Paint Damage
- **VIS-0387** Tire Rubber Accumulation
- **VIS-0388** Brake Disc Glow
- **VIS-0389** Exhaust Heat Distortion
- **VIS-0390** Engine Heat Haze
- **VIS-0391** Animated Mechanical Components
- **VIS-0392** Visible Suspension Movement
- **VIS-0393** Visible Tire Deformation
- **VIS-0394** Visible Brake Disc Rotation
- **VIS-0395** Dynamic Wheel Blur
- **VIS-0396** Accurate Wheel Motion Blur
- **VIS-0397** Rotating Wheel Geometry
- **VIS-0398** Vehicle Shadowing
- **VIS-0399** Contact Shadowing
- **VIS-0400** Ambient Occlusion Around Vehicles
- **VIS-0401** Dynamic Ground Contact
- **VIS-0402** Realistic Cockpit Materials
- **VIS-0403** Cockpit Glass Reflections
- **VIS-0404** Dashboard Emissive Lighting
- **VIS-0405** Instrument Cluster Rendering
- **VIS-0406** LED Display Rendering
- **VIS-0407** Nighttime Dashboard Lighting
- **VIS-0408** Headlight Beam Simulation
- **VIS-0409** Adaptive Headlights
- **VIS-0410** Headlight Volumetrics
- **VIS-0411** Brake Light Bloom
- **VIS-0412** Tail Light Emission
- **VIS-0413** Turn Signal Animation
- **VIS-0414** Dynamic Light Exposure
- **VIS-0415** Light Flickering
- **VIS-0416** Light Intensity Falloff
- **VIS-0417** Distance-Based Light Optimization
- **VIS-0418** Baked Light Probes
- **VIS-0419** Reflection Probe Updates
- **VIS-0420** Reflection Probe Blending
- **VIS-0421** Static Lighting Caches
- **VIS-0422** Dynamic Lighting Caches
- **VIS-0423** Lightmap Atlasing
- **VIS-0424** Lightmap Compression

### 5.12 Rendering architecture and GPU features

- **VIS-0425** Shader Complexity Optimization
- **VIS-0426** Shader Variant Reduction
- **VIS-0427** Shader LOD
- **VIS-0428** Material Instancing
- **VIS-0429** Material Parameter Collections
- **VIS-0430** GPU-Driven Rendering
- **VIS-0431** Indirect Drawing
- **VIS-0432** Indirect Mesh Rendering
- **VIS-0433** Multi-Draw Indirect
- **VIS-0434** Compute Shader Effects
- **VIS-0435** GPU-Based Culling
- **VIS-0436** GPU-Based Particle Simulation
- **VIS-0437** Asynchronous Compute
- **VIS-0438** Render Pass Optimization
- **VIS-0439** Render Target Reuse
- **VIS-0440** Dynamic Render Resolution
- **VIS-0441** Adaptive Shadow Resolution
- **VIS-0442** Shadow Distance Scaling
- **VIS-0443** Shadow Cascades Optimization
- **VIS-0444** Reflection Resolution Scaling
- **VIS-0445** Volumetric Resolution Scaling
- **VIS-0446** Particle Density Scaling
- **VIS-0447** LOD-Based Shader Complexity
- **VIS-0448** Distance-Based Material Simplification
- **VIS-0449** Texture Streaming Budgets
- **VIS-0450** GPU Memory Management
- **VIS-0451** Draw Call Reduction
- **VIS-0452** Overdraw Reduction
- **VIS-0453** Fill-Rate Optimization
- **VIS-0454** Bandwidth Optimization
- **VIS-0455** Shader Instruction Optimization
- **VIS-0456** Occlusion-Based Rendering
- **VIS-0457** Temporal Effect Reuse
- **VIS-0458** Cached Lighting
- **VIS-0459** Cached Reflections
- **VIS-0460** Adaptive Quality Scaling
- **VIS-0461** Multi-Threaded Rendering
- **VIS-0462** Efficient Post-Processing Pipelines

## 6. Vehicle dynamics and simulation inventory

Preserve every system below as an individually traceable requirement.

### 6.1 Vehicle mass and chassis

- **PHY-0001** Vehicle mass and weight distribution
- **PHY-0002** Center of gravity and center of pressure
- **PHY-0003** Chassis dynamics and chassis flex
- **PHY-0004** Weight transfer under acceleration, braking, and cornering
- **PHY-0005** Body roll, pitch, dive, and squat
- **PHY-0006** Yaw dynamics and rotational inertia
- **PHY-0007** Multi-body vehicle dynamics
- **PHY-0008** Wheelbase and track width effects
- **PHY-0009** Chassis torsional rigidity
- **PHY-0010** Vehicle balance and stability
- **PHY-0011** Longitudinal and lateral acceleration
- **PHY-0012** G-force simulation

### 6.2 Suspension

- **PHY-0013** Suspension geometry and kinematics
- **PHY-0014** Suspension compression and rebound
- **PHY-0015** Spring rates and damper settings
- **PHY-0016** Bump stops and droop limits
- **PHY-0017** Anti-roll bars
- **PHY-0018** Ride height and ground clearance
- **PHY-0019** Suspension travel
- **PHY-0020** Suspension preload
- **PHY-0021** Suspension friction
- **PHY-0022** Suspension compliance
- **PHY-0023** Suspension flex
- **PHY-0024** Roll centers
- **PHY-0025** Camber gain
- **PHY-0026** Bump steer
- **PHY-0027** Anti-dive and anti-squat geometry
- **PHY-0028** Wheel articulation
- **PHY-0029** Suspension response to bumps and kerbs

### 6.3 Steering

- **PHY-0030** Steering geometry
- **PHY-0031** Ackermann steering
- **PHY-0032** Caster angle
- **PHY-0033** Camber angle
- **PHY-0034** Toe angle
- **PHY-0035** Steering ratio
- **PHY-0036** Steering lock
- **PHY-0037** Steering rack characteristics
- **PHY-0038** Steering sensitivity and linearity
- **PHY-0039** Steering inertia and friction
- **PHY-0040** Scrub radius
- **PHY-0041** Self-aligning torque
- **PHY-0042** Steering return behavior
- **PHY-0043** Steering compliance
- **PHY-0044** Steering feedback
- **PHY-0045** Countersteering
- **PHY-0046** Steering response under load

### 6.4 Tires

- **PHY-0047** Tire contact patch simulation
- **PHY-0048** Tire deformation
- **PHY-0049** Tire carcass deformation
- **PHY-0050** Tire sidewall flex
- **PHY-0051** Tire tread deformation
- **PHY-0052** Tire pressure
- **PHY-0053** Tire temperature
- **PHY-0054** Inner, middle, and outer tire temperatures
- **PHY-0055** Tire heat distribution
- **PHY-0056** Tire thermal history
- **PHY-0057** Tire warm-up and cooling
- **PHY-0058** Tire wear and degradation
- **PHY-0059** Tire grip curves
- **PHY-0060** Tire load sensitivity
- **PHY-0061** Longitudinal and lateral grip
- **PHY-0062** Combined-slip behavior
- **PHY-0063** Slip angle and slip ratio
- **PHY-0064** Peak grip behavior
- **PHY-0065** Progressive grip loss
- **PHY-0066** Tire saturation and recovery
- **PHY-0067** Tire hysteresis
- **PHY-0068** Tire construction differences
- **PHY-0069** Tire compound differences
- **PHY-0070** Slick, intermediate, and wet-weather tires
- **PHY-0071** Tire blistering and graining
- **PHY-0072** Flat spots
- **PHY-0073** Punctures and blowouts
- **PHY-0074** Tire overheating
- **PHY-0075** Tire aging
- **PHY-0076** Pressure changes during driving
- **PHY-0077** Tire-road interaction

### 6.5 Engines and powertrains

- **PHY-0078** Engine torque curves
- **PHY-0079** Horsepower curves
- **PHY-0080** RPM behavior and rev limiters
- **PHY-0081** Engine inertia and friction
- **PHY-0082** Throttle response and sensitivity
- **PHY-0083** Engine braking
- **PHY-0084** Naturally aspirated engine characteristics
- **PHY-0085** Turbocharging and supercharging
- **PHY-0086** Turbo lag and boost pressure
- **PHY-0087** Turbocharger inertia
- **PHY-0088** Intercooler behavior
- **PHY-0089** Intake airflow
- **PHY-0090** Exhaust flow and backpressure
- **PHY-0091** Engine cooling
- **PHY-0092** Coolant temperature
- **PHY-0093** Oil temperature and pressure
- **PHY-0094** Lubrication and oil circulation
- **PHY-0095** Oil starvation
- **PHY-0096** Engine heat transfer
- **PHY-0097** Combustion behavior
- **PHY-0098** Fuel injection behavior
- **PHY-0099** Ignition timing
- **PHY-0100** Valve timing
- **PHY-0101** Engine mapping
- **PHY-0102** Cylinder misfires
- **PHY-0103** Engine vibration
- **PHY-0104** Engine wear and damage
- **PHY-0105** Engine overheating and failure
- **PHY-0106** Electric motor torque delivery
- **PHY-0107** Hybrid powertrain behavior
- **PHY-0108** Battery temperature and power delivery
- **PHY-0109** Regenerative braking
- **PHY-0110** Energy recovery and deployment

### 6.6 Drivetrain and transmission

- **PHY-0111** Front-wheel drive behavior
- **PHY-0112** Rear-wheel drive behavior
- **PHY-0113** All-wheel drive behavior
- **PHY-0114** Torque distribution
- **PHY-0115** Torque vectoring
- **PHY-0116** Open differentials
- **PHY-0117** Limited-slip differentials
- **PHY-0118** Locking differentials
- **PHY-0119** Electronic differentials
- **PHY-0120** Differential preload
- **PHY-0121** Differential acceleration and deceleration settings
- **PHY-0122** Differential coast behavior
- **PHY-0123** Driveshaft and axle behavior
- **PHY-0124** CV joint behavior
- **PHY-0125** Drivetrain inertia and vibration
- **PHY-0126** Drivetrain losses
- **PHY-0127** Gear ratios
- **PHY-0128** Final drive ratios
- **PHY-0129** Gear engagement
- **PHY-0130** Manual transmission behavior
- **PHY-0131** Sequential transmission behavior
- **PHY-0132** Dual-clutch transmission behavior
- **PHY-0133** Automatic transmission behavior
- **PHY-0134** Clutch engagement and slip
- **PHY-0135** Clutch wear and temperature
- **PHY-0136** Gear synchronization
- **PHY-0137** Gearshift timing
- **PHY-0138** Transmission inertia
- **PHY-0139** Transmission wear and damage
- **PHY-0140** Wheelspin and traction recovery

### 6.7 Braking

- **PHY-0141** Brake pressure and force
- **PHY-0142** Brake bias and force distribution
- **PHY-0143** Brake temperature
- **PHY-0144** Brake disc and pad temperatures
- **PHY-0145** Brake fade
- **PHY-0146** Brake wear
- **PHY-0147** Brake cooling
- **PHY-0148** Brake locking
- **PHY-0149** Brake modulation
- **PHY-0150** Brake pedal response and pressure
- **PHY-0151** Hydraulic braking systems
- **PHY-0152** Brake fluid temperature and pressure
- **PHY-0153** Brake rotor deformation
- **PHY-0154** ABS behavior and modulation
- **PHY-0155** Regenerative braking interaction
- **PHY-0156** Brake failure
- **PHY-0157** Handbrake behavior

### 6.8 Aerodynamics

- **PHY-0158** Aerodynamic drag
- **PHY-0159** Downforce and lift
- **PHY-0160** Aerodynamic balance
- **PHY-0161** Center of pressure
- **PHY-0162** Ground effect
- **PHY-0163** Venturi tunnels
- **PHY-0164** Underbody airflow
- **PHY-0165** Diffuser performance
- **PHY-0166** Front and rear wing performance
- **PHY-0167** Splitter performance
- **PHY-0168** Canard performance
- **PHY-0169** Airfoil behavior
- **PHY-0170** Airflow separation
- **PHY-0171** Turbulent airflow
- **PHY-0172** Aerodynamic stall
- **PHY-0173** Drag and lift coefficients
- **PHY-0174** Downforce distribution
- **PHY-0175** Ride-height sensitivity
- **PHY-0176** Pitch and yaw sensitivity
- **PHY-0177** Active aerodynamics
- **PHY-0178** Adjustable aerodynamic components
- **PHY-0179** DRS behavior
- **PHY-0180** Slipstreaming and drafting
- **PHY-0181** Dirty air and wake turbulence
- **PHY-0182** Crosswind effects
- **PHY-0183** Cooling airflow and cooling drag
- **PHY-0184** Air density and altitude effects

### 6.9 Roads and surfaces

- **PHY-0185** Accurate road geometry
- **PHY-0186** Real-world road elevation where data is available
- **PHY-0187** Elevation changes and gradients
- **PHY-0188** Banking and corner camber
- **PHY-0189** Road width and corner radius
- **PHY-0190** Road crown
- **PHY-0191** Surface irregularities
- **PHY-0192** Road bumps and undulations
- **PHY-0193** Potholes and cracks
- **PHY-0194** Surface roughness
- **PHY-0195** Kerb geometry and height
- **PHY-0196** Kerb deformation and impact physics
- **PHY-0197** Runoff surfaces
- **PHY-0198** Gravel traps
- **PHY-0199** Sand traps
- **PHY-0200** Grass and dirt surfaces
- **PHY-0201** Concrete surfaces
- **PHY-0202** Asphalt composition and age
- **PHY-0203** Asphalt deterioration
- **PHY-0204** Asphalt temperature and grip
- **PHY-0205** Rubber accumulation
- **PHY-0206** Racing line rubbering
- **PHY-0207** Track evolution
- **PHY-0208** Track drainage
- **PHY-0209** Surface water accumulation
- **PHY-0210** Oil and fluid spills
- **PHY-0211** Loose gravel and debris
- **PHY-0212** Dust and dirt accumulation
- **PHY-0213** Changing surface friction
- **PHY-0214** Off-road grip differences
- **PHY-0215** Surface transitions

### 6.10 Weather and environment

- **PHY-0216** Dynamic weather
- **PHY-0217** Rainfall intensity and accumulation
- **PHY-0218** Localized rainfall
- **PHY-0219** Ambient and surface temperature
- **PHY-0220** Surface temperature
- **PHY-0221** Wind speed and direction
- **PHY-0222** Wind gusts and crosswinds
- **PHY-0223** Headwind and tailwind effects
- **PHY-0224** Humidity and atmospheric pressure
- **PHY-0225** Air density changes
- **PHY-0226** Altitude effects
- **PHY-0227** Fog and mist
- **PHY-0228** Visibility changes
- **PHY-0229** Wet-weather physics
- **PHY-0230** Drying racing lines
- **PHY-0231** Water drainage
- **PHY-0232** Puddle formation
- **PHY-0233** Standing water
- **PHY-0234** Water depth and displacement
- **PHY-0235** Aquaplaning and hydroplaning
- **PHY-0236** Tire spray generation
- **PHY-0237** Windshield water accumulation
- **PHY-0238** Environmental effects on vehicle performance
- **PHY-0239** Seasonal weather conditions
- **PHY-0240** Day and night lighting conditions

### 6.11 Driving behavior and handling

- **PHY-0241** Realistic racing lines
- **PHY-0242** Optimal and alternative racing lines
- **PHY-0243** Braking points
- **PHY-0244** Turn-in points
- **PHY-0245** Apex positioning
- **PHY-0246** Corner exit positioning
- **PHY-0247** Trail braking
- **PHY-0248** Threshold braking
- **PHY-0249** Left-foot braking
- **PHY-0250** Heel-and-toe downshifting
- **PHY-0251** Rev matching
- **PHY-0252** Double-clutching
- **PHY-0253** Throttle modulation
- **PHY-0254** Steering modulation
- **PHY-0255** Countersteering
- **PHY-0256** Oversteer and understeer behavior
- **PHY-0257** Oversteer recovery
- **PHY-0258** Understeer recovery
- **PHY-0259** Wheelspin management
- **PHY-0260** Traction management
- **PHY-0261** Braking stability
- **PHY-0262** Cornering stability
- **PHY-0263** Grip limits
- **PHY-0264** Corner entry, mid-corner, and exit behavior
- **PHY-0265** High-speed and low-speed handling
- **PHY-0266** Transient and steady-state handling
- **PHY-0267** Yaw response
- **PHY-0268** Vehicle rotation
- **PHY-0269** Drift and sliding physics
- **PHY-0270** Slip recovery
- **PHY-0271** Loss of control and spin behavior
- **PHY-0272** Rollover physics
- **PHY-0273** Wheel lift
- **PHY-0274** Airborne vehicle behavior
- **PHY-0275** Jump and landing physics
- **PHY-0276** Kerb riding
- **PHY-0277** Surface transition handling
- **PHY-0278** Realistic vehicle control limitations

### 6.12 Collision, damage, and mechanical reliability

- **PHY-0279** Collision detection and response
- **PHY-0280** Vehicle deformation
- **PHY-0281** Chassis and frame damage
- **PHY-0282** Structural deformation
- **PHY-0283** Crumple zones
- **PHY-0284** Suspension damage
- **PHY-0285** Steering damage
- **PHY-0286** Wheel and tire damage
- **PHY-0287** Brake damage
- **PHY-0288** Engine and transmission damage
- **PHY-0289** Differential damage
- **PHY-0290** Radiator and cooling system damage
- **PHY-0291** Aerodynamic damage
- **PHY-0292** Broken wings and splitters
- **PHY-0293** Detached components
- **PHY-0294** Body panel deformation
- **PHY-0295** Windshield damage
- **PHY-0296** Debris generation
- **PHY-0297** Collision energy transfer
- **PHY-0298** Impact forces and angles
- **PHY-0299** Impact velocity
- **PHY-0300** Progressive damage
- **PHY-0301** Damage-dependent handling
- **PHY-0302** Damage-dependent performance
- **PHY-0303** Suspension and steering failure
- **PHY-0304** Wheel misalignment
- **PHY-0305** Mechanical failure
- **PHY-0306** Realistic component fatigue
- **PHY-0307** Component wear
- **PHY-0308** Engine reliability
- **PHY-0309** Transmission reliability
- **PHY-0310** Differential reliability
- **PHY-0311** Suspension reliability
- **PHY-0312** Brake reliability
- **PHY-0313** Cooling system reliability
- **PHY-0314** Electrical system reliability
- **PHY-0315** Hydraulic system reliability
- **PHY-0316** Battery degradation
- **PHY-0317** Oil degradation
- **PHY-0318** Excessive vibration
- **PHY-0319** Mechanical overheating
- **PHY-0320** Over-revving damage
- **PHY-0321** Component fatigue
- **PHY-0322** Mechanical stress

### 6.13 Thermal and fluid systems

- **PHY-0323** Fluid dynamics
- **PHY-0324** Oil circulation
- **PHY-0325** Coolant circulation
- **PHY-0326** Hydraulic pressure
- **PHY-0327** Brake fluid behavior
- **PHY-0328** Thermal conductivity
- **PHY-0329** Heat transfer
- **PHY-0330** Thermal expansion
- **PHY-0331** Tire heat transfer
- **PHY-0332** Brake heat transfer
- **PHY-0333** Engine heat transfer
- **PHY-0334** Drivetrain heat transfer
- **PHY-0335** Radiator efficiency
- **PHY-0336** Intercooler efficiency
- **PHY-0337** Brake duct efficiency
- **PHY-0338** Tire cooling
- **PHY-0339** Aerodynamic cooling
- **PHY-0340** Vehicle thermal management

### 6.14 Force feedback and peripheral simulation

- **PHY-0341** Realistic steering wheel resistance
- **PHY-0342** Force feedback
- **PHY-0343** Self-aligning torque
- **PHY-0344** Tire grip feedback
- **PHY-0345** Understeer and oversteer feedback
- **PHY-0346** Suspension feedback
- **PHY-0347** Kerb feedback
- **PHY-0348** Road texture feedback
- **PHY-0349** Wheel vibration
- **PHY-0350** Brake pedal resistance
- **PHY-0351** Load-cell pedal support
- **PHY-0352** Clutch pedal support
- **PHY-0353** H-pattern shifter support
- **PHY-0354** Sequential shifter support
- **PHY-0355** Handbrake support
- **PHY-0356** Direct-drive wheel support
- **PHY-0357** Steering rotation calibration
- **PHY-0358** Steering lock calibration
- **PHY-0359** Realistic steering wheel rotation
- **PHY-0360** Hardware input latency
- **PHY-0361** Force feedback frequency
- **PHY-0362** High-frequency physics calculations

### 6.15 Numerical quality and validation

- **PHY-0363** Consistent physics across frame rates
- **PHY-0364** Accurate numerical integration
- **PHY-0365** Collision solver accuracy
- **PHY-0366** Tire model stability
- **PHY-0367** Suspension solver stability
- **PHY-0368** Aerodynamic calculation accuracy
- **PHY-0369** Fluid interaction accuracy
- **PHY-0370** Realistic mechanical constraints
- **PHY-0371** Manufacturer-sourced vehicle specifications
- **PHY-0372** Real-world vehicle measurements
- **PHY-0373** Real-world performance validation
- **PHY-0374** Professional driver testing where available
- **PHY-0375** Engineering validation
- **PHY-0376** Telemetry validation
- **PHY-0377** Repeatable physics testing
- **PHY-0378** Deterministic physics where appropriate
- **PHY-0379** Consistent physics behavior
- **PHY-0380** Realistic vehicle-specific handling characteristics
- **PHY-0381** Realistic drivetrain-specific behavior
- **PHY-0382** Realistic tire-specific behavior
- **PHY-0383** Realistic suspension-specific behavior
- **PHY-0384** Realistic aerodynamic sensitivity
- **PHY-0385** Realistic environmental effects on vehicle performance
- **PHY-0386** Physically consistent interactions between all vehicle systems

## 7. Optimization inventory

Preserve all optimization techniques below as individually traceable entries. Some are renderer-specific, hardware-specific, redundant, or alternatives. Do not implement blindly. Benchmark, classify, and select appropriately.

### 7.1 Visibility and culling

- **OPT-0001** Frustum culling
- **OPT-0002** Hierarchical frustum culling
- **OPT-0003** Occlusion culling
- **OPT-0004** Hierarchical occlusion culling
- **OPT-0005** Software occlusion culling
- **OPT-0006** GPU-driven occlusion culling
- **OPT-0007** Temporal occlusion culling
- **OPT-0008** Depth-buffer occlusion culling
- **OPT-0009** Conservative occlusion culling
- **OPT-0010** Portal-based visibility culling
- **OPT-0011** Sector-based visibility culling
- **OPT-0012** Distance-based object culling
- **OPT-0013** Per-object draw-distance limits
- **OPT-0014** Per-material visibility limits
- **OPT-0015** Per-camera culling
- **OPT-0016** Back-face culling
- **OPT-0017** Front-to-back rendering
- **OPT-0018** Early-Z rejection
- **OPT-0019** Hierarchical Z-buffering
- **OPT-0020** Depth prepasses
- **OPT-0021** Depth-only rendering
- **OPT-0022** Subpixel geometry culling
- **OPT-0023** Small-object culling
- **OPT-0024** Screen-space size culling
- **OPT-0025** Projected-area culling
- **OPT-0026** Temporal visibility coherence
- **OPT-0027** Visibility caching
- **OPT-0028** Visibility prediction
- **OPT-0029** Asynchronous occlusion queries
- **OPT-0030** Bounding-volume hierarchy optimization
- **OPT-0031** Spatial partitioning
- **OPT-0032** Octree-based scene management
- **OPT-0033** Quadtree-based scene management
- **OPT-0034** BSP trees
- **OPT-0035** BVH acceleration structures
- **OPT-0036** Loose octrees
- **OPT-0037** Grid-based spatial indexing
- **OPT-0038** Hashed spatial grids
- **OPT-0039** World partitioning
- **OPT-0040** Scene-sector streaming
- **OPT-0041** Hierarchical scene graphs
- **OPT-0042** Static visibility preprocessing
- **OPT-0043** Visibility cell baking

### 7.2 LOD, geometry, and mesh processing

- **OPT-0044** Level of Detail (LOD)
- **OPT-0045** Hierarchical LOD (HLOD)
- **OPT-0046** Automatic LOD generation
- **OPT-0047** Distance-based LOD
- **OPT-0048** Screen-space-error LOD
- **OPT-0049** Pixel-coverage LOD
- **OPT-0050** View-dependent LOD
- **OPT-0051** Continuous LOD
- **OPT-0052** Progressive mesh simplification
- **OPT-0053** Quadric-error mesh decimation
- **OPT-0054** Geometry clustering
- **OPT-0055** Mesh merging
- **OPT-0056** Static mesh batching
- **OPT-0057** Dynamic mesh batching
- **OPT-0058** GPU instancing
- **OPT-0059** Indirect instanced rendering
- **OPT-0060** Multi-draw indirect rendering
- **OPT-0061** Meshlet-based rendering
- **OPT-0062** Cluster-based rendering
- **OPT-0063** Cluster frustum culling
- **OPT-0064** Cluster occlusion culling
- **OPT-0065** Geometry streaming
- **OPT-0066** Progressive geometry streaming
- **OPT-0067** Vertex cache optimization
- **OPT-0068** Vertex-fetch optimization
- **OPT-0069** Triangle reordering
- **OPT-0070** Index-buffer optimization
- **OPT-0071** Vertex deduplication
- **OPT-0072** Vertex quantization
- **OPT-0073** Vertex attribute compression
- **OPT-0074** Mesh compression
- **OPT-0075** Index-buffer compression
- **OPT-0076** 16-bit vertex indices
- **OPT-0077** Reduced vertex attribute precision
- **OPT-0078** Packed vertex formats
- **OPT-0079** Octahedral normal encoding
- **OPT-0080** Quaternion-based tangent encoding
- **OPT-0081** Compressed tangent frames
- **OPT-0082** Half-precision vertex attributes
- **OPT-0083** Quantized UV coordinates
- **OPT-0084** Quantized vertex colors
- **OPT-0085** Geometry impostors
- **OPT-0086** Billboard impostors
- **OPT-0087** View-dependent impostors
- **OPT-0088** Depth impostors
- **OPT-0089** Normal impostors
- **OPT-0090** Parallax impostors
- **OPT-0091** Distant object replacement
- **OPT-0092** Static geometry baking
- **OPT-0093** Shared geometry buffers
- **OPT-0094** Mesh consolidation by material

### 7.3 Draw calls, render submission, and state

- **OPT-0095** Draw-call reduction
- **OPT-0096** Material batching
- **OPT-0097** State-change reduction
- **OPT-0098** Pipeline-state caching
- **OPT-0099** Shader binding caching
- **OPT-0100** Descriptor-set caching
- **OPT-0101** Resource binding consolidation
- **OPT-0102** Persistent GPU resource binding
- **OPT-0103** Multi-draw indirect submission
- **OPT-0104** GPU-driven rendering
- **OPT-0105** GPU-resident object management
- **OPT-0106** Render-command batching
- **OPT-0107** Parallel command generation
- **OPT-0108** Render-thread decoupling
- **OPT-0109** Render-state sorting
- **OPT-0110** Material sorting
- **OPT-0111** Depth sorting
- **OPT-0112** Render queue optimization
- **OPT-0113** Pipeline-state object precompilation
- **OPT-0114** Shader permutation reduction
- **OPT-0115** Shader variant stripping
- **OPT-0116** Shader compilation caching
- **OPT-0117** Shader warmup
- **OPT-0118** PSO caching
- **OPT-0119** Material consolidation
- **OPT-0120** Texture atlasing
- **OPT-0121** Texture-array usage
- **OPT-0122** Bindless resource access
- **OPT-0123** Descriptor indexing
- **OPT-0124** Reduced resource rebinding
- **OPT-0125** Instanced material properties
- **OPT-0126** Shared material parameters

### 7.4 Shader and material optimization

- **OPT-0127** Shader instruction reduction
- **OPT-0128** Dead-code elimination
- **OPT-0129** Constant folding
- **OPT-0130** Common subexpression elimination
- **OPT-0131** Branch elimination
- **OPT-0132** Branch flattening
- **OPT-0133** Branch divergence reduction
- **OPT-0134** Shader specialization
- **OPT-0135** Specialized shader variants
- **OPT-0136** Shader function inlining
- **OPT-0137** Reduced texture sampling
- **OPT-0138** Texture sampling reuse
- **OPT-0139** Texture fetch consolidation
- **OPT-0140** Appropriate texture formats
- **OPT-0141** Appropriate texture precision
- **OPT-0142** Half-precision arithmetic
- **OPT-0143** Reduced precision arithmetic
- **OPT-0144** Fixed-point arithmetic
- **OPT-0145** Precomputed shader constants
- **OPT-0146** Lookup tables
- **OPT-0147** Baked mathematical functions
- **OPT-0148** Approximate mathematical functions
- **OPT-0149** Fast inverse square root
- **OPT-0150** Approximate reciprocal operations
- **OPT-0151** Approximate trigonometric functions
- **OPT-0152** Polynomial approximation
- **OPT-0153** LUT-based BRDF evaluation
- **OPT-0154** Simplified BRDF models
- **OPT-0155** Shared lighting calculations
- **OPT-0156** Vertex-shader lighting
- **OPT-0157** Reduced shader register pressure
- **OPT-0158** Shader instruction scheduling
- **OPT-0159** Texture cache locality optimization
- **OPT-0160** Coherent texture access
- **OPT-0161** Static shader branching
- **OPT-0162** Shader compilation at load time
- **OPT-0163** Offline shader compilation
- **OPT-0164** Shader binary caching

### 7.5 Lighting, shadows, and reflections optimization

- **OPT-0165** Baked lighting
- **OPT-0166** Baked indirect lighting
- **OPT-0167** Baked ambient occlusion
- **OPT-0168** Baked lightmaps
- **OPT-0169** Directional lightmaps
- **OPT-0170** Light probes
- **OPT-0171** Spherical harmonics lighting
- **OPT-0172** Precomputed radiance transfer
- **OPT-0173** Irradiance volumes
- **OPT-0174** Irradiance probes
- **OPT-0175** Probe interpolation optimization
- **OPT-0176** Probe visibility caching
- **OPT-0177** Light culling
- **OPT-0178** Per-object light culling
- **OPT-0179** Per-cluster light culling
- **OPT-0180** Tiled deferred lighting
- **OPT-0181** Clustered deferred lighting
- **OPT-0182** Forward+ lighting
- **OPT-0183** Light-grid acceleration
- **OPT-0184** Light-volume optimization
- **OPT-0185** Shadow caster culling
- **OPT-0186** Shadow receiver culling
- **OPT-0187** Shadow distance limits
- **OPT-0188** Shadow LOD
- **OPT-0189** Shadow map resolution scaling
- **OPT-0190** Shadow atlas packing
- **OPT-0191** Shadow map caching
- **OPT-0192** Cached static shadows
- **OPT-0193** Cached static lighting
- **OPT-0194** Selective dynamic shadows
- **OPT-0195** Contact-shadow distance limits
- **OPT-0196** Cascade shadow optimization
- **OPT-0197** Cascade count reduction
- **OPT-0198** Cascade distribution optimization
- **OPT-0199** Shadow filtering optimization
- **OPT-0200** Percentage-closer filtering optimization
- **OPT-0201** Moment shadow maps
- **OPT-0202** Variance shadow maps
- **OPT-0203** Exponential shadow maps
- **OPT-0204** Screen-space shadow optimization
- **OPT-0205** Distance-field shadow optimization
- **OPT-0206** Distance-field caching
- **OPT-0207** Volumetric fog temporal reprojection
- **OPT-0208** Light probe caching
- **OPT-0209** Static reflection probes
- **OPT-0210** Reflection probe blending optimization
- **OPT-0211** Reflection probe update scheduling
- **OPT-0212** Planar reflection update throttling
- **OPT-0213** Planar reflection resolution scaling
- **OPT-0214** Reflection update-on-demand
- **OPT-0215** Screen-space reflection resolution scaling
- **OPT-0216** Reflection distance limits

### 7.6 Texture and material memory optimization

- **OPT-0217** Mipmapping
- **OPT-0218** Automatic mipmap generation
- **OPT-0219** Mip streaming
- **OPT-0220** Virtual texturing
- **OPT-0221** Sparse texture residency
- **OPT-0222** Texture compression
- **OPT-0223** Block-compressed texture formats
- **OPT-0224** GPU-native texture formats
- **OPT-0225** Texture resolution optimization
- **OPT-0226** Texture memory budgeting
- **OPT-0227** Texture deduplication
- **OPT-0228** Texture reuse
- **OPT-0229** Texture cache locality
- **OPT-0230** Texture streaming
- **OPT-0231** Asynchronous texture streaming
- **OPT-0232** Predictive texture streaming
- **OPT-0233** Distance-based texture resolution
- **OPT-0234** Screen-space texture resolution
- **OPT-0235** Texture LOD bias
- **OPT-0236** Anisotropic filtering optimization
- **OPT-0237** Trilinear filtering optimization
- **OPT-0238** Reduced material count
- **OPT-0239** Material instancing
- **OPT-0240** Material parameter sharing
- **OPT-0241** Material feature stripping
- **OPT-0242** Packed material channels
- **OPT-0243** Combined metallic-roughness maps
- **OPT-0244** Combined occlusion-roughness-metallic maps
- **OPT-0245** Texture channel reuse
- **OPT-0246** Reduced transparency
- **OPT-0247** Alpha-test optimization
- **OPT-0248** Alpha-to-coverage
- **OPT-0249** Dithered transparency
- **OPT-0250** Material LOD
- **OPT-0251** Procedural material caching
- **OPT-0252** Procedural texture baking
- **OPT-0253** Texture baking
- **OPT-0254** Decal atlasing
- **OPT-0255** Decal culling
- **OPT-0256** Decal distance limits
- **OPT-0257** Decal update throttling

### 7.7 Post-processing optimization

- **OPT-0258** Post-processing pass consolidation
- **OPT-0259** Post-processing pass elimination
- **OPT-0260** Reduced render-target count
- **OPT-0261** Reduced render-target resolution
- **OPT-0262** Half-resolution effects
- **OPT-0263** Quarter-resolution effects
- **OPT-0264** Adaptive post-processing resolution
- **OPT-0265** Dynamic resolution scaling
- **OPT-0266** Temporal upscaling
- **OPT-0267** Spatial upscaling
- **OPT-0268** Temporal antialiasing optimization
- **OPT-0269** FXAA
- **OPT-0270** SMAA
- **OPT-0271** MSAA
- **OPT-0272** TAA history optimization
- **OPT-0273** Temporal reprojection
- **OPT-0274** Temporal accumulation
- **OPT-0275** Temporal denoising
- **OPT-0276** Motion blur sample reduction
- **OPT-0277** Depth of field sample reduction
- **OPT-0278** Bloom downsampling
- **OPT-0279** Bloom pass consolidation
- **OPT-0280** Ambient occlusion downsampling
- **OPT-0281** Screen-space reflection downsampling
- **OPT-0282** Volumetric effect downsampling
- **OPT-0283** Color grading LUTs
- **OPT-0284** LUT-based tone mapping
- **OPT-0285** Combined color grading passes
- **OPT-0286** Sharpening pass consolidation
- **OPT-0287** Bilateral filtering optimization
- **OPT-0288** Separable Gaussian blur
- **OPT-0289** Compute-based post-processing
- **OPT-0290** Post-process effect culling

### 7.8 Memory and resource lifecycle

- **OPT-0291** Memory pooling
- **OPT-0292** Object pooling
- **OPT-0293** GPU resource pooling
- **OPT-0294** Buffer pooling
- **OPT-0295** Texture pooling
- **OPT-0296** Transient resource allocation
- **OPT-0297** Transient render targets
- **OPT-0298** Transient attachment aliasing
- **OPT-0299** Render graph resource aliasing
- **OPT-0300** Memory defragmentation
- **OPT-0301** Memory arena allocation
- **OPT-0302** Linear allocators
- **OPT-0303** Ring-buffer allocation
- **OPT-0304** Stack allocators
- **OPT-0305** Frame-based allocators
- **OPT-0306** Allocation-free frame loops
- **OPT-0307** Reduced heap allocation
- **OPT-0308** Reduced garbage collection
- **OPT-0309** Garbage collection scheduling
- **OPT-0310** Memory fragmentation reduction
- **OPT-0311** Asset deduplication
- **OPT-0312** Resource sharing
- **OPT-0313** Reference-counted resource management
- **OPT-0314** Resource lifetime tracking
- **OPT-0315** Unused asset unloading
- **OPT-0316** Asset streaming
- **OPT-0317** Asynchronous asset loading
- **OPT-0318** Predictive asset loading
- **OPT-0319** Memory-mapped asset loading
- **OPT-0320** Compressed asset storage
- **OPT-0321** Runtime decompression scheduling
- **OPT-0322** Texture residency management
- **OPT-0323** GPU memory budgeting
- **OPT-0324** CPU memory budgeting
- **OPT-0325** Render-target reuse
- **OPT-0326** Buffer reuse
- **OPT-0327** Double buffering
- **OPT-0328** Triple buffering
- **OPT-0329** Reduced resource duplication

### 7.9 CPU, threading, and data layout

- **OPT-0330** Multithreaded rendering preparation
- **OPT-0331** Parallel job systems
- **OPT-0332** Task-based scheduling
- **OPT-0333** Work stealing
- **OPT-0334** Thread-pool reuse
- **OPT-0335** CPU affinity tuning
- **OPT-0336** Lock-free data structures
- **OPT-0337** Lock-free queues
- **OPT-0338** Atomic operation reduction
- **OPT-0339** Mutex contention reduction
- **OPT-0340** Read-copy-update structures
- **OPT-0341** Double-buffered simulation data
- **OPT-0342** Data-oriented design
- **OPT-0343** Entity Component System architecture
- **OPT-0344** Structure of Arrays data layout
- **OPT-0345** Array of Structures of Arrays
- **OPT-0346** Cache-friendly memory layouts
- **OPT-0347** Cache-line alignment
- **OPT-0348** False-sharing prevention
- **OPT-0349** Branch prediction optimization
- **OPT-0350** Branchless algorithms
- **OPT-0351** SIMD vectorization
- **OPT-0352** Auto-vectorization
- **OPT-0353** Explicit SIMD
- **OPT-0354** AVX optimization
- **OPT-0355** AVX2 optimization
- **OPT-0356** AVX-512 optimization
- **OPT-0357** NEON optimization
- **OPT-0358** SIMD-friendly data structures
- **OPT-0359** Loop unrolling
- **OPT-0360** Loop fusion
- **OPT-0361** Loop interchange
- **OPT-0362** Loop tiling
- **OPT-0363** Cache blocking
- **OPT-0364** Prefetching
- **OPT-0365** Reduced pointer chasing
- **OPT-0366** Reduced virtual function dispatch
- **OPT-0367** Function-call overhead reduction
- **OPT-0368** Hot-path specialization
- **OPT-0369** Cold-path separation
- **OPT-0370** Parallel frustum culling
- **OPT-0371** Parallel animation updates
- **OPT-0372** Parallel particle simulation
- **OPT-0373** Parallel physics calculations
- **OPT-0374** Parallel scene updates
- **OPT-0375** Asynchronous resource processing
- **OPT-0376** Workload prioritization
- **OPT-0377** Frame-budget scheduling
- **OPT-0378** Incremental computation

Browser implementation must not claim access to native CPU intrinsics unavailable to JavaScript. Preserve these requirements as platform-dependent research items and use browser-supported equivalents where available.

### 7.10 Physics and collision optimization

- **OPT-0379** Fixed-timestep simulation
- **OPT-0380** Adaptive simulation frequency
- **OPT-0381** Selective physics updates
- **OPT-0382** Physics broadphase optimization
- **OPT-0383** Sweep-and-prune collision detection
- **OPT-0384** Spatial hashing
- **OPT-0385** BVH-based collision detection
- **OPT-0386** AABB collision rejection
- **OPT-0387** Collision-layer filtering
- **OPT-0388** Collision masks
- **OPT-0389** Collision complexity reduction
- **OPT-0390** Simplified collision meshes
- **OPT-0391** Convex collision decomposition
- **OPT-0392** Collision shape reuse
- **OPT-0393** Continuous collision detection optimization
- **OPT-0394** Sleeping rigid bodies
- **OPT-0395** Island-based physics simulation
- **OPT-0396** Constraint batching
- **OPT-0397** Constraint solver iteration optimization
- **OPT-0398** Warm starting
- **OPT-0399** Temporal coherence in collision detection
- **OPT-0400** Cached contact manifolds
- **OPT-0401** Cached collision results
- **OPT-0402** Parallel broadphase processing
- **OPT-0403** Parallel constraint solving
- **OPT-0404** Deterministic physics scheduling
- **OPT-0405** Reduced unnecessary raycasts
- **OPT-0406** Raycast batching
- **OPT-0407** Raycast caching
- **OPT-0408** Wheel-contact query optimization
- **OPT-0409** Track collision acceleration structures
- **OPT-0410** Track-sector collision partitioning
- **OPT-0411** Track surface material lookup caching
- **OPT-0412** Reduced redundant tire-force calculations
- **OPT-0413** Precomputed tire lookup tables
- **OPT-0414** Precomputed aerodynamic lookup tables
- **OPT-0415** Incremental aerodynamic calculations
- **OPT-0416** SIMD vehicle dynamics calculations
- **OPT-0417** Shared environmental calculations
- **OPT-0418** Adaptive simulation fidelity
- **OPT-0419** Distance-based simulation fidelity
- **OPT-0420** Visibility-based simulation fidelity

### 7.11 Animation optimization

- **OPT-0421** Animation LOD
- **OPT-0422** Skeleton LOD
- **OPT-0423** Bone-count reduction
- **OPT-0424** Bone update culling
- **OPT-0425** Animation update throttling
- **OPT-0426** Animation pose caching
- **OPT-0427** Animation blending optimization
- **OPT-0428** Animation compression
- **OPT-0429** Keyframe reduction
- **OPT-0430** Quaternion animation compression
- **OPT-0431** Animation curve simplification
- **OPT-0432** Animation state caching
- **OPT-0433** GPU skinning
- **OPT-0434** Compute-based skinning
- **OPT-0435** CPU skinning optimization
- **OPT-0436** Shared animation data
- **OPT-0437** Animation instancing
- **OPT-0438** Procedural animation caching
- **OPT-0439** Inverse kinematics update throttling

### 7.12 Particle optimization

- **OPT-0440** Particle pooling
- **OPT-0441** Particle instancing
- **OPT-0442** GPU particle simulation
- **OPT-0443** Particle simulation LOD
- **OPT-0444** Particle culling
- **OPT-0445** Particle distance limits
- **OPT-0446** Particle spawn budgeting
- **OPT-0447** Particle lifetime optimization
- **OPT-0448** Particle update throttling
- **OPT-0449** Particle collision simplification
- **OPT-0450** Particle collision culling
- **OPT-0451** Particle texture atlasing
- **OPT-0452** Particle batching
- **OPT-0453** Particle overdraw reduction
- **OPT-0454** Particle transparency reduction
- **OPT-0455** Particle system consolidation
- **OPT-0456** Particle simulation decimation
- **OPT-0457** Particle update scheduling
- **OPT-0458** Cached particle animations
- **OPT-0459** Flipbook animation
- **OPT-0460** Impostor-based effects

### 7.13 World and environment optimization

- **OPT-0461** Track-sector streaming
- **OPT-0462** Track-section visibility culling
- **OPT-0463** Track geometry instancing
- **OPT-0464** Track geometry batching
- **OPT-0465** Repeated asset instancing
- **OPT-0466** Modular environment construction
- **OPT-0467** Static environment batching
- **OPT-0468** Precomputed track visibility
- **OPT-0469** Precomputed environmental lighting
- **OPT-0470** Precomputed shadowing
- **OPT-0471** Precomputed reflections
- **OPT-0472** Distance-based environmental detail
- **OPT-0473** Distant scenery impostors
- **OPT-0474** Distant vegetation simplification
- **OPT-0475** Vegetation instancing
- **OPT-0476** Vegetation density LOD
- **OPT-0477** Foliage culling
- **OPT-0478** Foliage animation throttling
- **OPT-0479** Procedural placement caching
- **OPT-0480** Procedural generation baking
- **OPT-0481** Terrain LOD
- **OPT-0482** Terrain chunking
- **OPT-0483** Terrain streaming
- **OPT-0484** Terrain clipmaps
- **OPT-0485** Geometry clipmaps
- **OPT-0486** Terrain texture streaming
- **OPT-0487** Terrain material blending optimization
- **OPT-0488** Road mesh simplification
- **OPT-0489** Road surface material consolidation
- **OPT-0490** Track collision mesh simplification
- **OPT-0491** Track surface lookup acceleration

### 7.14 Offline asset and build optimization

- **OPT-0492** Offline asset optimization
- **OPT-0493** Offline mesh simplification
- **OPT-0494** Offline texture compression
- **OPT-0495** Offline texture baking
- **OPT-0496** Offline shader compilation
- **OPT-0497** Offline visibility baking
- **OPT-0498** Offline lighting baking
- **OPT-0499** Offline animation compression
- **OPT-0500** Offline collision generation
- **OPT-0501** Offline material consolidation
- **OPT-0502** Asset dependency deduplication
- **OPT-0503** Asset database indexing
- **OPT-0504** Binary asset serialization
- **OPT-0505** Compact asset formats
- **OPT-0506** Asset compression
- **OPT-0507** Chunked asset packages
- **OPT-0508** Incremental asset loading
- **OPT-0509** Asynchronous decompression
- **OPT-0510** Background asset processing
- **OPT-0511** Predictive asset preloading
- **OPT-0512** Asset cache warming

### 7.15 Render graph and synchronization optimization

- **OPT-0513** Render graph architecture
- **OPT-0514** Render pass dependency optimization
- **OPT-0515** Render pass merging
- **OPT-0516** Render pass elimination
- **OPT-0517** Resource barrier minimization
- **OPT-0518** Pipeline synchronization reduction
- **OPT-0519** GPU/CPU synchronization reduction
- **OPT-0520** Asynchronous compute
- **OPT-0521** Frame pipelining
- **OPT-0522** CPU/GPU workload overlap
- **OPT-0523** Frame latency optimization
- **OPT-0524** Triple-buffered frame resources
- **OPT-0525** Reduced GPU stalls
- **OPT-0526** Reduced CPU stalls
- **OPT-0527** Reduced pipeline flushes
- **OPT-0528** Reduced state transitions
- **OPT-0529** Fence minimization
- **OPT-0530** Command-buffer reuse
- **OPT-0531** Deferred resource destruction
- **OPT-0532** Frame-based resource lifetime management
- **OPT-0533** Adaptive frame pacing
- **OPT-0534** Frame-time budgeting
- **OPT-0535** Adaptive quality management
- **OPT-0536** Performance-based workload scheduling
- **OPT-0537** Dynamic workload scaling
- **OPT-0538** Prioritized rendering
- **OPT-0539** Visibility-driven workload allocation

### 7.16 Experimental and emerging optimization

- **OPT-0540** Neural texture compression
- **OPT-0541** Neural material compression
- **OPT-0542** Neural radiance caching
- **OPT-0543** Neural denoising
- **OPT-0544** Neural super-resolution
- **OPT-0545** Neural image reconstruction
- **OPT-0546** Neural appearance approximation
- **OPT-0547** Learned texture filtering
- **OPT-0548** Learned level-of-detail selection
- **OPT-0549** Learned visibility prediction
- **OPT-0550** Machine-learning-based asset simplification
- **OPT-0551** Radiance-field impostors
- **OPT-0552** 3D Gaussian splat impostors
- **OPT-0553** Compressed radiance fields
- **OPT-0554** Sparse voxel representations
- **OPT-0555** Sparse voxel octrees
- **OPT-0556** Surface cache lighting
- **OPT-0557** Radiance caching
- **OPT-0558** Irradiance caching
- **OPT-0559** World-space radiance probes
- **OPT-0560** Temporal radiance reuse
- **OPT-0561** Spatiotemporal blue-noise sampling
- **OPT-0562** Blue-noise dithering
- **OPT-0563** Checkerboard rendering
- **OPT-0564** Interleaved sampling
- **OPT-0565** Adaptive shading
- **OPT-0566** Variable-rate shading
- **OPT-0567** Foveated rendering
- **OPT-0568** Content-adaptive shading
- **OPT-0569** Adaptive sample allocation
- **OPT-0570** Temporal sample reuse
- **OPT-0571** Reprojection-based rendering
- **OPT-0572** Motion-vector-guided reconstruction
- **OPT-0573** Disocclusion-aware temporal reconstruction
- **OPT-0574** Hierarchical screen-space processing
- **OPT-0575** Sparse rendering
- **OPT-0576** Software-defined visibility buffers
- **OPT-0577** Visibility-buffer rendering
- **OPT-0578** Deferred material evaluation
- **OPT-0579** GPU-driven scene graphs
- **OPT-0580** GPU-driven LOD selection
- **OPT-0581** GPU-generated indirect draw commands
- **OPT-0582** GPU-side instance compaction
- **OPT-0583** GPU-side frustum culling
- **OPT-0584** GPU-side cluster culling
- **OPT-0585** GPU-side particle management
- **OPT-0586** GPU-side animation updates
- **OPT-0587** GPU-side resource residency management

### 7.17 Profiling and automated optimization

- **OPT-0588** CPU profiling
- **OPT-0589** GPU profiling
- **OPT-0590** Frame-time profiling
- **OPT-0591** Render-thread profiling
- **OPT-0592** Memory profiling
- **OPT-0593** Allocation profiling
- **OPT-0594** Shader profiling
- **OPT-0595** Draw-call profiling
- **OPT-0596** Overdraw visualization
- **OPT-0597** GPU occupancy analysis
- **OPT-0598** Shader register analysis
- **OPT-0599** Texture bandwidth analysis
- **OPT-0600** Pipeline stall analysis
- **OPT-0601** Cache-miss analysis
- **OPT-0602** Automated performance regression testing
- **OPT-0603** Automated scene benchmarking
- **OPT-0604** Automated LOD validation
- **OPT-0605** Automated shader variant analysis
- **OPT-0606** Automated asset optimization
- **OPT-0607** Automated texture resolution selection
- **OPT-0608** Automated draw-call analysis
- **OPT-0609** Automated bottleneck detection
- **OPT-0610** Runtime performance telemetry
- **OPT-0611** Per-scene performance budgets
- **OPT-0612** Per-asset performance budgets
- **OPT-0613** Frame-time percentile tracking
- **OPT-0614** Adaptive quality based on measured bottlenecks

## 8. Controls and peripherals

- **INP-0001** Keyboard input.
- **INP-0002** Gamepad/controller input.
- **INP-0003** Touchscreen input.
- **INP-0004** Mobile device detection.
- **INP-0005** Responsive mobile control layouts.
- **INP-0006** Steering wheel support where browser APIs permit.
- **INP-0007** Pedal support where browser APIs permit.
- **INP-0008** Load-cell pedal support where feasible.
- **INP-0009** H-pattern shifter support where feasible.
- **INP-0010** Sequential shifter support where feasible.
- **INP-0011** Handbrake support where feasible.
- **INP-0012** Steering rotation calibration.
- **INP-0013** Steering lock calibration.
- **INP-0014** Pedal calibration.
- **INP-0015** Dead zones.
- **INP-0016** Sensitivity curves.
- **INP-0017** Input remapping.
- **INP-0018** Device profiles.
- **INP-0019** Input latency measurement where possible.
- **INP-0020** True force feedback investigation and modular adapters.
- **INP-0021** Explicit distinction between rumble and torque-based FFB.

## 9. User experience and UI presets

The game must use a video-game UX rather than a generic website layout.

Required game flow:
- **UX-0001** Boot/loading.
- **UX-0002** Main menu.
- **UX-0003** Garage.
- **UX-0004** Vehicle selection.
- **UX-0005** World entry.
- **UX-0006** Driving HUD.
- **UX-0007** Pause menu.
- **UX-0008** Settings.
- **UX-0009** Input configuration.
- **UX-0010** Performance setup.
- **UX-0011** Simulation-depth setup.
- **UX-0012** Save/resume.

Required UI presets:

- **UX-0013** **Driving:** immersive, minimal HUD.
- **UX-0014** **Casual:** approachable information and assistance.
- **UX-0015** **Light Racing:** speed, gear, route/lap information, timing, basic telemetry.
- **UX-0016** **Competitive Racing:** detailed telemetry, timing, tire and vehicle information, configurable displays.
- **UX-0017** **Performance Monitoring:** FPS, frame time, available CPU/GPU/memory information, rendering and streaming diagnostics.
- **UX-0018** **Debugging:** coordinates, world seed/chunks, physics state, collision geometry, AI state, rendering diagnostics, logs, and developer controls.

Presets must be configurable and must not prevent users from mixing individual widgets.

## 10. Simulation depth

Provide profiles such as:
- **PHY-0387** Arcade.
- **PHY-0388** Assisted.
- **PHY-0389** Simulation.
- **PHY-0390** Hardcore.

Expose relevant individual assists and realism settings, including ABS, traction control, stability control, steering assistance, transmission behavior, damage, tire temperature/wear, mechanical failures, weather influence, and fuel/energy management.

Keep the underlying simulation model coherent across profiles.

## 11. Automated performance configuration

Allow users to choose a target FPS and quality preference.

The benchmark system must:
- **PERF-0001** Detect browser and device capabilities.
- **PERF-0002** Detect available rendering APIs and extensions.
- **PERF-0003** Run representative scenes.
- **PERF-0004** Measure actual frame-time behavior.
- **PERF-0005** Test relevant quality settings.
- **PERF-0006** Identify measurable bottlenecks.
- **PERF-0007** Recommend a suitable configuration.
- **PERF-0008** Allow manual overrides.
- **PERF-0009** Save and restore profiles.
- **PERF-0010** Avoid claiming impossible performance targets.
- **PERF-0011** Avoid fabricated benchmark results.

## 12. Audio

Create an extensible audio specification for:
- **AUD-0001** Engine sound by RPM and load.
- **AUD-0002** Intake and exhaust.
- **AUD-0003** Transmission and drivetrain.
- **AUD-0004** Tire and road noise.
- **AUD-0005** Wind and aerodynamic noise.
- **AUD-0006** Suspension and impact sounds.
- **AUD-0007** Collision and damage.
- **AUD-0008** Weather and environment.
- **AUD-0009** Traffic and police.
- **AUD-0010** Interior/exterior acoustic differences.
- **AUD-0011** Spatial audio where supported.
- **AUD-0012** Audio performance and mixing controls.

## 13. Save data and persistence

Investigate browser-native persistence for:
- **SYS-0011** Settings.
- **SYS-0012** Input profiles.
- **SYS-0013** Selected vehicles.
- **SYS-0014** World seeds.
- **SYS-0015** Player progress.
- **SYS-0016** Vehicle configuration.
- **SYS-0017** Garage state.
- **SYS-0018** Benchmark profiles.
- **SYS-0019** User preferences.

Provide versioned save data and safe migration behavior.

## 14. Performance tiers

Provide configurable quality levels and independent settings where appropriate.

Quality adaptation may include:
- **PERF-0012** Resolution and render scale.
- **PERF-0013** Shadow distance and resolution.
- **PERF-0014** Reflection quality.
- **PERF-0015** Lighting quality.
- **PERF-0016** Ambient occlusion.
- **PERF-0017** Volumetrics.
- **PERF-0018** Particle density.
- **PERF-0019** Vegetation density.
- **PERF-0020** Geometry LOD.
- **PERF-0021** Traffic density.
- **PERF-0022** Simulation fidelity for distant agents.
- **PERF-0023** Texture resolution and streaming budgets.
- **PERF-0024** Post-processing.
- **PERF-0025** Adaptive workload scheduling.

Never assume all effects are available on all devices.

## 15. Asset policy

Prefer user-owned, supplied, authorized, or appropriately licensed assets where they materially improve quality.

Maintain `ASSET_MANIFEST.md`.

Record source, provenance, license/permission, modifications, and intended distribution.

Public repository and GitHub Pages assets must be cleared for public redistribution. Keep uncleared personal-use assets outside public commits and deployments.

Use procedural alternatives and placeholders where required.

## 16. Validation and testing

Create repeatable tests for:
- **TST-0001** Procedural determinism.
- **TST-0002** Road graph connectivity.
- **TST-0003** Road geometry and collision consistency.
- **TST-0004** Vehicle physics invariants.
- **TST-0005** Tire and suspension stability.
- **TST-0006** Fixed-timestep behavior.
- **TST-0007** Input calibration.
- **TST-0008** Save/load.
- **TST-0009** Renderer capability fallback.
- **TST-0010** Standalone HTML packaging.
- **TST-0011** Absence of WASM.
- **TST-0012** Absence of required remote runtime dependencies.
- **TST-0013** GitHub Pages deployment.
- **TST-0014** Performance regression.
- **TST-0015** Visual regression where feasible.

Distinguish simulated, estimated, measured, and externally verified values.

## 17. Requirement ID and traceability rules

Assign stable IDs to every individual requirement. Use a consistent scheme such as:

- `VIS-...` for visual requirements.
- `OPT-...` for optimization requirements.
- `PHY-...` for physics requirements.
- `WRL-...` for world requirements.
- `VEH-...` for vehicle requirements.
- `INP-...` for input requirements.
- `UX-...` for UX requirements.
- `PERF-...` for performance requirements.
- `SYS-...` for platform and architecture requirements.

Every requirement must map to a task, implementation, test, or documented limitation in `REQUIREMENT_TRACEABILITY.md`.

Do not reuse IDs. Do not delete requirements when priorities change. Record superseded requirements and their replacements.

## 18. Technical evaluation policy

For every advanced technique:
1. Identify its intended visual or simulation benefit.
2. Identify browser and hardware requirements.
3. Identify renderer compatibility.
4. Identify implementation complexity and dependencies without estimating time.
5. Create a prototype or research task when necessary.
6. Measure performance and quality where possible.
7. Record the result.
8. Decide whether to implement, defer, replace with an alternative, or mark platform-dependent.
9. Preserve the original requirement and decision history.

Do not treat a technique as implemented merely because a similarly named setting or placeholder exists.

## 19. Acceptance standard

A requirement is implemented only when its defined behavior exists and has appropriate validation.

A feature is not complete because:
- A UI toggle exists without functioning behavior.
- A placeholder is displayed.
- A shader name exists but the technique is not implemented.
- A physics variable exists but does not influence simulation.
- A benchmark label exists without real measurements.
- A device is detected but cannot actually be used.
- A road mesh exists but lacks consistent collision and navigation.

Keep status labels honest:
- Proposed.
- Researched.
- Prototyped.
- Implemented.
- Validated.
- Deferred.
- Platform-limited.
- Rejected with documented rationale.

This specification remains active throughout the project's life.
