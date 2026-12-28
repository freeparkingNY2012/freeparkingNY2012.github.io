# DRIVE AMERICA — RELEASE NOTES

## v0.1.0 — First Playable Standalone Vertical Slice
- **Deliverable:** `dist/drive-america.html` (also published at root `index.html`).
- **Constraints Verified:** Single self-contained HTML file, zero WASM, zero external runtime dependencies, zero network fetches.
- **Included Systems:**
  - Deterministic Mulberry32 PRNG, math helpers, 120 Hz fixed-timestep loop, versioned `localStorage` persistence.
  - Seeded procedural American road network (Interstate/Arterial/Collector/Local) with elevation, surface friction, chunk streaming, buildings, trees, streetlights, and road markings.
  - Unified vehicle dynamics solver with 5 recognizable vehicle archetypes (American muscle, supercar, daily driver, German performance, Japanese sports car), load transfer, suspension, Ackermann steering, tire combined-slip/temp/wear, engine torque curve, transmission/drivetrain, braking/ABS, and aerodynamics.
  - Civilian traffic & police patrol AI.
  - WebGL2 3D forward renderer with dynamic lighting, fog, headlights, taillights, and Canvas2D fallback.
  - Procedural Web Audio API sound synthesizer.
  - Keyboard, Gamepad, and Touch controls.
  - Game-first UX with Boot, Main Menu, Garage, Driving HUD, Pause, Settings, Benchmark, 6 HUD presets, and 4 simulation depth profiles.
- **Known Limitations:**
  - True steering-wheel torque force feedback is not available via the standard Gamepad API (WebHID adapter queued in `7.2.2.1`).
  - Dynamic weather/rain/wetness visuals queued in `7.2.1.1`.
  - Geometry uses procedural primitives pending richer vehicle/environment meshes.
