# DRIVE AMERICA — NEXT TASK

**As of 2026-12-28: all 100 leaf tasks in TASKS.md are complete.** Phases
1–8 are implemented, tested (795/795), deployed live, and released
(`v0.1.4`). There is no remaining leaf task in the current task list.

## What is done

- Phases 1–7: specification, core, world, vehicle physics, render modules,
  UI, audio, performance system (detection, benchmark, recommend, adaptive
  controller, tier presets).
- Phase 8: build pipeline (`BUILD.md`), deployment check (`DEPLOYMENT.md`,
  live on GitHub Pages), regression gate (`npm run gate`,
  `QUALITY_GATES.md`), release workflow (`RELEASE_NOTES.md`, release
  `v0.1.4`), and the limitations registry (`LIMITATIONS.md`).
- Live site: `https://freeparkingny2012.github.io/` serves the playable
  Canvas 2D driving game (WebGL-free). `main` tip `bd212d7`.

## Recommended next work (not in the current 100-task list)

1. **3D renderer integration** (the deferred item in `LIMITATIONS.md` §1):
   assemble the existing `src/render/` modules into the game loop, replacing
   or supplementing the Canvas 2D view. This also unlocks runtime wiring of
   the hardware-tier system (SYS-0008, `LIMITATIONS.md` §2) and audio
   (`LIMITATIONS.md` §3).
2. **Resilient deploys:** another session periodically pushes 3D builds to
   `main` that grey-screen without WebGL2. Once the 3D renderer works
   end-to-end (with a WebGL-availability fallback to the 2D view), the
   overwrite race resolves naturally.
3. **Release asset upload** from an environment with `uploads.github.com`
   access, to attach `dist/drive-america.html` to the `v0.1.4` release
   (`LIMITATIONS.md` §4).

## Procedure (for any future task)

Claim via `gh issue edit <N> --add-label "status:claimed"`, implement,
validate with `npm run gate`, commit with the task ID in the message, label
`status:done`, update `REQUIREMENT_TRACEABILITY.md` via
`python3 tools/update_traceability.py <REQ...> --status Implemented --task <id>`.
