# Architecture

Status: bootstrap. Module boundaries below are the target; only `src/` boot shell and build tooling exist today.

## Repository layout

| Path | Purpose |
|---|---|
| `SPEC.md` | Authoritative requirements (user-supplied). Do not renumber or delete. |
| `MASTER_PROMPT.md`, `AGENT_PROTOCOL.md` | Operating instructions (user-supplied). |
| `requirements/registry.json` | Generated list of all SPEC requirement IDs. |
| `requirements/mapping.json` | Hand-maintained requirement → task/status/evidence map. |
| `REQUIREMENT_TRACEABILITY.md` | Generated from registry + mapping. |
| `tools/requirements/` | Requirement extractor and drift check. |
| `tools/build/` | Zero-dependency bundler: `src/` → `dist/drive-america.html`. |
| `tools/checks/` | Standalone-artifact checker and its self-tests. |
| `src/` | Game source (boot shell, styles, entry point). |
| `dist/` | Build output. Git-ignored; release artifacts are attached to GitHub Releases. |

## Target runtime modules (planned, not yet implemented)

Each module must have explicit inputs/outputs and unit tests. Modules communicate through plain data objects; no module reaches into another's internals.

1. **core/rng** — seeded deterministic PRNG and hashing (task 1.3.1).
2. **core/time** — fixed-timestep simulation clock decoupled from rendering (planned).
3. **world/roadgraph** — road network data: nodes, edges, lanes, hierarchy class (planned).
4. **world/generate** — deterministic seed → road graph → terrain → chunks (planned).
5. **world/chunks** — chunk streaming and predictive loading (planned).
6. **physics/vehicle** — vehicle state and dynamics stepping (planned).
7. **physics/collision** — road collision data derived from the same geometry as rendering (planned).
8. **render/** — renderer abstraction with capability detection; backend chosen by DECISIONS.md D-004 (planned).
9. **input/** — device abstraction, calibration, remapping, dead zones (planned).
10. **ui/** — game-style UI: menus, garage, HUD presets (planned).
11. **persist/** — versioned save data in browser storage with migrations (planned).
12. **bench/** — benchmark harness and performance configuration (planned).
13. **audio/** — audio system (planned).

## Consistency rules

- Road rendering, road collision, surface data, navigation, and traffic topology must all be derived from one road-graph representation.
- Generation is a pure function of (seed, configuration, chunk coordinates).
- Simulation runs at a fixed timestep; rendering interpolates.
