# DRIVE AMERICA — QUALITY_GATES.md

Conditions for merging and releasing (Master Prompt §18; AGENT_PROTOCOL §9, §10).
A task/PR/release does not pass a gate merely because code exists.

## Per-task gate (merge to branch)

- [ ] Acceptance criteria in the task template are satisfied.
- [ ] Relevant Node tests pass (`node tests/run.mjs`) and regression unaffected.
- [ ] Diff reviewed for unrelated changes; only the task's scope is present.
- [ ] Documentation updated (ARCHITECTURE/DECISIONS as needed).
- [ ] REQUIREMENT_TRACEABILITY.md updated for covered requirements.
- [ ] GitHub Issue + PR state accurate; status label correct.
- [ ] Committed and pushed; no force-push / shared-history rewrite.

## Per-release gate (GitHub Release)

- [ ] Build succeeds; `dist/index.html` produced.
- [ ] `tools/verify-standalone.mjs` passes (no remote runtime deps, no WASM, single file).
- [ ] All Node tests pass.
- [ ] The artifact is actually runnable (boots, reaches a drivable state for game increments).
- [ ] Release notes list version/tag, task IDs, Issues/PRs, test evidence, known limits.
- [ ] Not broken, not unverified, not non-runnable (AGENT_PROTOCOL §10).

## Honesty rules (SPEC §19)

- A UI toggle without backing behavior is **not** Implemented.
- A shader name without the technique is **not** Implemented.
- A physics variable that does not influence simulation is **not** Implemented.
- A benchmark label without real measurements is **not** Implemented.
- A detected device that cannot be used is **not** Implemented.

## Review policy

- Small focused PRs; integrate frequently.
- Protected branch rules of the repository are respected; do not push directly to
  protected branches when PRs are required.
- Rollback guidance from the task template is followed on failure.
