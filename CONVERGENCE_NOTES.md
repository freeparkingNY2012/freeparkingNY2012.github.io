# CONVERGENCE NOTES — third parallel session (`arena/a4747fd5`) reconciled into main v0.1.3

**Date:** 2026-12-28 · **Status:** informational; no game code changes proposed ·
**Precedent:** PR #66 reconciliation of `arena/90e6cb29` (same pattern).

## What happened

Three agent sessions built Drive America concurrently from base `5a19739`:

| Session branch | Line | Outcome |
|---|---|---|
| `arena/0a2723ae` | three.js game, infinite chunk-streamed biomes, benchmark | Merged to `main` via PRs #15/#17/#18 → v0.1.0–v0.1.2 |
| `arena/90e6cb29` | bootstrap docs + pure core + tests + CI, duplicate custom-WebGL shell | Merged via PR #66 → **main v0.1.3** (shell removed, core/tests/docs retained) |
| `arena/a4747fd5` (this branch) | independent zero-dependency custom-WebGL2 game + full governance docs + 62 labeled issues | **This PR**: aligned to main v0.1.3; shell retired (recoverable, see below) |

## Verification performed by this session before aligning

- `origin/main` (`60db74a`, tag `v0.1.3`): **`npm test` = 46/46 pass**
  (re-run locally in a clean worktree, Node 22).
- Shipped `index.html` (821,343 bytes): no external `src=`/`href=` refs —
  truly standalone, three.js inlined, no WASM.

## Comparison (main v0.1.3 vs retired `a4747fd5` shell at `18404b2`)

| Aspect | main v0.1.3 | `a4747fd5` shell (retired) |
|---|---|---|
| Renderer | three.js (inlined), chunk-streamed infinite world | hand-written WebGL2→WebGL1, one 4.2 km road |
| World | biomes: interstate/city/suburbs/desert/forest/mountains | single parametric highway + cross streets |
| Physics | surface-aware, longitudinal load transfer (v0.1.2), manual shift | bicycle model, auto + reverse, load-capped tires |
| Input | keyboard + gamepad + touch | keyboard + touch |
| Features | police, minimap, cinematic, mirror, benchmark, lifetime persistence | police pursuit/pull-over, minimap, 4 cameras, weather grip |
| Artifact | 821 KB, `npm run build` + standalone gate + CI | 125 KB, `node build.js`, no deps |
| Tests | 46 unit tests, CI on push/PR | Node ad-hoc tests + fake-GL smoke (not in CI) |

**Decision:** mainline supersedes. This branch is aligned to `main` so the
repo has one canonical implementation; the alternate shell remains in git
history (`git show 18404b2`, branch history) if ever wanted as a
zero-dependency reference (e.g., its police pull-over dialogue and
zero-dep WebGL core are documented there).

## Items from this session still open (triage requested)

- Issues #152–#155 (browser matrix) — duplicates of mainline #1; closed as such.
- Issue #134 (gamepad) — already shipped on main; closed.
- Issue #92 (manual gearbox) — already shipped on main (E/Q); closed.
- Remaining `a4747fd5` issues (#26–#151 range) stay open as backlog
  candidates; several duplicate mainline backlog items — maintainer triage
  welcome. Potentially valuable ports from the retired shell: wet-grip
  tuning test expectations, pull-over dialogue flow, zero-dep build option.
- My requirement-status mapping (1038 Implemented / 269 Prototyped /
  301 Deferred / 21 platform-limited of 1629, `tools/update-traceability.py`
  at `18404b2`) was offered as enrichment for
  `REQUIREMENT_TRACEABILITY.md`; mainline's 1669-ID inventory remains
  canonical.
