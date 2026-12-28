# DRIVE AMERICA — QUALITY GATES

**Status:** Active. Per MASTER_PROMPT §18 and SPEC §19.

## Merge gate (per task / PR)
- [ ] Acceptance criteria from the task template satisfied.
- [ ] Relevant automated tests pass (`tests/*.test.mjs`).
- [ ] Diff reviewed; no unrelated changes.
- [ ] Documentation + traceability updated for shipped requirements.
- [ ] No external runtime dependency or WASM introduced (gate test fails otherwise).

## Release gate
- [ ] `node tests/selfcontained.test.mjs` ✅
- [ ] `node tests/nowasm.test.mjs` ✅
- [ ] `node tests/determinism.test.mjs` ✅
- [ ] `node tests/physics.test.mjs` ✅
- [ ] `node tests/packaging.test.mjs` ✅ (artifact builds)
- [ ] Manually loadable in a browser (boot → drive) on at least one evergreen browser.
- [ ] RELEASE_NOTES updated; standalone HTML attached when buildable.
- [ ] No feature marked Implemented without validated behavior (SPEC §19).

## Honesty rules (enforced by review)
A task is **not** complete if:
- A UI toggle exists without functioning behavior.
- A placeholder is displayed instead of behavior.
- A shader name exists but the technique is absent.
- A physics variable exists but does not influence simulation.
- A benchmark label exists without real measurements.
- A device is detected but cannot be used.
- A road mesh lacks consistent collision/navigation.

## Status labels (per SPEC §19)
Proposed · Researched · Prototyped · Implemented · Validated · Deferred ·
Platform-limited · Rejected. Updates recorded in `REQUIREMENT_TRACEABILITY.md`.
