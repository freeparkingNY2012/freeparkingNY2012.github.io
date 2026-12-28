# DRIVE AMERICA — QUALITY GATES

Every increment and release must pass all applicable gates:

1. **Build Integrity:** `npm run build` succeeds and emits `dist/drive-america.html` and `index.html`.
2. **Standalone HTML Compliance:** Output contains zero external `<script src>`, `<link href>`, remote `http://`/`https://` runtime fetches, and zero `.wasm` / `WebAssembly` usage.
3. **Unit & Physics Tests:** `npm test` passes 100% (determinism, weight distribution, load transfer, tire grip, drivetrain, road/terrain consistency, vehicle catalog validation).
4. **No Unrelated Changes:** `git diff` reviewed and scoped strictly to the task.
5. **Documentation & Traceability:** `CURRENT_STATE.md`, `NEXT_TASK.md`, `REQUIREMENT_TRACEABILITY.md`, and `DECISIONS.md` reflect actual verified state.
