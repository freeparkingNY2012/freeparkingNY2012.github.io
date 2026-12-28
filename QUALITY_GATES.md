# Quality Gates

A change may be merged only when all of the following hold:

1. `npm test` exits 0 on the branch.
2. `npm run requirements:check` passes; no requirement ID was removed or had its text changed silently.
3. The diff contains no unrelated changes; generated files are regenerated, not hand-edited.
4. Any new requirement status is backed by evidence recorded in `requirements/mapping.json`.
5. Documentation (`CURRENT_STATE.md`, `NEXT_TASK.md`, `TASKS.md`) reflects the change.
6. No WebAssembly, external runtime script/style/font/asset, or network call is added to the shipped artifact.
7. No uncleared third-party asset is committed (see `ASSET_MANIFEST.md`).

A release additionally requires:
- The standalone HTML artifact built and checked by `npm run check:standalone`.
- Release notes listing task IDs, test evidence, and known limitations.
- No known broken or non-runnable state.
