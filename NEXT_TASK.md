# Drive America — Next Task (exact, claimable cold)

## 10.x-remainder — Reconcile duplicate model lines (shipped vs parallel)
- **Requirements:** OPT-007-adjacent integrity · **Phase:** 10 engineering
- **Objective:** The shipped bundle (src/main.js transitive imports) and a
  parallel module line (src/js/*, src/core|render|ui|vehicle|world|input|
  audio/*) coexist; four test files exercise the parallel line while
  tests/core.test.js exercises the shipped line. Make the boundary honest
  and auditable so nobody mistakes parallel-line green tests for shipped
  behaviour (this already bit once: suspension tests initially targeted
  the wrong physics file).
- **Exact scope:**
  1. Inventory: list every module reachable from src/main.js (shipped set)
     vs not shipped, in CURRENT_STATE.md (table with paths).
  2. Header banners on unshipped parallel modules: `UNSHIPPED parallel
     line — not imported by src/main.js bundle; tests only.` (no behaviour
     changes, no deletions in this leaf).
  3. Test-script clarity: confirm core.test.js (shipped) vs *.test.mjs
     parallel suites; add a guard test asserting src/main.js imports
     resolve only within the shipped set (parse its import specifiers,
     assert none points at src/js/ or the parallel dirs).
     tools/verify.mjs must stay green.
  4. Document the decision rule: new shipped features land in the shipped
     line; parallel line is reference only until a future merge leaf.
- **Non-goals:** deleting parallel code, merging the two physics models,
  behaviour changes anywhere.
- **Expected files:** headers in parallel modules, `tests/core.test.js`
  guard test, CURRENT_STATE.md, docs.
- **Acceptance:** guard test passes and FAILS if a parallel import is
  added to main.js (prove by temporary local edit during development);
  `npm test` + build + gate + verify green; bundle size unchanged.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`.
- **Risk & rollback:** headers/docs only; revert restores prior state.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after 10.x-remainder
tunnels: DEFERRED with reason (terrain always conforms to road centreline
height in this world model — nothing to bore through; revisit only if a
ridge-crossing design is specified) · #12 post-processing probe ·
#25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec
validation · per-device input profiles (7.3 backlog half).
