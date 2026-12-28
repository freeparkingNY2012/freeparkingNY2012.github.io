# DRIVE AMERICA — QUALITY GATES

Every increment merged or released must pass all gates:

1. **No WASM Gate:** Zero WebAssembly references or binaries in the shipped artifact.
2. **Standalone HTML Gate:** `scripts/verify-standalone.mjs` exits with code 0.
3. **Unit Test Gate:** `tests/run-tests.mjs` passes 100% of test cases.
4. **Determinism Gate:** Same world seed produces identical chunk road/terrain output across runs.
5. **Coherent Physics Gate:** Vehicle mass, load transfer, tire grip, drivetrain, and braking interact within a single unified solver.
6. **Documentation & Traceability Gate:** `REQUIREMENT_TRACEABILITY.md`, `CURRENT_STATE.md`, `NEXT_TASK.md`, and `DECISIONS.md` reflect actual verified state.
7. **Git Hygiene Gate:** Only relevant, clean changes committed to the active working branch.
