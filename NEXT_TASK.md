# DRIVE AMERICA — NEXT TASK

**Exact next actionable task (as of 2026-12-28):**

## Task 8.1.1.1 — Final build pipeline and artifact (Issue 329)

- **Task ID:** 8.1.1.1
- **Requirement IDs:** SYS-00001, SYS-0003, SYS-0004
- **Objective:** Finalize the build pipeline producing the verified standalone artifact.
- **Exact scope:** Complete `tools/build.js` for all modules; integrate the artifact
  validator into the build; **document the build process**.
- **Explicit non-goals:** No gameplay changes; packaging only.
- **Dependencies:** 6.1.4.1, 1.3.1.1, 1.3.3.1
- **Expected files or modules:** `tools/build.js`, `dist/drive-america.html`
- **Acceptance criteria:**
  - Build produces one self-contained HTML file — **DONE** (`npm run build` →
    `dist/drive-america.html`, 398 KB, 76 modules)
  - Artifact validator passes on the build — **DONE** (`npm run validate` OK)
  - The file runs the game offline — **DONE** (jsdom smoke test; deployed live)
- **Remaining for this task:** document the build process (build/validate/deploy
  steps) — the documentation half of the task.
- **Validation:** `node tools/build.js && node tools/validate_artifact.js`; manual
  smoke check.

## Then: Task 8.1.2.1 — GitHub Pages deployment check (Issue 330)

- **Objective:** Verify the artifact deploys and runs under static GitHub Pages
  hosting. Document and validate the deployment path (artifact placement, no
  server dependencies, offline behavior). Expected file: `DEPLOYMENT.md`.
- **Status:** deployment itself is **done** (main @ `9fe75d0`, Pages `built`,
  live at `https://freeparkingny2012.github.io/`); remaining work is the
  `DEPLOYMENT.md` documentation.

## Then: Phase 8.2 tasks (issues ready)

- 8.2.1.1 → Issue 332
- 8.2.2.1 → Issue 333
- 8.2.3.1 → Issue 335

## Procedure

Claim via `gh issue edit <N> --add-label "status:claimed"`, implement, validate
with `npm test`, commit with the task ID in the message, label `status:done`,
update `REQUIREMENT_TRACEABILITY.md` via
`python3 tools/update_traceability.py <REQ...> --status Implemented --task <id>`.
