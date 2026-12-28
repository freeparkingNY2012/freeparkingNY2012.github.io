# DRIVE AMERICA — TASK_TEMPLATE.md

Required fields for every atomic task (Master Prompt §6; AGENT_PROTOCOL §4). Copy this
template for each leaf task. Numeric ID must have ≥4 levels (e.g. `1.3.2.1`), deeper
where a task still contains multiple independent changes.

```
ID:                 <dotted numeric, >=4 levels>
Title:              <imperative, specific>
Requirement IDs:    <one or more IDs from REQUIREMENT_TRACEABILITY.md, e.g. WRL-001, PHY-012>
Objective:          <what this task accomplishes>
Exact scope:        <bounded list of changes>
Non-goals:          <explicitly out of scope>
Dependencies:       <task IDs / issues that must be done first; "none" if none>
Expected files:     <modules/files touched>
Acceptance criteria: <measurable conditions that prove behavior exists>
Validation:         <command or precise manual procedure>
Risk:               <what could break>
Rollback:           <how to revert safely>
Status:             <Proposed|Researched|Prototyped|Implemented|Validated|Deferred|Platform-limited|Rejected>
Issue:              <GitHub Issue number or "—">
Branch:             <task/<id>-slug or "—">
PR:                 <PR number or "—">
Owner:              <agent/identity or "unclaimed">
```

Rules:
- No time estimates, durations, deadlines, or schedules anywhere in tasks/docs/releases.
- Status labels must be honest (SPEC §19): a placeholder toggle is not "Implemented".
- Each leaf task is independently claimable, testable, and resumable by a fresh agent.
- Split any task containing multiple independent changes into further leaves.
