# DRIVE AMERICA — TASK TEMPLATE

Every atomic task (GitHub Issue + `TASKS.md` entry) MUST use this shape. Do not
include time estimates, durations, or deadlines anywhere.

```markdown
## Task <ID> — <Title>

- **Requirement IDs:** VIS-..., PHY-..., WRL-..., OPT-..., UX-..., ...
- **Objective:** One sentence: what verifiable behavior this produces.
- **Exact scope:** Bullet list of what is IN.
- **Non-goals:** Bullet list of what is explicitly OUT (to prevent scope creep).
- **Dependencies:** List of task IDs that must be done first (or "none").
- **Expected files / modules:** src/... paths, docs.
- **Acceptance criteria:**
  1. Criterion with a concrete check.
  2. ...
- **Validation:** Exact command or manual steps.
  - Automated: `node tests/<name>.test.mjs`
  - Manual: open index.html, do X, observe Y.
- **Risk / rollback:** What could break and how to revert (revert commit / branch).
- **Status:** Proposed | Researched | Claimed | In progress | Review | Done | Blocked
- **Issue / PR / branch:** links.
- **Owner / claim:** agent or contributor id, or "unclaimed".
```

### ID scheme

At least four numeric levels, deeper when a task still contains independent
changes:

`1.2.3.4` → `1.2.3.4.1` → `1.2.3.4.1.1`

Phase map:
- `1.x` Bootstrap & docs
- `2.x` Core engine (math, PRNG, input, storage, loop)
- `3.x` World generation (roads, terrain, vegetation, traffic)
- `4.x` Vehicles (dynamics, data, damage)
- `5.x` Rendering (engine, sky, camera, post)
- `6.x` UI / UX (menus, HUD, presets, settings)
- `7.x` Performance (benchmark, adaptive quality, optimization)
- `8.x` Audio
- `9.x` Persistence / save-load
- `10.x` Validation, packaging, releases
