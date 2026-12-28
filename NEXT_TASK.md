# Next Task

**ID:** 1.3.1.2
**Title:** Per-chunk seed derivation: map integer chunk coordinates (cx, cy) and a world seed to a deterministic child seed, with tests.
**Requirements:** WRL-3.2-018 (deterministic regeneration), WRL-3.2-001 (deterministic world seeds)
**Type:** implementation
**Objective:** Add `src/core/chunkseed.js` exporting `chunkSeed(worldSeed, cx, cy)` returning a uint32 that depends only on its inputs. Use `Rng.fork` from `src/core/rng.js` or an equivalent integer hash; choose one and record it.
**Scope:** `src/core/chunkseed.js`, `tests/chunkseed.test.js`, `npm run test:chunkseed` wired into `npm test`, mapping entry for WRL-3.2-018.
**Non-goals:** No terrain, no road generation, no chunk storage, no streaming.
**Dependencies:** 1.3.1.1 (done).
**Acceptance:**
1. Same inputs → same output (pinned golden values for 3 sample inputs).
2. Neighbouring chunks (cx±1, cy±1) produce distinct seeds across a 64×64 grid (no collisions).
3. Negative coordinates are valid and distinct from their positive counterparts.
4. Non-integer coordinates or non-finite values throw TypeError.
**Validation:** `npm test`.
**Risk/Rollback:** Isolated new module; revert the commit.
