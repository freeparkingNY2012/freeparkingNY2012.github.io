# DRIVE AMERICA — QUALITY GATES

A task/PR/release may not pass a gate by assertion — evidence or it didn't happen.

## Task-complete gate (all required)
- [ ] Acceptance criteria verified by the task's stated validation (command output recorded).
- [ ] Relevant test suite green (`npm test`); new behavior has new/updated tests where unit-testable.
- [ ] Diff inspected: no unrelated changes, no debug leftovers, no fabricated claims in comments/UI.
- [ ] `REQUIREMENT_TRACEABILITY.md` statuses updated honestly (Implemented ≠ toggle exists).
- [ ] `CURRENT_STATE.md` / `NEXT_TASK.md` updated if state changed; Issue/PR accurate.
- [ ] Committed + pushed on the task branch; history not rewritten.

## PR merge gate
- [ ] CI green on the PR (tests + build + standalone check).
- [ ] Built `index.html` in the diff matches `npm run build` output (no hand-edited artifact).
- [ ] No external runtime references, no WASM, no uncleared assets (ASSET_MANIFEST reviewed).
- [ ] Docs touched by the change are updated in the same PR.
- [ ] Rollback is a plain revert of the merge/squash commit (no force-push, no history rewrite).

## Release gate
- [ ] `npm test` green on the exact release commit.
- [ ] `node tools/check-standalone.mjs dist/drive-america.html` passes.
- [ ] Artifact smoke-tested in a browser (boot→drive) or explicitly recorded as not-yet-tested
      with the gap stated in RELEASE_NOTES — never implied.
- [ ] RELEASE_NOTES entry: version/tag, task IDs, test evidence, known limitations.
- [ ] GitHub Release published with `dist/drive-america.html` attached.
- [ ] After release: immediately continue with the next ready task (MASTER §19).

## Claims hygiene (applies everywhere)
- No fabricated benchmarks, compatibility, physics accuracy, or feature completeness.
- Estimated vehicle specs stay labeled `estimated` until a cited source raises confidence.
- "Supported" in COMPATIBILITY_MATRIX.md requires a recorded real run.
