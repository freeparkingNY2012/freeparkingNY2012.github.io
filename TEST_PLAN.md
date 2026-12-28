# Test Plan

| Layer | Tooling | Command | Status |
|---|---|---|---|
| Requirement registry drift | `tools/requirements/extract.js --check` | `npm run requirements:check` | Implemented |
| Standalone checker self-tests | `tools/checks/standalone.test.js` | `npm run test:standalone` | Implemented |
| Standalone artifact check (no WASM, no external refs) | `tools/checks/standalone.js` | `npm run check:standalone` | Implemented |
| Build | `tools/build/build.js` | `npm run build` | Implemented |
| Unit tests (core modules) | Node built-in test runner | — | Planned (task 1.3.1 onward) |
| Procedural determinism (golden hashes) | Node test | — | Planned |
| Road graph connectivity | Node test | — | Planned |
| Physics invariants | Node test | — | Planned |
| Input mapping / calibration | Node test | — | Planned |
| Save/load and migrations | Node test | — | Planned |
| Renderer capability fallback | Browser test (headless) | — | Planned; tool to be selected by a task |
| Performance regression | Browser benchmark harness | — | Planned (phase 9) |
| GitHub Pages deployment | Workflow dry-run | — | Planned |

Aggregate command: `npm test`.
Physics or performance results must never be recorded without a reproducible command that produced them.
