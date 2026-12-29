# DRIVE AMERICA — Quality Gates

The release gate is **one command** that runs the full regression suite and the
artifact checks. A failure at any stage fails the gate and blocks the release.

## The gate

```
npm run gate
```

Equivalent to:

```
npm test && npm run build && npm run validate
```

| Stage | Command | What it runs | Fails the gate if |
|---|---|---|---|
| 1. Unit + integration tests | `npm test` | `node --test` over `tests/unit/**` and `tests/integration/**` | any test fails (expected: **795/795 passing**) |
| 2. Build | `npm run build` | `node tools/build.js` — bundles the 76 `MODULE_ORDER` modules, inlines CSS, writes `dist/drive-america.html` | any `src/` module unlisted/duplicated in `MODULE_ORDER`, or a build error |
| 3. Artifact validation | `npm run validate` | `node tools/validate_artifact.js` — self-contained check | WASM references, remote dependencies, or missing expected markup |

`&&` chaining means the gate stops at the first failing stage and exits
non-zero, so a broken build or failing test can never reach deployment.

## Expected results (as of Phase 7 completion)

- `npm test` → `# tests 795`, `# pass 795`, `# fail 0`
- `npm run build` → `Build OK: dist/drive-america.html` (~388 KB), `Modules bundled: 76`
- `npm run validate` → `Artifact OK` — self-contained, no WASM, no remote dependencies

## Per-release recording

Run the gate before every release and record the results in
`RELEASE_NOTES.md` for the corresponding release: date, gate command output
summary (test count, artifact size, validator result), the deployed commit,
and the served artifact blob SHA. A release is not cut unless the gate passes
and the results are recorded.

## Pre-deploy checklist

1. `npm run gate` — all three stages green.
2. `cp dist/drive-america.html index.html` and deploy (see `DEPLOYMENT.md`).
3. Confirm GitHub Pages reports `built` and the served `index.html` blob SHA
   matches `git hash-object dist/drive-america.html`.
