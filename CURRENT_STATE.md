# DRIVE AMERICA — CURRENT STATE

Verified against git/GitHub at bootstrap (branch `arena/90e6cb29-freeparkingny2012-github-io`,
base `5a19739`, commit "These will be used for all the agents from now on."). Reconcile before
trusting (AGENT_PROTOCOL §2): `git status`, recent commits, Issues/PRs/labels.

## Verified starting state
- Repo contained only `SPEC.md`, `MASTER_PROMPT.md`, `AGENT_PROTOCOL.md`. No code, no Issues/PRs.
- Labels already present on GitHub: `status:*`, `type:*`, `priority:*` sets per protocol — reused as-is.

## Increment delivered (v0.1.0)
- Docs: ARCHITECTURE, DECISIONS (ADR-001 Godot disqualified for browser runtime on WASM grounds;
  ADR-002 custom WebGL2; ADR-003 physics; ADR-004 world streaming plan; ADR-005 spec confidence;
  ADR-006 Pages/CI), ROADMAP, TASK_TEMPLATE, COMPATIBILITY_MATRIX, ASSET_MANIFEST, TEST_PLAN,
  QUALITY_GATES, RELEASE_NOTES, README.
- REQUIREMENT_TRACEABILITY.md regenerated from SPEC.md: **1,669 requirements** with stable IDs
  (SYS/WRL/VEH/VIS/PHY/OPT/INP/UX/SIM/PERF/AUD/SAV). Generator: `tools/gen_traceability.py`.
- TASKS.md: hierarchical backlog, 4+ levels, statuses per leaf.
- GitHub Issues created for bootstrap/foundation/world/physics/rendering leaves (see TASKS.md
  Issue column + GitHub). Implemented-in-v0.1.0 issues moved through claimed → done via PR.
- Code: `src/js/` (rng, math3d, vehicles, world, physics, traffic, save, renderer, input,
  audio, ui, main), `src/css/`, `src/template.html`; build `tools/build.mjs` (esbuild, inline →
  `dist/drive-america.html` + root `index.html`); checker `tools/check-standalone.mjs`;
  CI `.github/workflows/ci.yml`; tests `npm test` (node --test).
- Playable loop: boot → main menu → garage (6 estimated-spec vehicles) → world setup
  (seed/time/weather) → drive (traffic + police, 6 HUD presets, sim profiles
  Arcade/Assisted/Simulation/Hardcore, pause/settings/input config, benchmark) → save/resume.

## Test evidence at this state
See RELEASE_NOTES.md v0.1.0 and the release PR. Suites: rng, world (connectivity BFS/determinism/
surface), physics (loads/accel/brake/yaw/determinism), save migration, vehicle schema.
31/31 tests pass; build is 127 KiB; standalone checker passes. Real-browser WebGL2 runs are
not yet recorded (no GPU browser in the release sandbox) — see RELEASE_NOTES honesty note.
Standalone checker passes (single file, no external refs, no WASM).

## Known limitations (all tracked as tasks, none hidden)
Finite non-streamed world; route-loop traffic (full graph routing pending); bicycle-model physics
with simplified thermal/wear; rumble-only feedback (no torque FFB on standard APIs); single-cascade
shadows, no baked GI/HDR pipeline/TAA-FSR; vehicle specs `estimated` pending sources; WebGPU pending.

## Requirement status snapshot
Implemented/validated in v0.1.0: hard-constraint SYS-0001…SYS-0004, SYS-0008 (capability fallbacks),
plus the specific VIS/PHY/WRL/INP/UX/PERF/AUD/SAV rows mapped in the traceability matrix during
this increment. Everything else remains **Proposed** (or Researched/Prototyped where ADR evidence
exists) — the matrix is the honest scoreboard; counts there govern, not this prose.
