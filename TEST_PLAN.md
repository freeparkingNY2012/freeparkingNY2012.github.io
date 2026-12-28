# DRIVE AMERICA — TEST PLAN

**Status:** Active. Per MASTER_PROMPT §18 and SPEC §16.

## 1. Test layers

1. **Static / packaging** (Node, no browser): self-contained HTML, no WASM,
   no external runtime deps, single artifact.
2. **Determinism** (Node): PRNG + world generation byte-identical for a seed.
3. **Physics invariants** (Node): energy, grip limits, stationary stability,
   fixed-timestep convergence.
4. **Integration** (browser/headless via preview): boot → drive → menu flow.
5. **Regression**: baseline FPS capture, re-run on change.
6. **Visual** (where feasible): screenshot diff on key scenes.

## 2. Automated checks (in `tests/`)

| Test | Command | Asserts |
|------|---------|---------|
| Self-contained | `node tests/selfcontained.test.mjs` | No external `src`/`href`/fetch/wasm; single `.html` |
| No WASM | `node tests/nowasm.test.mjs` | No `WebAssembly`/`*.wasm` in shipped code |
| Determinism | `node tests/determinism.test.mjs` | Same seed → identical world JSON |
| Physics | `node tests/physics.test.mjs` | Invariants (see §3) |
| Packaging | `node tests/packaging.test.mjs` | `build.mjs` produces runnable `index.html` |

## 3. Physics invariants (SYS-16.04, PHY-6.15)

- **Stationary stability:** zero input → velocity stays ~0 over N steps.
- **Braking energy:** under braking with no throttle, speed is non-increasing.
- **Grip limit:** lateral acceleration ≤ µ·g at saturated slip (no impossible grip).
- **Fixed-step convergence:** smaller dt → same trajectory within tolerance.
- **No NaN:** all state finite after a stress scenario (max steer + throttle).

## 4. Manual validation (per task acceptance)

Each atomic task lists manual steps (open `index.html`, perform X, observe Y).
Captured in GitHub Issues from `TASKS.md`.

## 5. Release gating

A release requires: all relevant automated tests green, artifact self-contained
verified, and acceptance criteria of shipped tasks met. See `QUALITY_GATES.md`.

## 6. CI note

GitHub Pages has no build CI here; `tests/` are runnable via `node` in any
environment and are executed by the agent before each commit/release.
