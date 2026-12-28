# DRIVE AMERICA — RELEASE NOTES

## v0.1.0-alpha — Initial Standalone Vertical Slice

- First self-contained, zero-WASM, zero-external-dependency HTML build (`dist/drive-america.html` and `index.html`).
- Pure WebGL2 3D renderer with procedural asphalt/terrain/marking textures, sky dome, distance fog, dynamic directional lighting, player vehicle, traffic vehicles, and roadside scenery.
- Deterministic seeded procedural American highway & rural road world with chunk streaming and single-source-of-truth elevation/collision queries.
- Fixed-timestep (`120 Hz`) vehicle dynamics engine with weight transfer, slip-angle tire grip, engine torque curve, automatic/manual transmission, brakes, ABS/TC/ESC assists, and aerodynamic drag/downforce.
- 5 recognizable vehicle categories (American Muscle, Supercar, Daily Driver, German Performance, Japanese Sports) with provenance metadata.
- Game-first UI with Main Menu, Garage, Pause, Settings, 6 configurable HUD presets, weather/time-of-day selector, input configuration, and procedural Web Audio sound synthesis.
