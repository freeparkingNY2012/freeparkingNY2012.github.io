# Task template (copy for every atomic task; ≥4-level numeric ID)

## ID / Title
`<phase>.<subphase>.<task>.<leaf>` — one-line imperative title.

- **Requirement IDs:** SYS-…/WRL-…/PHY-… (see REQUIREMENT_TRACEABILITY.md)
- **Objective:** the single behaviour this delivers.
- **Exact scope:** files/modules touched; behaviour in/out.
- **Non-goals:** explicitly excluded neighbours (prevents scope creep).
- **Dependencies:** task IDs that must be done first; `none` if leaf-ready.
- **Expected files:** e.g. `src/physics.js`, `tests/core.test.js`.
- **Acceptance criteria:** checkbox list of observable outcomes.
- **Validation:** exact command (`npm test`, `npm run build`, `npm run check`)
  or precise manual steps (browser, input, expected on-screen result).
- **Risk & rollback:** what could regress; revert path (single commit/revert of named files).
- **Status:** proposed → claimed → in-progress → validated → done (+ date-free).
- **GitHub:** Issue #__ · Branch `__` · PR #__
- **Claim:** agent/session id + claimed task IDs (per AGENT_PROTOCOL §3).

Rules (MASTER_PROMPT §6): one behaviour per leaf; no time estimates anywhere;
leave CURRENT_STATE/NEXT_TASK updated so a fresh agent can resume cold.
