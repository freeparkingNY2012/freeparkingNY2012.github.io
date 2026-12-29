# QUALITY_GATES.md — release gate

Task 8.2.1.1 · Requirements TST-0001, SYS-0001, SYS-0002, SYS-0003 ·
established 2026-12-28.

## The one command

    npm run verify

Runs, in order (any non-zero exit aborts the gate):

1. **Unit tests** — `npm test` (node:test over `tests/*.test.js`,
   `tests/*.mjs`, `tests/unit/traffic/*.test.js`; currently 145 tests).
2. **Build** — `npm run build` (esbuild → `dist/drive-america.html` +
   root `index.html`; one self-contained, non-WASM file).
3. **Standalone gate** — `npm run check` (`tools/check-standalone.mjs`):
   fails on any WebAssembly, any external runtime reference
   (scripts/styles/images/fonts/fetch/XHR/WebSocket/import()), and on a
   missing artifact. SYS-0002/0003.
4. **Artifact match** — committed `index.html` / `dist/drive-america.html`
   must equal the fresh build byte-for-byte. A stale artifact is a
   failure, not a silent rewrite (the build may refresh artifacts, but
   verify then fails so the human reviews and commits).

CI mirrors the same four steps on every push and pull request
(`.github/workflows/ci.yml`, job `verify`); PRs are merged only with the
check green. npm install happens at build time only; nothing from
`node_modules` ships in the artifact.

## Failure semantics (verified 2026-12-28)

| Check                                   | Observed exit |
|-----------------------------------------|---------------|
| `npm test` with an intentionally failing test present | 1 (CI red)   |
| `tools/check-standalone.mjs` on missing artifact     | 1             |
| `npm run verify` on a clean tree                      | 0 (PASS print)|

Any failure ⇒ gate red ⇒ no release notes, no merge, no Pages claim.

## Per-release recording convention

Every release/pre-release entry in RELEASE_NOTES.md carries a one-line
evidence block of the form:

    npm test — <n>/<n> · npm run build — OK (~<size>) ·
    npm run check — standalone gate OK · npm run verify — PASSED · CI green

…plus the honest owed-verification line (browser/device pass still owed
under #1 unless it was actually performed). v0.2.11-rc.1 and all
post-rc.1 Unreleased entries follow this convention.

## Owed verification

A green gate proves: tests pass deterministically in Node, the artifact
builds, the artifact is self-contained, and source ↔ artifact match. It
proves **nothing** about rendering, input feel, audio, or performance in
a real browser — those passes remain owed under #1/#4/#8/#14 and are
never claimed by this document.
