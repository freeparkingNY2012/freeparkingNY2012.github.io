# TASK TEMPLATE — every atomic leaf task must carry these fields

Copy this block per task (in `TASKS.md` detail sections and in the GitHub Issue body).
IDs: stable numeric hierarchy, at least four levels (e.g. `4.12.3.16`, deeper when needed).
No time estimates, durations, deadlines, schedules, or sprints (MASTER §6).

---
**ID:** `<phase>.<workstream>.<task>.<leaf>[.<sub-leaf>...]`
**Title:** —
**Requirement IDs:** — (from REQUIREMENT_TRACEABILITY.md, e.g. PHY-0042)
**Status:** ready | claimed | blocked | review | done
**Issue:** #<n> · **Branch:** `task/<id>-<slug>` · **PR:** #<n> · **Owner/agent:** —
**Dependencies:** — (task IDs that must be done first; "none" if first)

**Objective:** one sentence — the single behavior this task delivers.

**Scope (exact):**
- …

**Non-goals (explicit):**
- …

**Expected files/modules:** —

**Acceptance criteria:**
- [ ] …
- [ ] …

**Validation:** exact command (e.g. `npm test`) and/or precise manual procedure + expected result.

**Risk & rollback:** what could break; how to revert (normally: revert the single task commit/PR;
never force-push or rewrite shared history).

**Handoff notes:** files changed, tests run + exact results, known defects, decisions,
next action (filled in as work proceeds — see AGENT_PROTOCOL §7).
---

## Rules of thumb (from MASTER §6)
- One behavior / one small component / one cohesive change per leaf task.
- Bad: "Build the vehicle physics engine." Good: "Implement static axle-load split + test
  `tests/physics.test.mjs` case `staticAxleLoads`."
- If acceptance needs two independent changes to verify, split the task.
- A task is done only when acceptance + validation pass, docs/traceability updated,
  Issue/PR accurate, work committed and pushed.
