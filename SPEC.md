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

1. Final deliverable is one self-contained HTML file.
2. No WASM in the shipped game.
3. No required backend, remote runtime dependency, external asset directory, or network connection.
4. GitHub Pages static hosting compatibility.
5. Primary world content is procedurally generated, deterministic, and streamable.
6. Evaluate Godot first, but reject any browser export that requires WASM.
7. Evaluate non-WASM browser rendering options through working prototypes and measurements.
8. Support multiple hardware tiers with capability detection and fallbacks.
9. Maintain a game-first interface rather than a conventional website.
10. Maintain asset provenance and do not publicly redistribute uncleared assets.

## 3. World and road environment

### 3.1 Environment types

- Interstate highways.
- Limited-access highways.
- Highway interchanges.
- Rural roads.
- Scenic roads.
- Mountain roads.
- City streets.
- Suburban streets.
- Residential neighborhoods.
- Small towns.
- Commercial districts.
- Industrial areas.
- Forests.
- Deserts.
- Countryside.
- Open natural areas.

### 3.2 Procedural generation

- Deterministic world seeds.
- Road hierarchy generation.
- Connected road networks.
- Highway and interchange generation.
- Arterial, collector, and local road generation.
- Intersection generation.
- Terrain generation.
- Elevation and grade generation.
- Bridge and tunnel placement.
- City and town layout generation.
- Roadside object placement.
- Vegetation distribution.
- Building and district variation.
- Procedural road markings and signs.
- Surface and material variation.
- Chunk generation and streaming.
- Predictive chunk loading.
- Deterministic regeneration.
- Consistent rendering, collision, navigation, and road-surface data.

Exact real-world road replication may be explored as a distinct optional mode. It must not displace procedural generation as the primary world architecture.

### 3.3 Traffic and police

- Civilian traffic.
- Lane following.
- Lane changes.
- Intersections and right-of-way.
- Traffic lights and signs.
- Merging and yielding.
- Traffic density variation.
- Vehicle routing.
- Traffic spawning and despawning.
- Police vehicles.
- Police driving behavior.
- Law-enforcement interactions.
- Pursuit behavior where implemented.
- Traffic and police performance LOD.

## 4. Vehicles

### 4.1 Vehicle selection

Support a broad and recognizable selection of real-world vehicle types:
- American muscle.
- Supercars.
- Daily drivers.
- German performance vehicles.
- Japanese sports cars.
- Other relevant vehicle categories.

Track manufacturer, model, year/trim where verified, source, and confidence level for vehicle specifications.

Do not invent real specifications and present them as verified.

### 4.2 Vehicle presentation

- Exterior vehicle models.
- Interior and cockpit models.
- Dashboard and instruments.
- Functional lights.
- Animated mechanical components.
- Visible suspension movement.
- Tire deformation.
- Brake-disc rotation and glow.
- Wheel rotation and blur.
- Vehicle reflections.
- Paint finishes.
- Dirt, scratches, and damage.
- Glass and windshield effects.
- Vehicle-specific visual characteristics.

## 5. Rendering and graphics inventory

The following catalog must be preserved as individual requirements. Techniques may be alternatives, platform-dependent, experimental, or unsuitable for a particular renderer. Record those relationships rather than deleting entries.

### 5.1 Materials, textures, and surface construction

- Physically Based Rendering (PBR)
- Procedural Material Generation
- Procedural Noise Textures
- Fractal Noise
- Perlin Noise
- Simplex Noise
- Worley Noise
- Voronoi Textures
- Displacement Maps
- Height Maps
- Depth Maps
- Normal Maps
- Detail Normal Maps
- Bump Maps
- Parallax Mapping
- Parallax Occlusion Mapping
- Relief Mapping
- Roughness Maps
- Metallic Maps
- Specular Maps
- Ambient Occlusion Maps
- Emission Maps
- Opacity Maps
- Albedo Maps
- Texture Blending
- Triplanar Mapping
- Texture Atlasing
- Texture Streaming
- Virtual Texturing
- Mipmapping
- Anisotropic Filtering
- Texture Filtering
- Texture Compression
- Detail Texturing
- Decal Mapping
- Procedural Decals
- Dynamic Decals
- Surface Layer Blending
- Material Layering
- Multi-Material Blending
- Vertex Painting
- Vertex Colors
- Vertex Displacement
- Tessellation
- Adaptive Tessellation
- Procedural Material Variation
- Procedural Surface Detail
- Procedural Texture Blending
- Procedural Detail Masks
- Procedural Texture Atlasing
- Procedural Mesh Simplification

### 5.2 Ambient occlusion, shadows, and lighting

- Screen-Space Ambient Occlusion (SSAO)
- Horizon-Based Ambient Occlusion (HBAO)
- Ground Truth Ambient Occlusion (GTAO)
- Multi-Bounce Ambient Occlusion
- Contact Shadows
- Soft Shadows
- Cascaded Shadow Maps
- Percentage-Closer Filtering (PCF)
- Percentage-Closer Soft Shadows (PCSS)
- Variance Shadow Maps
- Virtual Shadow Maps
- Distance Field Shadows
- Screen-Space Shadows
- Shadow LOD
- Dynamic Shadows
- Static Shadow Baking
- Mixed Static and Dynamic Lighting
- Image-Based Lighting (IBL)
- HDRI Lighting
- Physically Based Lighting
- Global Illumination
- Screen-Space Global Illumination (SSGI)
- Baked Global Illumination
- Probe-Based Global Illumination
- Light Probes
- Reflection Probes
- Irradiance Probes
- Radiance Caching
- Lightmap Baking
- Indirect Lighting
- Bounce Lighting
- Multi-Bounce Lighting
- Volumetric Lighting
- Volumetric Fog
- Height Fog
- Distance Fog
- Atmospheric Scattering
- God Rays
- Light Shafts
- Bloom
- Lens Flare
- Anamorphic Lens Effects
- Light Cookies
- Area Lights
- Spotlights
- Point Lights
- Directional Lights
- IES Light Profiles
- Emissive Materials
- Emission-Based Lighting
- Light Attenuation
- Physically Accurate Light Falloff
- Dynamic Light Culling
- Clustered Forward Rendering
- Forward Rendering
- Deferred Rendering
- Forward Plus Rendering
- Light Instancing
- Light Batching
- Light Probe Blending
- Lightmap Compression
- Spherical Harmonics Lighting
- Precomputed Radiance Transfer
- Irradiance Volumes
- Cached Static Lighting
- Cached Reflections

Aggressively investigate baked lighting. Use baked/cached static indirect lighting where it can be reconciled with procedural generation, changing weather, and time of day. Preserve dynamic lighting where required for vehicles, headlights, weather, and moving objects.

### 5.3 Reflections, shading, and transparency

- Reflection Mapping
- Planar Reflections
- Screen-Space Reflections (SSR)
- Reflection Probes
- Cubemap Reflections
- Box-Projected Reflections
- Environment Mapping
- Roughness-Based Reflections
- Fresnel Reflections
- Water Reflections
- Wet Surface Reflections
- Reflection Blending
- Subsurface Scattering
- Screen-Space Subsurface Scattering
- Separable Subsurface Scattering
- Skin Shading
- Wax and Plastic Shading
- Translucency
- Transmission
- Refraction
- Thin-Film Iridescence
- Anisotropic Shading
- Clearcoat Shading
- Sheen Shading
- Fabric Shading
- Car Paint Shaders
- Metal Flake Shaders
- Pearlescent Paint
- Automotive Clearcoat
- Multi-Layer Paint Materials
- Metallic Flake Distribution
- Procedural Paint Finishes
- Glass Shading
- Physically Based Glass
- Glass Refraction
- Windshield Refraction
- Transparent Material Rendering
- Alpha Blending
- Alpha Clipping
- Dithered Transparency
- Order-Independent Transparency

### 5.4 Weathering, dirt, damage, and surface effects

- Water Shaders
- Wet Asphalt Shaders
- Puddle Shaders
- Water Droplet Shaders
- Rain Streak Shaders
- Dynamic Wetness
- Dynamic Material Blending
- Dynamic Dirt Accumulation
- Dynamic Dust Accumulation
- Dynamic Mud Accumulation
- Dynamic Snow Accumulation
- Dynamic Rubber Accumulation
- Surface Weathering
- Edge Wear
- Scratch Mapping
- Rust Mapping
- Grime Mapping
- Dirt Masks
- Procedural Weathering
- Material Aging
- Decal-Based Damage
- Vertex-Based Damage
- Dynamic Paint Scratches
- Dynamic Tire Marks
- Dynamic Skid Marks
- Dynamic Burnout Marks
- Procedural Track Rubber
- Procedural Damage Textures
- Procedural Dirt and Grime
- Procedural Track Surface Variation

### 5.5 Particles, smoke, and distortion

- Particle Systems
- GPU-Accelerated Particles
- Particle Instancing
- Particle LOD
- Particle Culling
- Particle Collision
- Particle Trails
- Particle Emitters
- Particle Physics
- GPU Particle Simulation
- CPU Particle Simulation
- Smoke Simulation
- Dust Simulation
- Sparks
- Debris Simulation
- Gravel Particles
- Water Spray Particles
- Rain Particles
- Snow Particles
- Exhaust Particles
- Tire Smoke
- Volumetric Smoke
- Heat Distortion
- Heat Haze
- Screen-Space Distortion

### 5.6 Anti-aliasing, upscaling, and resolution

- Motion Blur
- Per-Object Motion Blur
- Camera Motion Blur
- Velocity-Based Motion Blur
- Temporal Anti-Aliasing (TAA)
- Temporal Super Resolution
- Spatial Upscaling
- Dynamic Resolution Scaling
- Adaptive Resolution
- Variable Rate Shading (VRS)
- FidelityFX Super Resolution (FSR)
- NVIDIA Image Scaling (NIS)
- XeSS Upscaling
- Anti-Aliasing
- Multisample Anti-Aliasing (MSAA)
- Fast Approximate Anti-Aliasing (FXAA)
- Subpixel Morphological Anti-Aliasing (SMAA)
- Temporal Anti-Aliasing Upsampling (TAAU)
- Edge Anti-Aliasing
- Specular Anti-Aliasing
- Dithered LOD Transitions

### 5.7 Geometry, visibility, and LOD

- Level of Detail (LOD) Systems
- Hierarchical LOD
- Impostor Rendering
- Billboard Rendering
- Occlusion Culling
- Frustum Culling
- Distance-Based Culling
- Mesh Instancing
- GPU Instancing
- Static Batching
- Dynamic Batching
- Mesh Merging
- Geometry Streaming
- Asynchronous Asset Streaming
- Mesh Simplification
- Adaptive Mesh Density
- Screen-Space Level of Detail
- Hierarchical Z-Buffer Occlusion Culling
- Depth Pre-Pass
- Early-Z Optimization
- Z-Buffer Optimization
- Temporal Occlusion Culling
- Procedural Geometry Variation
- Procedural Environmental Detail
- Procedural Object Placement
- Procedural Environment Variation
- Procedural Level of Detail
- Procedural Asset Instancing

### 5.8 Post-processing and camera

- Screen-Space Reflections Optimization
- Screen-Space Effects
- Depth of Field
- Bokeh
- Cinematic Depth of Field
- Chromatic Aberration
- Color Grading
- HDR Rendering
- High Dynamic Range Tonemapping
- Filmic Tonemapping
- ACES Tonemapping
- Auto Exposure
- Eye Adaptation
- Local Exposure
- Contrast Adjustment
- Gamma Correction
- White Balance
- Color Temperature
- Saturation Control
- Vibrance
- Film Grain
- Vignette
- Lens Distortion
- Barrel Distortion
- Pincushion Distortion
- Lens Dirt
- Lens Smudges
- Lens Flare Ghosting
- Camera Sensor Noise
- Sharpening
- Selective Sharpening
- Local Contrast Enhancement
- Screen-Space Detail Enhancement
- Adaptive Contrast
- Screen-Space Contact Effects
- Screen-Space Refraction
- Screen-Space Distortion
- Temporal Reprojection
- Temporal Filtering
- Denoising
- Edge-Preserving Filtering
- Bilateral Filtering
- Gaussian Blur
- Bloom Thresholding
- Multi-Scale Bloom
- Adaptive Bloom
- Dynamic Exposure
- HDR Light Adaptation

### 5.9 Sky, atmosphere, and weather visuals

- Atmospheric Perspective
- Skybox Rendering
- Procedural Sky Generation
- Dynamic Sky Systems
- Physically Based Sky Models
- Sky Atmosphere
- Cloud Rendering
- Procedural Cloud Generation
- Volumetric Clouds
- Cloud Shadowing
- Cloud Parallax
- Cloud Animation
- Sun Position Simulation
- Moon Lighting
- Starfield Rendering
- Horizon Rendering
- Atmospheric Haze
- Aerial Perspective
- Dynamic Weather Visuals
- Rainfall Rendering
- Rain Streak Rendering
- Windshield Rain Effects
- Windshield Wiper Effects
- Water Droplet Simulation
- Water Droplet Refraction
- Water Droplet Distortion
- Wet Surface Shading
- Puddle Formation Rendering
- Dynamic Water Accumulation
- Road Wetness Transitions
- Drying Surface Effects
- Water Spray Rendering
- Tire Spray Rendering
- Fog Rendering
- Volumetric Fog
- Height-Based Fog
- Distance-Based Fog
- Localized Fog
- Volumetric Light Scattering
- Sun Shafts
- God Rays
- Wind-Driven Vegetation

### 5.10 Vegetation, terrain, crowds, and environmental objects

- Procedural Vegetation
- Vegetation LOD
- Grass Instancing
- GPU Grass Rendering
- Grass Wind Animation
- Tree Wind Animation
- Tree Impostors
- Foliage Density Optimization
- Terrain Blending
- Procedural Terrain Texturing
- Terrain Displacement
- Terrain LOD
- Virtual Heightfield Meshes
- Landscape Nanite Alternatives
- Terrain Occlusion Culling
- Rock Instancing
- Procedural Rock Generation
- Ground Cover Instancing
- Trackside Detail Instancing
- Animated Spectators
- Crowd Impostors
- Crowd LOD
- Animated Flags
- Wind-Driven Fabric
- Cloth Simulation
- Flag Simulation
- Cable Simulation
- Rope Simulation
- Chain Simulation
- Lightweight Rigid Body Simulation

### 5.11 Vehicle-specific visual features

- Vehicle Body Reflections
- Dynamic Vehicle Dirt
- Dynamic Vehicle Scratches
- Dynamic Vehicle Paint Damage
- Tire Rubber Accumulation
- Brake Disc Glow
- Exhaust Heat Distortion
- Engine Heat Haze
- Animated Mechanical Components
- Visible Suspension Movement
- Visible Tire Deformation
- Visible Brake Disc Rotation
- Dynamic Wheel Blur
- Accurate Wheel Motion Blur
- Rotating Wheel Geometry
- Vehicle Shadowing
- Contact Shadowing
- Ambient Occlusion Around Vehicles
- Dynamic Ground Contact
- Realistic Cockpit Materials
- Cockpit Glass Reflections
- Dashboard Emissive Lighting
- Instrument Cluster Rendering
- LED Display Rendering
- Nighttime Dashboard Lighting
- Headlight Beam Simulation
- Adaptive Headlights
- Headlight Volumetrics
- Brake Light Bloom
- Tail Light Emission
- Turn Signal Animation
- Dynamic Light Exposure
- Light Flickering
- Light Intensity Falloff
- Distance-Based Light Optimization
- Baked Light Probes
- Reflection Probe Updates
- Reflection Probe Blending
- Static Lighting Caches
- Dynamic Lighting Caches
- Lightmap Atlasing
- Lightmap Compression

### 5.12 Rendering architecture and GPU features

- Shader Complexity Optimization
- Shader Variant Reduction
- Shader LOD
- Material Instancing
- Material Parameter Collections
- GPU-Driven Rendering
- Indirect Drawing
- Indirect Mesh Rendering
- Multi-Draw Indirect
- Compute Shader Effects
- GPU-Based Culling
- GPU-Based Particle Simulation
- Asynchronous Compute
- Render Pass Optimization
- Render Target Reuse
- Dynamic Render Resolution
- Adaptive Shadow Resolution
- Shadow Distance Scaling
- Shadow Cascades Optimization
- Reflection Resolution Scaling
- Volumetric Resolution Scaling
- Particle Density Scaling
- LOD-Based Shader Complexity
- Distance-Based Material Simplification
- Texture Streaming Budgets
- GPU Memory Management
- Draw Call Reduction
- Overdraw Reduction
- Fill-Rate Optimization
- Bandwidth Optimization
- Shader Instruction Optimization
- Occlusion-Based Rendering
- Temporal Effect Reuse
- Cached Lighting
- Cached Reflections
- Adaptive Quality Scaling
- Multi-Threaded Rendering
- Efficient Post-Processing Pipelines

## 6. Vehicle dynamics and simulation inventory

Preserve every system below as an individually traceable requirement.

### 6.1 Vehicle mass and chassis

- Vehicle mass and weight distribution
- Center of gravity and center of pressure
- Chassis dynamics and chassis flex
- Weight transfer under acceleration, braking, and cornering
- Body roll, pitch, dive, and squat
- Yaw dynamics and rotational inertia
- Multi-body vehicle dynamics
- Wheelbase and track width effects
- Chassis torsional rigidity
- Vehicle balance and stability
- Longitudinal and lateral acceleration
- G-force simulation

### 6.2 Suspension

- Suspension geometry and kinematics
- Suspension compression and rebound
- Spring rates and damper settings
- Bump stops and droop limits
- Anti-roll bars
- Ride height and ground clearance
- Suspension travel
- Suspension preload
- Suspension friction
- Suspension compliance
- Suspension flex
- Roll centers
- Camber gain
- Bump steer
- Anti-dive and anti-squat geometry
- Wheel articulation
- Suspension response to bumps and kerbs

### 6.3 Steering

- Steering geometry
- Ackermann steering
- Caster angle
- Camber angle
- Toe angle
- Steering ratio
- Steering lock
- Steering rack characteristics
- Steering sensitivity and linearity
- Steering inertia and friction
- Scrub radius
- Self-aligning torque
- Steering return behavior
- Steering compliance
- Steering feedback
- Countersteering
- Steering response under load

### 6.4 Tires

- Tire contact patch simulation
- Tire deformation
- Tire carcass deformation
- Tire sidewall flex
- Tire tread deformation
- Tire pressure
- Tire temperature
- Inner, middle, and outer tire temperatures
- Tire heat distribution
- Tire thermal history
- Tire warm-up and cooling
- Tire wear and degradation
- Tire grip curves
- Tire load sensitivity
- Longitudinal and lateral grip
- Combined-slip behavior
- Slip angle and slip ratio
- Peak grip behavior
- Progressive grip loss
- Tire saturation and recovery
- Tire hysteresis
- Tire construction differences
- Tire compound differences
- Slick, intermediate, and wet-weather tires
- Tire blistering and graining
- Flat spots
- Punctures and blowouts
- Tire overheating
- Tire aging
- Pressure changes during driving
- Tire-road interaction

### 6.5 Engines and powertrains

- Engine torque curves
- Horsepower curves
- RPM behavior and rev limiters
- Engine inertia and friction
- Throttle response and sensitivity
- Engine braking
- Naturally aspirated engine characteristics
- Turbocharging and supercharging
- Turbo lag and boost pressure
- Turbocharger inertia
- Intercooler behavior
- Intake airflow
- Exhaust flow and backpressure
- Engine cooling
- Coolant temperature
- Oil temperature and pressure
- Lubrication and oil circulation
- Oil starvation
- Engine heat transfer
- Combustion behavior
- Fuel injection behavior
- Ignition timing
- Valve timing
- Engine mapping
- Cylinder misfires
- Engine vibration
- Engine wear and damage
- Engine overheating and failure
- Electric motor torque delivery
- Hybrid powertrain behavior
- Battery temperature and power delivery
- Regenerative braking
- Energy recovery and deployment

### 6.6 Drivetrain and transmission

- Front-wheel drive behavior
- Rear-wheel drive behavior
- All-wheel drive behavior
- Torque distribution
- Torque vectoring
- Open differentials
- Limited-slip differentials
- Locking differentials
- Electronic differentials
- Differential preload
- Differential acceleration and deceleration settings
- Differential coast behavior
- Driveshaft and axle behavior
- CV joint behavior
- Drivetrain inertia and vibration
- Drivetrain losses
- Gear ratios
- Final drive ratios
- Gear engagement
- Manual transmission behavior
- Sequential transmission behavior
- Dual-clutch transmission behavior
- Automatic transmission behavior
- Clutch engagement and slip
- Clutch wear and temperature
- Gear synchronization
- Gearshift timing
- Transmission inertia
- Transmission wear and damage
- Wheelspin and traction recovery

### 6.7 Braking

- Brake pressure and force
- Brake bias and force distribution
- Brake temperature
- Brake disc and pad temperatures
- Brake fade
- Brake wear
- Brake cooling
- Brake locking
- Brake modulation
- Brake pedal response and pressure
- Hydraulic braking systems
- Brake fluid temperature and pressure
- Brake rotor deformation
- ABS behavior and modulation
- Regenerative braking interaction
- Brake failure
- Handbrake behavior

### 6.8 Aerodynamics

- Aerodynamic drag
- Downforce and lift
- Aerodynamic balance
- Center of pressure
- Ground effect
- Venturi tunnels
- Underbody airflow
- Diffuser performance
- Front and rear wing performance
- Splitter performance
- Canard performance
- Airfoil behavior
- Airflow separation
- Turbulent airflow
- Aerodynamic stall
- Drag and lift coefficients
- Downforce distribution
- Ride-height sensitivity
- Pitch and yaw sensitivity
- Active aerodynamics
- Adjustable aerodynamic components
- DRS behavior
- Slipstreaming and drafting
- Dirty air and wake turbulence
- Crosswind effects
- Cooling airflow and cooling drag
- Air density and altitude effects

### 6.9 Roads and surfaces

- Accurate road geometry
- Real-world road elevation where data is available
- Elevation changes and gradients
- Banking and corner camber
- Road width and corner radius
- Road crown
- Surface irregularities
- Road bumps and undulations
- Potholes and cracks
- Surface roughness
- Kerb geometry and height
- Kerb deformation and impact physics
- Runoff surfaces
- Gravel traps
- Sand traps
- Grass and dirt surfaces
- Concrete surfaces
- Asphalt composition and age
- Asphalt deterioration
- Asphalt temperature and grip
- Rubber accumulation
- Racing line rubbering
- Track evolution
- Track drainage
- Surface water accumulation
- Oil and fluid spills
- Loose gravel and debris
- Dust and dirt accumulation
- Changing surface friction
- Off-road grip differences
- Surface transitions

### 6.10 Weather and environment

- Dynamic weather
- Rainfall intensity and accumulation
- Localized rainfall
- Ambient and surface temperature
- Surface temperature
- Wind speed and direction
- Wind gusts and crosswinds
- Headwind and tailwind effects
- Humidity and atmospheric pressure
- Air density changes
- Altitude effects
- Fog and mist
- Visibility changes
- Wet-weather physics
- Drying racing lines
- Water drainage
- Puddle formation
- Standing water
- Water depth and displacement
- Aquaplaning and hydroplaning
- Tire spray generation
- Windshield water accumulation
- Environmental effects on vehicle performance
- Seasonal weather conditions
- Day and night lighting conditions

### 6.11 Driving behavior and handling

- Realistic racing lines
- Optimal and alternative racing lines
- Braking points
- Turn-in points
- Apex positioning
- Corner exit positioning
- Trail braking
- Threshold braking
- Left-foot braking
- Heel-and-toe downshifting
- Rev matching
- Double-clutching
- Throttle modulation
- Steering modulation
- Countersteering
- Oversteer and understeer behavior
- Oversteer recovery
- Understeer recovery
- Wheelspin management
- Traction management
- Braking stability
- Cornering stability
- Grip limits
- Corner entry, mid-corner, and exit behavior
- High-speed and low-speed handling
- Transient and steady-state handling
- Yaw response
- Vehicle rotation
- Drift and sliding physics
- Slip recovery
- Loss of control and spin behavior
- Rollover physics
- Wheel lift
- Airborne vehicle behavior
- Jump and landing physics
- Kerb riding
- Surface transition handling
- Realistic vehicle control limitations

### 6.12 Collision, damage, and mechanical reliability

- Collision detection and response
- Vehicle deformation
- Chassis and frame damage
- Structural deformation
- Crumple zones
- Suspension damage
- Steering damage
- Wheel and tire damage
- Brake damage
- Engine and transmission damage
- Differential damage
- Radiator and cooling system damage
- Aerodynamic damage
- Broken wings and splitters
- Detached components
- Body panel deformation
- Windshield damage
- Debris generation
- Collision energy transfer
- Impact forces and angles
- Impact velocity
- Progressive damage
- Damage-dependent handling
- Damage-dependent performance
- Suspension and steering failure
- Wheel misalignment
- Mechanical failure
- Realistic component fatigue
- Component wear
- Engine reliability
- Transmission reliability
- Differential reliability
- Suspension reliability
- Brake reliability
- Cooling system reliability
- Electrical system reliability
- Hydraulic system reliability
- Battery degradation
- Oil degradation
- Excessive vibration
- Mechanical overheating
- Over-revving damage
- Component fatigue
- Mechanical stress

### 6.13 Thermal and fluid systems

- Fluid dynamics
- Oil circulation
- Coolant circulation
- Hydraulic pressure
- Brake fluid behavior
- Thermal conductivity
- Heat transfer
- Thermal expansion
- Tire heat transfer
- Brake heat transfer
- Engine heat transfer
- Drivetrain heat transfer
- Radiator efficiency
- Intercooler efficiency
- Brake duct efficiency
- Tire cooling
- Aerodynamic cooling
- Vehicle thermal management

### 6.14 Force feedback and peripheral simulation

- Realistic steering wheel resistance
- Force feedback
- Self-aligning torque
- Tire grip feedback
- Understeer and oversteer feedback
- Suspension feedback
- Kerb feedback
- Road texture feedback
- Wheel vibration
- Brake pedal resistance
- Load-cell pedal support
- Clutch pedal support
- H-pattern shifter support
- Sequential shifter support
- Handbrake support
- Direct-drive wheel support
- Steering rotation calibration
- Steering lock calibration
- Realistic steering wheel rotation
- Hardware input latency
- Force feedback frequency
- High-frequency physics calculations

### 6.15 Numerical quality and validation

- Consistent physics across frame rates
- Accurate numerical integration
- Collision solver accuracy
- Tire model stability
- Suspension solver stability
- Aerodynamic calculation accuracy
- Fluid interaction accuracy
- Realistic mechanical constraints
- Manufacturer-sourced vehicle specifications
- Real-world vehicle measurements
- Real-world performance validation
- Professional driver testing where available
- Engineering validation
- Telemetry validation
- Repeatable physics testing
- Deterministic physics where appropriate
- Consistent physics behavior
- Realistic vehicle-specific handling characteristics
- Realistic drivetrain-specific behavior
- Realistic tire-specific behavior
- Realistic suspension-specific behavior
- Realistic aerodynamic sensitivity
- Realistic environmental effects on vehicle performance
- Physically consistent interactions between all vehicle systems

## 7. Optimization inventory

Preserve all optimization techniques below as individually traceable entries. Some are renderer-specific, hardware-specific, redundant, or alternatives. Do not implement blindly. Benchmark, classify, and select appropriately.

### 7.1 Visibility and culling

- Frustum culling
- Hierarchical frustum culling
- Occlusion culling
- Hierarchical occlusion culling
- Software occlusion culling
- GPU-driven occlusion culling
- Temporal occlusion culling
- Depth-buffer occlusion culling
- Conservative occlusion culling
- Portal-based visibility culling
- Sector-based visibility culling
- Distance-based object culling
- Per-object draw-distance limits
- Per-material visibility limits
- Per-camera culling
- Back-face culling
- Front-to-back rendering
- Early-Z rejection
- Hierarchical Z-buffering
- Depth prepasses
- Depth-only rendering
- Subpixel geometry culling
- Small-object culling
- Screen-space size culling
- Projected-area culling
- Temporal visibility coherence
- Visibility caching
- Visibility prediction
- Asynchronous occlusion queries
- Bounding-volume hierarchy optimization
- Spatial partitioning
- Octree-based scene management
- Quadtree-based scene management
- BSP trees
- BVH acceleration structures
- Loose octrees
- Grid-based spatial indexing
- Hashed spatial grids
- World partitioning
- Scene-sector streaming
- Hierarchical scene graphs
- Static visibility preprocessing
- Visibility cell baking

### 7.2 LOD, geometry, and mesh processing

- Level of Detail (LOD)
- Hierarchical LOD (HLOD)
- Automatic LOD generation
- Distance-based LOD
- Screen-space-error LOD
- Pixel-coverage LOD
- View-dependent LOD
- Continuous LOD
- Progressive mesh simplification
- Quadric-error mesh decimation
- Geometry clustering
- Mesh merging
- Static mesh batching
- Dynamic mesh batching
- GPU instancing
- Indirect instanced rendering
- Multi-draw indirect rendering
- Meshlet-based rendering
- Cluster-based rendering
- Cluster frustum culling
- Cluster occlusion culling
- Geometry streaming
- Progressive geometry streaming
- Vertex cache optimization
- Vertex-fetch optimization
- Triangle reordering
- Index-buffer optimization
- Vertex deduplication
- Vertex quantization
- Vertex attribute compression
- Mesh compression
- Index-buffer compression
- 16-bit vertex indices
- Reduced vertex attribute precision
- Packed vertex formats
- Octahedral normal encoding
- Quaternion-based tangent encoding
- Compressed tangent frames
- Half-precision vertex attributes
- Quantized UV coordinates
- Quantized vertex colors
- Geometry impostors
- Billboard impostors
- View-dependent impostors
- Depth impostors
- Normal impostors
- Parallax impostors
- Distant object replacement
- Static geometry baking
- Shared geometry buffers
- Mesh consolidation by material

### 7.3 Draw calls, render submission, and state

- Draw-call reduction
- Material batching
- State-change reduction
- Pipeline-state caching
- Shader binding caching
- Descriptor-set caching
- Resource binding consolidation
- Persistent GPU resource binding
- Multi-draw indirect submission
- GPU-driven rendering
- GPU-resident object management
- Render-command batching
- Parallel command generation
- Render-thread decoupling
- Render-state sorting
- Material sorting
- Depth sorting
- Render queue optimization
- Pipeline-state object precompilation
- Shader permutation reduction
- Shader variant stripping
- Shader compilation caching
- Shader warmup
- PSO caching
- Material consolidation
- Texture atlasing
- Texture-array usage
- Bindless resource access
- Descriptor indexing
- Reduced resource rebinding
- Instanced material properties
- Shared material parameters

### 7.4 Shader and material optimization

- Shader instruction reduction
- Dead-code elimination
- Constant folding
- Common subexpression elimination
- Branch elimination
- Branch flattening
- Branch divergence reduction
- Shader specialization
- Specialized shader variants
- Shader function inlining
- Reduced texture sampling
- Texture sampling reuse
- Texture fetch consolidation
- Appropriate texture formats
- Appropriate texture precision
- Half-precision arithmetic
- Reduced precision arithmetic
- Fixed-point arithmetic
- Precomputed shader constants
- Lookup tables
- Baked mathematical functions
- Approximate mathematical functions
- Fast inverse square root
- Approximate reciprocal operations
- Approximate trigonometric functions
- Polynomial approximation
- LUT-based BRDF evaluation
- Simplified BRDF models
- Shared lighting calculations
- Vertex-shader lighting
- Reduced shader register pressure
- Shader instruction scheduling
- Texture cache locality optimization
- Coherent texture access
- Static shader branching
- Shader compilation at load time
- Offline shader compilation
- Shader binary caching

### 7.5 Lighting, shadows, and reflections optimization

- Baked lighting
- Baked indirect lighting
- Baked ambient occlusion
- Baked lightmaps
- Directional lightmaps
- Light probes
- Spherical harmonics lighting
- Precomputed radiance transfer
- Irradiance volumes
- Irradiance probes
- Probe interpolation optimization
- Probe visibility caching
- Light culling
- Per-object light culling
- Per-cluster light culling
- Tiled deferred lighting
- Clustered deferred lighting
- Forward+ lighting
- Light-grid acceleration
- Light-volume optimization
- Shadow caster culling
- Shadow receiver culling
- Shadow distance limits
- Shadow LOD
- Shadow map resolution scaling
- Shadow atlas packing
- Shadow map caching
- Cached static shadows
- Cached static lighting
- Selective dynamic shadows
- Contact-shadow distance limits
- Cascade shadow optimization
- Cascade count reduction
- Cascade distribution optimization
- Shadow filtering optimization
- Percentage-closer filtering optimization
- Moment shadow maps
- Variance shadow maps
- Exponential shadow maps
- Screen-space shadow optimization
- Distance-field shadow optimization
- Distance-field caching
- Volumetric fog temporal reprojection
- Light probe caching
- Static reflection probes
- Reflection probe blending optimization
- Reflection probe update scheduling
- Planar reflection update throttling
- Planar reflection resolution scaling
- Reflection update-on-demand
- Screen-space reflection resolution scaling
- Reflection distance limits

### 7.6 Texture and material memory optimization

- Mipmapping
- Automatic mipmap generation
- Mip streaming
- Virtual texturing
- Sparse texture residency
- Texture compression
- Block-compressed texture formats
- GPU-native texture formats
- Texture resolution optimization
- Texture memory budgeting
- Texture deduplication
- Texture reuse
- Texture cache locality
- Texture streaming
- Asynchronous texture streaming
- Predictive texture streaming
- Distance-based texture resolution
- Screen-space texture resolution
- Texture LOD bias
- Anisotropic filtering optimization
- Trilinear filtering optimization
- Reduced material count
- Material instancing
- Material parameter sharing
- Material feature stripping
- Packed material channels
- Combined metallic-roughness maps
- Combined occlusion-roughness-metallic maps
- Texture channel reuse
- Reduced transparency
- Alpha-test optimization
- Alpha-to-coverage
- Dithered transparency
- Material LOD
- Procedural material caching
- Procedural texture baking
- Texture baking
- Decal atlasing
- Decal culling
- Decal distance limits
- Decal update throttling

### 7.7 Post-processing optimization

- Post-processing pass consolidation
- Post-processing pass elimination
- Reduced render-target count
- Reduced render-target resolution
- Half-resolution effects
- Quarter-resolution effects
- Adaptive post-processing resolution
- Dynamic resolution scaling
- Temporal upscaling
- Spatial upscaling
- Temporal antialiasing optimization
- FXAA
- SMAA
- MSAA
- TAA history optimization
- Temporal reprojection
- Temporal accumulation
- Temporal denoising
- Motion blur sample reduction
- Depth of field sample reduction
- Bloom downsampling
- Bloom pass consolidation
- Ambient occlusion downsampling
- Screen-space reflection downsampling
- Volumetric effect downsampling
- Color grading LUTs
- LUT-based tone mapping
- Combined color grading passes
- Sharpening pass consolidation
- Bilateral filtering optimization
- Separable Gaussian blur
- Compute-based post-processing
- Post-process effect culling

### 7.8 Memory and resource lifecycle

- Memory pooling
- Object pooling
- GPU resource pooling
- Buffer pooling
- Texture pooling
- Transient resource allocation
- Transient render targets
- Transient attachment aliasing
- Render graph resource aliasing
- Memory defragmentation
- Memory arena allocation
- Linear allocators
- Ring-buffer allocation
- Stack allocators
- Frame-based allocators
- Allocation-free frame loops
- Reduced heap allocation
- Reduced garbage collection
- Garbage collection scheduling
- Memory fragmentation reduction
- Asset deduplication
- Resource sharing
- Reference-counted resource management
- Resource lifetime tracking
- Unused asset unloading
- Asset streaming
- Asynchronous asset loading
- Predictive asset loading
- Memory-mapped asset loading
- Compressed asset storage
- Runtime decompression scheduling
- Texture residency management
- GPU memory budgeting
- CPU memory budgeting
- Render-target reuse
- Buffer reuse
- Double buffering
- Triple buffering
- Reduced resource duplication

### 7.9 CPU, threading, and data layout

- Multithreaded rendering preparation
- Parallel job systems
- Task-based scheduling
- Work stealing
- Thread-pool reuse
- CPU affinity tuning
- Lock-free data structures
- Lock-free queues
- Atomic operation reduction
- Mutex contention reduction
- Read-copy-update structures
- Double-buffered simulation data
- Data-oriented design
- Entity Component System architecture
- Structure of Arrays data layout
- Array of Structures of Arrays
- Cache-friendly memory layouts
- Cache-line alignment
- False-sharing prevention
- Branch prediction optimization
- Branchless algorithms
- SIMD vectorization
- Auto-vectorization
- Explicit SIMD
- AVX optimization
- AVX2 optimization
- AVX-512 optimization
- NEON optimization
- SIMD-friendly data structures
- Loop unrolling
- Loop fusion
- Loop interchange
- Loop tiling
- Cache blocking
- Prefetching
- Reduced pointer chasing
- Reduced virtual function dispatch
- Function-call overhead reduction
- Hot-path specialization
- Cold-path separation
- Parallel frustum culling
- Parallel animation updates
- Parallel particle simulation
- Parallel physics calculations
- Parallel scene updates
- Asynchronous resource processing
- Workload prioritization
- Frame-budget scheduling
- Incremental computation

Browser implementation must not claim access to native CPU intrinsics unavailable to JavaScript. Preserve these requirements as platform-dependent research items and use browser-supported equivalents where available.

### 7.10 Physics and collision optimization

- Fixed-timestep simulation
- Adaptive simulation frequency
- Selective physics updates
- Physics broadphase optimization
- Sweep-and-prune collision detection
- Spatial hashing
- BVH-based collision detection
- AABB collision rejection
- Collision-layer filtering
- Collision masks
- Collision complexity reduction
- Simplified collision meshes
- Convex collision decomposition
- Collision shape reuse
- Continuous collision detection optimization
- Sleeping rigid bodies
- Island-based physics simulation
- Constraint batching
- Constraint solver iteration optimization
- Warm starting
- Temporal coherence in collision detection
- Cached contact manifolds
- Cached collision results
- Parallel broadphase processing
- Parallel constraint solving
- Deterministic physics scheduling
- Reduced unnecessary raycasts
- Raycast batching
- Raycast caching
- Wheel-contact query optimization
- Track collision acceleration structures
- Track-sector collision partitioning
- Track surface material lookup caching
- Reduced redundant tire-force calculations
- Precomputed tire lookup tables
- Precomputed aerodynamic lookup tables
- Incremental aerodynamic calculations
- SIMD vehicle dynamics calculations
- Shared environmental calculations
- Adaptive simulation fidelity
- Distance-based simulation fidelity
- Visibility-based simulation fidelity

### 7.11 Animation optimization

- Animation LOD
- Skeleton LOD
- Bone-count reduction
- Bone update culling
- Animation update throttling
- Animation pose caching
- Animation blending optimization
- Animation compression
- Keyframe reduction
- Quaternion animation compression
- Animation curve simplification
- Animation state caching
- GPU skinning
- Compute-based skinning
- CPU skinning optimization
- Shared animation data
- Animation instancing
- Procedural animation caching
- Inverse kinematics update throttling

### 7.12 Particle optimization

- Particle pooling
- Particle instancing
- GPU particle simulation
- Particle simulation LOD
- Particle culling
- Particle distance limits
- Particle spawn budgeting
- Particle lifetime optimization
- Particle update throttling
- Particle collision simplification
- Particle collision culling
- Particle texture atlasing
- Particle batching
- Particle overdraw reduction
- Particle transparency reduction
- Particle system consolidation
- Particle simulation decimation
- Particle update scheduling
- Cached particle animations
- Flipbook animation
- Impostor-based effects

### 7.13 World and environment optimization

- Track-sector streaming
- Track-section visibility culling
- Track geometry instancing
- Track geometry batching
- Repeated asset instancing
- Modular environment construction
- Static environment batching
- Precomputed track visibility
- Precomputed environmental lighting
- Precomputed shadowing
- Precomputed reflections
- Distance-based environmental detail
- Distant scenery impostors
- Distant vegetation simplification
- Vegetation instancing
- Vegetation density LOD
- Foliage culling
- Foliage animation throttling
- Procedural placement caching
- Procedural generation baking
- Terrain LOD
- Terrain chunking
- Terrain streaming
- Terrain clipmaps
- Geometry clipmaps
- Terrain texture streaming
- Terrain material blending optimization
- Road mesh simplification
- Road surface material consolidation
- Track collision mesh simplification
- Track surface lookup acceleration

### 7.14 Offline asset and build optimization

- Offline asset optimization
- Offline mesh simplification
- Offline texture compression
- Offline texture baking
- Offline shader compilation
- Offline visibility baking
- Offline lighting baking
- Offline animation compression
- Offline collision generation
- Offline material consolidation
- Asset dependency deduplication
- Asset database indexing
- Binary asset serialization
- Compact asset formats
- Asset compression
- Chunked asset packages
- Incremental asset loading
- Asynchronous decompression
- Background asset processing
- Predictive asset preloading
- Asset cache warming

### 7.15 Render graph and synchronization optimization

- Render graph architecture
- Render pass dependency optimization
- Render pass merging
- Render pass elimination
- Resource barrier minimization
- Pipeline synchronization reduction
- GPU/CPU synchronization reduction
- Asynchronous compute
- Frame pipelining
- CPU/GPU workload overlap
- Frame latency optimization
- Triple-buffered frame resources
- Reduced GPU stalls
- Reduced CPU stalls
- Reduced pipeline flushes
- Reduced state transitions
- Fence minimization
- Command-buffer reuse
- Deferred resource destruction
- Frame-based resource lifetime management
- Adaptive frame pacing
- Frame-time budgeting
- Adaptive quality management
- Performance-based workload scheduling
- Dynamic workload scaling
- Prioritized rendering
- Visibility-driven workload allocation

### 7.16 Experimental and emerging optimization

- Neural texture compression
- Neural material compression
- Neural radiance caching
- Neural denoising
- Neural super-resolution
- Neural image reconstruction
- Neural appearance approximation
- Learned texture filtering
- Learned level-of-detail selection
- Learned visibility prediction
- Machine-learning-based asset simplification
- Radiance-field impostors
- 3D Gaussian splat impostors
- Compressed radiance fields
- Sparse voxel representations
- Sparse voxel octrees
- Surface cache lighting
- Radiance caching
- Irradiance caching
- World-space radiance probes
- Temporal radiance reuse
- Spatiotemporal blue-noise sampling
- Blue-noise dithering
- Checkerboard rendering
- Interleaved sampling
- Adaptive shading
- Variable-rate shading
- Foveated rendering
- Content-adaptive shading
- Adaptive sample allocation
- Temporal sample reuse
- Reprojection-based rendering
- Motion-vector-guided reconstruction
- Disocclusion-aware temporal reconstruction
- Hierarchical screen-space processing
- Sparse rendering
- Software-defined visibility buffers
- Visibility-buffer rendering
- Deferred material evaluation
- GPU-driven scene graphs
- GPU-driven LOD selection
- GPU-generated indirect draw commands
- GPU-side instance compaction
- GPU-side frustum culling
- GPU-side cluster culling
- GPU-side particle management
- GPU-side animation updates
- GPU-side resource residency management

### 7.17 Profiling and automated optimization

- CPU profiling
- GPU profiling
- Frame-time profiling
- Render-thread profiling
- Memory profiling
- Allocation profiling
- Shader profiling
- Draw-call profiling
- Overdraw visualization
- GPU occupancy analysis
- Shader register analysis
- Texture bandwidth analysis
- Pipeline stall analysis
- Cache-miss analysis
- Automated performance regression testing
- Automated scene benchmarking
- Automated LOD validation
- Automated shader variant analysis
- Automated asset optimization
- Automated texture resolution selection
- Automated draw-call analysis
- Automated bottleneck detection
- Runtime performance telemetry
- Per-scene performance budgets
- Per-asset performance budgets
- Frame-time percentile tracking
- Adaptive quality based on measured bottlenecks

## 8. Controls and peripherals

- Keyboard input.
- Gamepad/controller input.
- Touchscreen input.
- Mobile device detection.
- Responsive mobile control layouts.
- Steering wheel support where browser APIs permit.
- Pedal support where browser APIs permit.
- Load-cell pedal support where feasible.
- H-pattern shifter support where feasible.
- Sequential shifter support where feasible.
- Handbrake support where feasible.
- Steering rotation calibration.
- Steering lock calibration.
- Pedal calibration.
- Dead zones.
- Sensitivity curves.
- Input remapping.
- Device profiles.
- Input latency measurement where possible.
- True force feedback investigation and modular adapters.
- Explicit distinction between rumble and torque-based FFB.

## 9. User experience and UI presets

The game must use a video-game UX rather than a generic website layout.

Required game flow:
- Boot/loading.
- Main menu.
- Garage.
- Vehicle selection.
- World entry.
- Driving HUD.
- Pause menu.
- Settings.
- Input configuration.
- Performance setup.
- Simulation-depth setup.
- Save/resume.

Required UI presets:

1. **Driving:** immersive, minimal HUD.
2. **Casual:** approachable information and assistance.
3. **Light Racing:** speed, gear, route/lap information, timing, basic telemetry.
4. **Competitive Racing:** detailed telemetry, timing, tire and vehicle information, configurable displays.
5. **Performance Monitoring:** FPS, frame time, available CPU/GPU/memory information, rendering and streaming diagnostics.
6. **Debugging:** coordinates, world seed/chunks, physics state, collision geometry, AI state, rendering diagnostics, logs, and developer controls.

Presets must be configurable and must not prevent users from mixing individual widgets.

## 10. Simulation depth

Provide profiles such as:
- Arcade.
- Assisted.
- Simulation.
- Hardcore.

Expose relevant individual assists and realism settings, including ABS, traction control, stability control, steering assistance, transmission behavior, damage, tire temperature/wear, mechanical failures, weather influence, and fuel/energy management.

Keep the underlying simulation model coherent across profiles.

## 11. Automated performance configuration

Allow users to choose a target FPS and quality preference.

The benchmark system must:
- Detect browser and device capabilities.
- Detect available rendering APIs and extensions.
- Run representative scenes.
- Measure actual frame-time behavior.
- Test relevant quality settings.
- Identify measurable bottlenecks.
- Recommend a suitable configuration.
- Allow manual overrides.
- Save and restore profiles.
- Avoid claiming impossible performance targets.
- Avoid fabricated benchmark results.

## 12. Audio

Create an extensible audio specification for:
- Engine sound by RPM and load.
- Intake and exhaust.
- Transmission and drivetrain.
- Tire and road noise.
- Wind and aerodynamic noise.
- Suspension and impact sounds.
- Collision and damage.
- Weather and environment.
- Traffic and police.
- Interior/exterior acoustic differences.
- Spatial audio where supported.
- Audio performance and mixing controls.

## 13. Save data and persistence

Investigate browser-native persistence for:
- Settings.
- Input profiles.
- Selected vehicles.
- World seeds.
- Player progress.
- Vehicle configuration.
- Garage state.
- Benchmark profiles.
- User preferences.

Provide versioned save data and safe migration behavior.

## 14. Performance tiers

Provide configurable quality levels and independent settings where appropriate.

Quality adaptation may include:
- Resolution and render scale.
- Shadow distance and resolution.
- Reflection quality.
- Lighting quality.
- Ambient occlusion.
- Volumetrics.
- Particle density.
- Vegetation density.
- Geometry LOD.
- Traffic density.
- Simulation fidelity for distant agents.
- Texture resolution and streaming budgets.
- Post-processing.
- Adaptive workload scheduling.

Never assume all effects are available on all devices.

## 15. Asset policy

Prefer user-owned, supplied, authorized, or appropriately licensed assets where they materially improve quality.

Maintain `ASSET_MANIFEST.md`.

Record source, provenance, license/permission, modifications, and intended distribution.

Public repository and GitHub Pages assets must be cleared for public redistribution. Keep uncleared personal-use assets outside public commits and deployments.

Use procedural alternatives and placeholders where required.

## 16. Validation and testing

Create repeatable tests for:
- Procedural determinism.
- Road graph connectivity.
- Road geometry and collision consistency.
- Vehicle physics invariants.
- Tire and suspension stability.
- Fixed-timestep behavior.
- Input calibration.
- Save/load.
- Renderer capability fallback.
- Standalone HTML packaging.
- Absence of WASM.
- Absence of required remote runtime dependencies.
- GitHub Pages deployment.
- Performance regression.
- Visual regression where feasible.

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
