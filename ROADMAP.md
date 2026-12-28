# DRIVE AMERICA — Roadmap

**Status:** Living roadmap
**Authority:** MASTER_PROMPT.md §20, SPEC.md

---

## Milestones

| Milestone | Scope | Exit criteria |
|---|---|---|
| **M0: Bootstrap & Evaluation** | Repo docs, ADR-001 (Godot disqualified: WASM), ADR-002 (WebGL2/Three.js), build pipeline, standalone check, CI-style scripts | Docs complete, `npm run build` produces single HTML, `npm run check:standalone` passes, `npm test` passes |
| **M1: Vertical Slice (Playable World)** | Deterministic seeded RNG, road-graph single source of truth, chunk-streamed highway + terrain, Three.js WebGL2 renderer, bicycle-model vehicle, keyboard/gamepad/touch input, game-first UI + HUD presets, fixed-step loop, localStorage save/load | Player can boot → menu → enter procedural highway → drive with responsive physics, switch HUD presets, save/reload settings |
| **M2: Realistic Vehicle & World Systems** | Suspension/damper model, Pacejka-style tire model, powertrain/gearbox, aero, weather/time-of-day, roadside props/vegetation instancing, procedural WebAudio engine/tire/wind | Unit-tested physics invariants, measurable frame-time stability, audio responds to RPM/slip/speed |
| **M3: Traffic, Navigation & Depth** | AI traffic on road graph, intersections/ramps, minimap/GPS navigation from road graph, damage/wear model, additional American vehicle classes | Traffic respects lanes/ramps, navigation matches rendered roads, vehicle classes tagged verified/estimated/procedural |
| **M4: Optimization & Release Hardening** | Benchmark scene runner, quality-tier auto-recommendation, measured optimizations (ADR-008), compatibility verification, GitHub Pages `index.html` release | Clean standalone check, benchmark output recorded, PR to `main` ready for release |
