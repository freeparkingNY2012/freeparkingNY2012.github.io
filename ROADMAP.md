# Roadmap

Ordered phases. Each phase depends on the previous phase's exit gate unless noted. No dates, durations, or schedules are recorded (SPEC/MASTER_PROMPT forbid time targets).

| Phase | Name | Exit gate | Status |
|---|---|---|---|
| 0 | Bootstrap: specification, traceability, build, checks | `npm test` passes; registry consistent | In progress (1.1–1.2 done) |
| 1 | Foundations: deterministic core, road graph, technology evaluation | Seeded generation reproducible; road graph connectivity tested; D-003 and D-004 decided with evidence | Not started |
| 2 | Procedural road network generation | Hierarchy generator + connectivity tests + deterministic regeneration | Not started |
| 3 | Terrain, chunks, and streaming | Chunked generation, streaming, consistent collision data | Not started |
| 4 | Rendering prototype and backend | Capability detection, chosen backend, fallback path, benchmark evidence | Not started |
| 5 | Vehicle dynamics core | Fixed-timestep model, invariant tests, telemetry | Not started |
| 6 | Input abstraction and calibration | Keyboard/gamepad/touch mapping; calibration tests | Not started |
| 7 | Game-flow UI and persistence | Boot, menu, garage, HUD presets, versioned save data | Not started |
| 8 | Traffic and police | Lane following, intersections, spawning/despawning | Not started |
| 9 | Performance configuration | Benchmark harness and quality selection on measured data | Not started |
| 10 | Audio, weather, and environmental detail | Per the SPEC §12 and §5 inventories | Not started |
| 11 | Full catalog triage | Every SPEC technique marked Implemented/Validated/Deferred/Platform-limited/Rejected | Not started |

The full inventory (1,678 requirements in `requirements/registry.json`) is traced in `REQUIREMENT_TRACEABILITY.md`. Phases do not remove requirements; deferred items remain listed.
