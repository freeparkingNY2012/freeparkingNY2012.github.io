# Architecture Decision Records

## D-001 — Standalone HTML build with zero build-time dependencies
- Status: Accepted (2026-12-28).
- Context: SPEC §2 and MASTER_PROMPT §3.1 require one self-contained HTML file with no external runtime resources.
- Decision: `tools/build/build.js` inlines `src/style.css` and `src/main.js` into `src/shell.html`. Node.js built-ins only. No npm runtime or dev dependencies yet.
- Consequences: Simple, reproducible, auditable. Larger bundles will need a real bundler later; that would be a new decision.
- Evidence: `npm test` passes; `tools/checks/standalone.test.js` verifies the checker rejects bad fixtures.

## D-002 — Requirement IDs generated from SPEC.md, frozen by registry
- Status: Accepted.
- Context: SPEC §17 requires stable, non-reused IDs for every individual requirement.
- Decision: `tools/requirements/extract.js` assigns `PREFIX-<section>-<NNN>` by document order. `requirements/registry.json` freezes IDs and text. `--check` fails on removed or changed entries.
- Consequences: Appending SPEC bullets is safe. Editing existing bullet text is flagged for review; the registry must then be regenerated deliberately, and the change recorded here.
- Known limitation: SPEC §19 status-vocabulary bullets are extracted as `SYS-19-*` requirements. They are kept (not deleted) and mapped as meta-entries.

## D-003 — Godot evaluation: not yet performed; provisional position
- Status: Open. Research task 1.4.1 pending.
- Context: SPEC §3.3 and MASTER_PROMPT §3.3 require Godot to be evaluated first. Its standard browser export is documented to rely on WebAssembly, which the shipped game must not use.
- Provisional position: Godot's standard HTML5 export is expected to be disqualified for the shipped game. This is NOT verified. Task 1.4.1 must export a real test project and inspect the artifact before any conclusion is recorded.
- Note: Godot may still be used for offline authoring only if it introduces no runtime dependency.

## D-004 — Rendering technology: undecided
- Status: Open. Requires prototypes (tasks 1.4.2 and following).
- Candidates to prototype without WASM: WebGL2 (custom renderer), WebGPU (where available), Three.js (must be inlined; license must be checked and recorded in ASSET_MANIFEST.md if vendored).
- Decision will be made from measured prototype evidence only.

## D-005 — Work flow: one atomic task per branch and PR
- Status: Accepted.
- Decision: Branch names follow the protocol `task/<id>-<slug>`. The session branch is currently `arena/848a7cf2-freeparkingny2012-github-io`, which is the only branch this session may push to. Tasks are committed to it as focused commits referencing the task ID. No force-pushes.
