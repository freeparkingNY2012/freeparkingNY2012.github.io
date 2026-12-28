# DRIVE AMERICA — AGENT PROTOCOL

This document defines how all human and AI contributors coordinate through GitHub. It is designed for agents that may appear, disappear, disconnect, or be replaced without warning.

## 1. Durable source of truth

GitHub is the shared project memory.

Use:
- GitHub Issues for atomic tasks and blockers.
- Labels for task state and category.
- Branches for isolated work.
- Commits for durable progress.
- Pull Requests for review and integration.
- Releases for verified runnable increments.
- Repository documentation for architecture, specification, decisions, and handoffs.

Never rely on private agent memory or undocumented chat history.

## 2. Startup procedure

Before doing work:

1. Inspect `git status`, current branch, recent commits, and remotes.
2. Read `MASTER_PROMPT.md`.
3. Read the relevant parts of `SPEC.md`.
4. Read `AGENT_PROTOCOL.md`.
5. Read `CURRENT_STATE.md` and `NEXT_TASK.md`, if present.
6. Read `ARCHITECTURE.md` and relevant entries in `DECISIONS.md`.
7. Inspect the relevant GitHub Issue, labels, branches, PRs, and commits.
8. Reconcile documentation with actual repository state.
9. Identify one unblocked atomic task.

Do not assume that a status document is current until verified against GitHub and Git.

## 3. Task claims

Use GitHub Issues as the task claim record.

Recommended labels:

- `status:ready`
- `status:claimed`
- `status:blocked`
- `status:review`
- `status:done`
- `type:research`
- `type:implementation`
- `type:test`
- `type:documentation`
- `priority:critical`
- `priority:high`
- `priority:normal`

A claim should record:
- Task ID.
- Agent or contributor identity, if available.
- Branch.
- Issue.
- Related PR, if created.
- Current state.

Claims are advisory, not permanent locks. Reassign work based on observable repository state. Do not use elapsed-time expiration or create a lock that can strand work when an agent disappears.

Before claiming, inspect whether another contributor has already started the task.

## 4. Atomic task requirements

Every executable task must have:
- Stable hierarchical numeric ID, with at least four levels.
- Requirement IDs.
- Objective.
- Exact scope.
- Explicit non-goals.
- Dependencies.
- Expected files or modules.
- Acceptance criteria.
- Validation instructions.
- Risk and rollback guidance.
- Status.
- Issue, branch, PR, and ownership references.

If a task contains multiple independent changes, split it further.

Do not include time estimates, durations, deadlines, schedules, or time-based targets.

## 5. Branch and commit rules

Use branches such as:

`task/4.12.3.16-short-description`

Use small, focused commits. Include the task ID in commit messages.

Do not:
- Force-push.
- Rewrite shared history.
- Delete unknown branches.
- Reset unknown changes.
- Overwrite user work.
- Commit unrelated changes.
- Push directly to protected branches when the repository requires PRs.

Follow the repository's existing branch-protection and review rules.

## 6. Interrupted-task recovery

When resuming a task:

1. Inspect `git status`.
2. Inspect all modified and untracked files.
3. Inspect the full diff.
4. Inspect recent commits.
5. Inspect the task Issue.
6. Inspect related branches and PRs.
7. Compare implementation against acceptance criteria.
8. Identify completed, incomplete, and unverified work.
9. Preserve useful changes.
10. Continue or safely isolate the remaining work.

Never blindly reset, clean, overwrite, or discard work from an unknown contributor.

If the work is ambiguous, document the ambiguity and investigate before changing it.

## 7. Handoff record

Before switching tasks or relinquishing work, update the Issue and relevant project-state documents with:

- Task ID and Issue.
- Current status.
- Branch and latest commit hash.
- Files changed.
- Work completed.
- Tests run and exact results.
- Remaining acceptance criteria.
- Known defects.
- Decisions made.
- Uncommitted changes.
- Blockers.
- Exact next action.

Update `CURRENT_STATE.md` and `NEXT_TASK.md` when appropriate.

A replacement agent must be able to continue without contacting the previous agent.

## 8. Parallel work

Prefer independent ready tasks.

Before parallelizing, identify shared files and dependencies.

Do not allow multiple agents to make conflicting edits to the same files without explicit coordination.

Use small branches and PRs. Integrate frequently according to repository policy.

If a task is blocked by another task, do not start it prematurely. Select another ready task.

## 9. Completion and continuation

A task is complete only when:
- Acceptance criteria pass.
- Required tests pass.
- The diff is reviewed.
- Documentation is updated.
- Requirement traceability is updated.
- GitHub Issue and PR are accurate.
- Changes are committed and pushed.

After completion, immediately select the next unblocked atomic task.

Do not stop after a plan, report, milestone, or release. Never declare the entire project finished.

Do not ask the user to approve routine reversible decisions. Pause only for a genuine blocker requiring user credentials, permissions, or an irreversible/high-impact choice that cannot reasonably be inferred.

## 10. Releases

Create a GitHub Release for every meaningful, verified, runnable increment.

Each release should include:
- Version/tag.
- Summary.
- Task IDs and linked Issues/PRs.
- Test evidence.
- Known limitations.
- Standalone HTML artifact when available and verified.

Never release a broken or unverified build. Continue to the next task after a release.
