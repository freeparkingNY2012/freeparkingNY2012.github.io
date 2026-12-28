# Task Template

Every executable task (leaf) must record all fields below, in its GitHub Issue body and in `TASKS.md`.

```
ID:              N.N.N[.N...]            (stable, never reused)
Title:           <short imperative title>
Requirements:    <requirement IDs from requirements/registry.json>
Type:            research | implementation | test | documentation
Objective:       <one behavior or one cohesive change>
Scope:           <exact files/behaviors included>
Non-goals:       <explicitly excluded>
Dependencies:    <task IDs>
Expected files:  <paths>
Acceptance:      <checkable criteria>
Validation:      <exact command(s) or manual procedure>
Risk/Rollback:   <how to revert safely>
Status:          ready | claimed | blocked | review | done
Issue:           #<number>
Branch/PR:       <branch> / #<number>
Owner:           <agent or contributor, advisory>
```

No time estimates, durations, deadlines, or schedules.
