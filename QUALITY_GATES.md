# Drive America — Quality Gates

A change may merge/release only if every applicable gate passes; results are
recorded, never invented (MASTER_PROMPT §§7,18–19).

## Build & packaging gates
- [x] `npm run build` succeeds (esbuild bundle → single HTML, placeholder guard).
- [x] `npm run check` standalone: no WASM, no external runtime refs, sane size.
- [x] Shipped `index.html` == `dist/drive-america.html` content (same build step).

## Behaviour gates
- [x] `npm test` green (pure core: determinism, physics, saves, catalogue).
- [ ] Manual browser pass (TEST_PLAN.md) — **owed for v0.1.0**; must run in a
  real browser before claiming "Validated" beyond Prototyped/Implemented-core.
- [x] No fabricated claims: benchmark/FPS measured; vehicle data labelled; FFB
  described as rumble-only; limitations listed in CURRENT_STATE.md.

## Spec-integrity gates
- [x] SPEC.md preserved untouched (requirements catalogued, not deleted).
- [x] Every implemented feature traces ID → task → file → test/limitation
  (REQUIREMENT_TRACEABILITY.md). Acceptance standard: no toggle-without-behaviour.
- [x] Docs updated in same change: TASKS/CURRENT_STATE/NEXT_TASK/traceability.

## Release gate
- [x] RELEASE_NOTES entry + version bump consistent (`package.json`, BUILD const).
- [x] GitHub Pages path: root `index.html` is the deliverable.
- [ ] Browser manual pass recorded in the release issue before "Validated" tag.
