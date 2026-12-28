# DRIVE AMERICA — QUALITY GATES

A change may not advance a release until its gate passes. Gates are binary
and evidence-based (SPEC §19: functioning behavior + validation, no
placeholder credit).

## G1 — Correctness gate (every increment)
- [ ] `node --check` clean on all modules.
- [ ] L1 logic tests pass (determinism + physics + geometry audit).
- [ ] L2 smoke drive passes (boot → drive → pause → save).
- [ ] No console errors in a real browser (L4) for release candidates.

## G2 — Performance gate (every release)
- [ ] Draw calls ≤ 120/frame (HUD readout).
- [ ] ≥30 fps at Low preset on integrated GPU (L4 measurement).
- [ ] Single-file size ≤ 400 KB (current: 125 KB) — watch asset creep.

## G3 — Honesty gate (every release)
- [ ] Every SPEC bullet is cataloged (REQUIREMENTS.md count = SPEC bullets).
- [ ] Traceability statuses match reality (Implemented ⇒ test evidence;
      Deferred/Rejected carry rationale).
- [ ] No external requests in shipped file (grep for http src/href = 0
      besides license comments); no WASM (grep `\.wasm` = 0 in artifact).
- [ ] Vehicle spec labels truthful (`verified` only with a recorded source).

## G4 — UX gate (every release)
- [ ] Menu → drive → pause → resume → quit-to-menu loop works.
- [ ] Save/Continue round-trips (pose, seed, vehicle, odometer).
- [ ] All documented keys work (help modal list vs input map).
- [ ] Touch controls appear and function on coarse pointers.

## Release rule
Tag `vX.Y.Z`, attach built `index.html` to a GitHub Release with summary,
task IDs, test evidence, and known limitations (MASTER_PROMPT §11).
