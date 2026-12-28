# DRIVE AMERICA — ROADMAP

1. **Phase 1 — Foundation & Standalone Runtime**
   - 1.1 Architecture & non-WASM engine evaluation (ADR-0001, ADR-0002).
   - 1.2 Single-file build pipeline & automated standalone compliance checks.
   - 1.3 Deterministic PRNG, math utilities, and configuration system.
2. **Phase 2 — Procedural World & Road Network**
   - 2.1 Seeded terrain heightfield & biome distribution.
   - 2.2 Continuous American road hierarchy (interstate, rural, scenic, town streets).
   - 2.3 Deterministic chunk streaming & roadside prop placement (trees, signs, poles, buildings).
3. **Phase 3 — Vehicle Dynamics & Simulation**
   - 3.1 Vehicle specification catalog with provenance metadata.
   - 3.2 Fixed-timestep (`120 Hz`) chassis, weight transfer, tire slip, suspension, drivetrain, braking, and aero model.
   - 3.3 Road surface friction & weather modifiers.
   - 3.4 Simulation depth profiles (Arcade, Assisted, Simulation, Hardcore) with ABS, TC, ESC toggles.
4. **Phase 4 — Rendering, Audio & Visual Presentation**
   - 4.1 Pure WebGL2 GLSL ES 3.00 renderer with sky dome, lighting, fog, and procedural textures.
   - 4.2 Player vehicle & AI traffic vehicle rendering with working lights, wheels, and follow/cockpit cameras.
   - 4.3 Procedural Web Audio API engine, wind, and tire scrub synthesis.
5. **Phase 5 — Game-First UX, Inputs & Benchmarking**
   - 5.1 Unified keyboard, gamepad, and touch input abstraction.
   - 5.2 Game flow (Boot, Main Menu, Garage, Driving, Pause, Settings).
   - 5.3 All 6 configurable UI presets (Driving, Casual, Light Racing, Competitive Racing, Performance Monitoring, Debugging).
   - 5.4 Adaptive quality benchmark runner & `localStorage` persistence.
6. **Phase 6 — Expansion Backlog**
   - Advanced multi-lane interchanges, intersections, bridges, tunnels, traffic lights, police pursuit AI, detailed vehicle interiors, expanded weather/particle systems, and additional PBR/post-processing techniques cataloged in `SPEC.md`.
