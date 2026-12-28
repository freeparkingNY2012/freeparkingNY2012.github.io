# Task Template — GitHub-ready atomic task

Copy into a new GitHub Issue. One issue = one claimable unit of work
(AGENT_PROTOCOL). Keep IDs stable forever; never reuse a retired ID.

---

**ID:** `<epic>.<sub>.<task>.<leaf>`
**Title:** `[<ID>] <imperative one-liner>`
**Labels:** `status:ready` · `type:implementation|research|test|documentation` · `priority:critical|high|normal`
**Branch:** `task/<ID>-<slug>`

## Requirement IDs (from REQUIREMENTS.md)
- e.g. VIS-SKY-00x, PHY-TIR-00x … (list every ID this task will satisfy)

## Context
Why this exists; link SPEC/MASTER_PROMPT section. What is true today.

## Scope
Concrete deliverables. Bulleted, checkable.

## Out of scope
Explicit non-goals (prevents scope creep and fake completion).

## Implementation plan
Files to touch, approach, fallbacks, performance notes.

## Acceptance criteria
- [ ] Behavior demonstrable (not a toggle/placeholder)
- [ ] Test added/run: L1 Node / L2 smoke / L4 browser (name it)
- [ ] Perf impact measured or argued ≤ budget
- [ ] Docs updated: REQUIREMENT_TRACEABILITY status/evidence for each ID

## Risks / alternatives
## Handoff notes (filled on completion)
- Commit/PR links · test evidence · limitations discovered · next task
