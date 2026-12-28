# DRIVE AMERICA — QUALITY GATES

Conditions that must hold before a task is marked done, a PR is merged, or a
release is created.

## 1. Task completion gate

A task is complete only when **all** of the following hold:

1. Acceptance criteria defined in the task are demonstrably satisfied.
2. The task's validation command / manual procedure passes; exact results are
   recorded in the task Issue.
3. The diff contains only the task's defined scope (no unrelated changes).
4. Relevant documentation and `REQUIREMENT_TRACEABILITY.md` are updated for
   every requirement the task covers.
5. The GitHub Issue status is accurate (`status:done`), and work is committed
   with the task ID in the commit message.

## 2. Merge gate

1. Task completion gate passed.
2. No regressions in the affected test layers (unit/integration/artifact).
3. No prohibited runtime dependencies introduced (no WASM, no remote
   scripts/styles/assets) — verified by `tools/validate_artifact.js` for any
   change touching the build.
4. Documentation updated where behavior changed.

## 3. Release gate

A GitHub Release is created only for a **meaningful, verified, runnable**
increment:

1. Full test suite passes; evidence recorded in release notes.
2. The standalone artifact builds cleanly and passes the artifact validator.
3. Smoke check: the artifact loads and reaches a functional state (menu /
   driving), performed manually and noted in release notes.
4. Release notes contain: version/tag, summary, task IDs and linked
   Issues/PRs, test evidence, known limitations, and the artifact.
5. No broken, unverified, or non-runnable state is ever released.

## 4. Honesty gates

- Capability claims must match runtime detection; fallbacks must exist and
  be tested.
- Benchmark claims must be measured, not invented; impossible targets are
  never promised.
- Physics claims must match the implemented model and its validation level;
  estimated values are labeled as estimated.
- Placeholders are tracked as placeholders and are never described as
  final visual targets.
