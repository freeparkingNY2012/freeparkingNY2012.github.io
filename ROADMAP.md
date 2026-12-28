# DRIVE AMERICA — ROADMAP

Phases are ordered by dependency. No time estimates, schedules, or deadlines are used.

- **Phase 1: Bootstrap, Architecture & Constraints Verification**
  - Disqualify Godot WASM export (`ADR-0002`).
  - Select zero-dependency WebGL2 + Canvas2D fallback stack (`ADR-0003`).
  - Establish repository docs, traceability, build bundler, standalone verifier, and test runner.
- **Phase 2: Core Foundation (`src/core/`)**
  - Deterministic PRNG, math utilities, fixed-timestep loop, versioned persistence.
- **Phase 3: Procedural World & Road Network (`src/world/`)**
  - Deterministic seeded chunk manager, American road hierarchy (Interstate, Arterial, Collector, Local), elevation, terrain, surface friction, roadside objects, signs, markings, vegetation, buildings.
- **Phase 4: Unified Vehicle Dynamics (`src/sim/`)**
  - Vehicle database (muscle, supercar, daily driver, German performance, Japanese sports cars).
  - Mass/weight distribution, load transfer, suspension, Ackermann steering, tire combined-slip/temp/wear, engine torque curve, transmission/drivetrain, braking/ABS, aerodynamics.
  - Civilian traffic & police AI.
- **Phase 5: Rendering, Audio & Input (`src/render/`, `src/audio/`, `src/input/`)**
  - Capability detection, procedural textures, WebGL2 forward renderer + Canvas2D fallback, dynamic sky/fog/lighting/headlights.
  - Real frame-time benchmark & adaptive quality.
  - Keyboard, Gamepad, Touch controls with deadzones/sensitivity.
  - Procedural Web Audio synthesizer.
- **Phase 6: Game-First UX & Presets (`src/ui/`)**
  - Boot/loading, Main Menu, Garage, Driving HUD, Pause, Settings, Input Config, Benchmark Setup.
  - 6 configurable UI presets: Driving, Casual, Light Racing, Competitive Racing, Performance Monitoring, Debugging.
  - 4 simulation depth profiles: Arcade, Assisted, Simulation, Hardcore.
- **Phase 7: Advanced Rendering, Physics & World Expansion**
  - Road interchanges, bridges/tunnels, weather/wetness/puddles/rain, reflections, shadows, vehicle damage visuals, WebHID steering wheel adapters.
