# Drive America — Quality Gates

A change may merge/release only if every applicable gate passes; results are
recorded, never invented (MASTER_PROMPT §§7,18–19).

## Build & packaging gates
- [x] `npm run build` succeeds (esbuild bundle → single HTML, placeholder guard).
- [x] `npm run check` standalone: no WASM, no external runtime refs, sane size.
- [x] Shipped `index.html` == `dist/drive-america.html` content (same build step).

## Behaviour gates
- [x] `npm test` green (pure core: determinism, physics, saves, catalogue).
- [ ] Full manual/hardware browser pass (TEST_PLAN.md) — automated Chromium smoke passed in v0.1.23, but natural driving and physical devices remain owed before claiming full Validated status.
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
- [ ] Full browser manual pass recorded in the release issue before "Validated" tag; automated report is in `docs/validation/browser.json`.
