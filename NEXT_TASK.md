# DRIVE AMERICA — NEXT TASK

**Exact next actionable task (as of 2026-12-28):**

## Task 1.3.1.1 — Standalone build pipeline (Issue per tools/issue_map.json)

- **Task ID:** 1.3.1.1
- **Requirement IDs:** SYS-0001, SYS-0003, SYS-0004
- **Objective:** Create the dependency-free build that bundles all sources
  into one self-contained HTML file.
- **Scope:** `tools/build.js` — concatenate `src/**/*.js` in dependency order,
  inline CSS, emit `dist/drive-america.html` with a boot script. Skeleton
  page only; no game content yet.
- **Dependencies:** 1.1.3.1 (ARCHITECTURE.md) — complete.
- **Acceptance criteria:** build runs with plain Node and no npm install;
  output is one HTML file with all code inlined; build is reproducible from
  a clean checkout.
- **Validation:** `node tools/build.js`; inspect `dist/drive-america.html`
  for inlined scripts.
- **After this task:** 1.3.2.1 (test harness) → 1.3.3.1 (artifact
  validator) → 1.3.4.1 (static server) → 1.4.1.1 (math library) →
  1.4.2.1 (PRNG) → 1.4.3.1 (config) → 1.4.4.1 (save) → 1.4.5.1 (events) →
  1.4.6.1 (clock) → Phase 2 world generation → Phase 3 rendering →
  Phase 4 vehicle simulation → Phase 5 traffic/police → Phase 6 game
  experience → Phase 7 performance → Phase 8 packaging and release.

Claim procedure: set the Issue to `status:claimed`, implement on the session
branch, validate, commit with the task ID in the message, then set the Issue
to `status:done` and update `CURRENT_STATE.md`,
`REQUIREMENT_TRACEABILITY.md`, and this file.
