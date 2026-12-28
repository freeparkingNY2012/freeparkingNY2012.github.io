# DRIVE AMERICA — TASK TEMPLATE

Every executable leaf task must follow this template. Tasks are recorded in
`TASKS.md` and mirrored as GitHub Issues (the Issue is the live claim record).
Tasks must not contain time estimates, durations, deadlines, schedules, or
time-based targets (MASTER_PROMPT §4, §6).

---

## Required fields

- **Task ID:** Stable hierarchical numeric ID with at least four levels,
  e.g. `4.12.3.16`. Go deeper (`4.12.3.16.2`) whenever a task still contains
  multiple independent changes.
- **Title:** Short, descriptive.
- **Requirement IDs:** Every SPEC requirement covered (e.g. `WRL-0007`).
- **Objective:** One sentence stating what the task produces.
- **Exact scope:** The specific behaviors, files, and modules included.
- **Explicit non-goals:** What this task explicitly does not do.
- **Dependencies:** Task IDs that must complete first.
- **Expected files or modules:** Paths created or modified.
- **Acceptance criteria:** Observable conditions that prove completion.
- **Validation:** Exact command or precise manual procedure with expected
  results.
- **Risk and rollback:** Failure modes and how to revert safely.
- **Status:** ready / claimed / blocked / review / done.
- **GitHub Issue:** Issue number and URL.
- **Branch and PR:** Branch name and PR reference.
- **Claim/ownership:** Claiming agent/contributor and claim date.

## Example

```markdown
### Task 1.2.1.1 — Deterministic seeded PRNG

- **Task ID:** 1.2.1.1
- **Title:** Deterministic seeded PRNG
- **Requirement IDs:** SYS-0005, WRL-0007
- **Objective:** Provide a seedable, deterministic pseudo-random number
  generator that all world generation builds on.
- **Exact scope:** `src/core/rng.js` implementing a 64-bit PRNG with seed,
  stream helpers, and range utilities. No world code yet.
- **Explicit non-goals:** No terrain, road, or placement generation in this
  task; no cryptographic strength required.
- **Dependencies:** None.
- **Expected files:** `src/core/rng.js`, `tests/unit/core/rng.test.js`.
- **Acceptance criteria:**
  1. Same seed produces an identical output sequence across runs.
  2. Range helpers return values within bounds and are uniform.
  3. Streams derived from one seed do not repeat parent streams.
- **Validation:** `node --test tests/unit/core/rng.test.js` passes.
- **Risk and rollback:** PRNG quality issues; rollback by reverting the
  commit. New API only; no existing callers.
- **Status:** ready
- **GitHub Issue:** (issue number)
- **Branch and PR:** session branch; PR reference
- **Claim/ownership:** claimed by Drive America agent, 2026-12-28
```
