# DRIVE AMERICA — SYSTEM ARCHITECTURE

## Overview

Drive America is built as a modular, zero-dependency ES module codebase bundled into a single self-contained, non-WASM HTML deliverable (`dist/drive-america.html` and root `index.html`).

```text
src/
├── core/
│   ├── prng.js          # Deterministic Mulberry32 PRNG & coordinate hashing
│   ├── math.js          # Vector/angle/clamp/lerp/unit conversion helpers
│   ├── loop.js          # Fixed-timestep simulation accumulator (120 Hz)
│   └── storage.js       # Versioned localStorage save/load & safe migration
├── sim/
│   ├── vehicles-db.js   # Vehicle specifications (muscle, supercar, daily, German, JDM)
│   ├── tire.js          # Slip ratio/angle, load sensitivity, combined-slip grip, temp/wear
│   ├── powertrain.js    # Torque curve, RPM, rev limiter, transmission, drivetrain
│   ├── vehicle.js       # Unified 6-DOF-inspired chassis, suspension, steering, aero, brakes
│   └── traffic.js       # Civilian traffic & police AI vehicles with lane-following
├── world/
│   ├── road-network.js  # Deterministic American road hierarchy & elevation/surface query
│   └── chunk-manager.js # Streamed chunk generation (terrain, roads, props, buildings, trees)
├── render/
│   ├── capabilities.js  # WebGPU/WebGL2/Canvas2D/Audio/Gamepad/WebHID capability detection
│   ├── textures.js      # Procedural asphalt, grass, sky, noise texture generators
│   ├── renderer.js      # WebGL2 3D forward renderer + Canvas2D fallback renderer
│   └── benchmark.js     # Real frame-time benchmark & adaptive quality recommender
├── input/
│   └── input.js         # Keyboard, Gamepad, Touch input abstraction, deadzones, curves
├── audio/
│   └── audio.js         # Procedural Web Audio engine, tire, wind, and impact synthesizer
├── ui/
│   └── hud.js           # Game-first UX: menus, garage, 6 HUD presets, settings, pause
└── app.js               # Main game orchestrator binding loop, sim, world, render, input, UI
scripts/
├── build.mjs            # Zero-dependency bundler -> dist/drive-america.html + index.html
└── verify-standalone.mjs# Verifies zero WASM, zero external runtime dependencies/URLs
tests/
└── run-tests.mjs        # Headless Node.js unit & determinism test suite
```

## Data Flow

1. **Input** (`src/input/input.js`) polls keyboard, gamepad, and touch into a normalized `ControlState` (`throttle`, `brake`, `steer`, `handbrake`, `shiftUp`, `shiftDown`, `clutch`, `cameraNext`, `pause`).
2. **Fixed-Timestep Loop** (`src/core/loop.js`) steps `src/sim/vehicle.js` and `src/sim/traffic.js` at 120 Hz using world height/surface queries from `src/world/road-network.js`.
3. **Chunk Manager** (`src/world/chunk-manager.js`) deterministically generates and evicts chunks around the player's position.
4. **Renderer** (`src/render/renderer.js`) consumes the player state, active chunks, and traffic list to draw via WebGL2 (or Canvas2D fallback) with dynamic lighting, fog, headlights, taillights, and road markings.
5. **Audio** (`src/audio/audio.js`) modulates Web Audio oscillators/filters from RPM, load, tire slip, and speed.
6. **UI / HUD** (`src/ui/hud.js`) displays the selected preset (`Driving`, `Casual`, `Light Racing`, `Competitive Racing`, `Performance Monitoring`, `Debugging`) and manages game states (`boot`, `menu`, `garage`, `driving`, `paused`, `settings`, `benchmark`).

## Key Boundaries

- `src/core/`, `src/sim/`, and `src/world/` have **zero DOM dependencies** so they run identically in Node.js headless tests and the browser.
- No external runtime dependencies, no WASM, no network fetches.
