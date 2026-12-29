# DRIVE AMERICA — NEXT TASK

**As of 2026-12-28: all 100 leaf tasks in TASKS.md are complete**, and the
3D chase-camera renderer is wired and deployed (with a guaranteed Canvas 2D
fallback). The live site serves the 3D game; `npm test` is 801/801.

## What is done

- Phases 1–8: specification, core, world, vehicle physics, render modules,
  UI, audio modules, performance system (detection, benchmark, recommend,
  adaptive controller, tier presets), build pipeline, deployment, regression
  gate, release workflow, and the limitations registry.
- **3D game (post-Phase-8):** `src/render/scene.js` — WebGL2 sky dome,
  streamed LOD terrain, instanced roads, parametric vehicle, chase camera;
  `src/main.js` boots 3D-first and falls back to the 2D top-down view on
  any WebGL2 failure. Live on GitHub Pages.
- Live site: `https://freeparkingny2012.github.io/`. `main` tip `709d6b3`.

## Recommended next work (beyond the 100-task list)

In rough priority order (see `LIMITATIONS.md` for the full rationale):

1. **Traffic / police AI integration** (`LIMITATIONS.md` §4): wire the
   tested `src/traffic/` modules into the game — other vehicles on the
   roads, collision avoidance, police pursuit. This is the biggest remaining
   gameplay gap (the world is currently empty).
2. **Advanced 3D effects** (`LIMITATIONS.md` §1): shadow cascades
   (`src/render/lighting.js`), the post-processing grade pipeline
   (`src/render/postfx.js`), clouds (`src/render/clouds.js`), weather FX,
   and terrain material blending (`src/render/terrain_tex.js`).
3. **SYS-0008 runtime tier switching** (`LIMITATIONS.md` §2): drive the
   tested adaptive/tier modules from the scene to scale the advanced
   effects by hardware capability.
4. **Audio integration** (`LIMITATIONS.md` §3): drive the Web Audio
   modules from game events (gesture-gated).
5. **Deploy-race hardening:** another session periodically overwrites
   `main` with untested builds. Once the 3D build above is the established
   baseline, consider a Pages deploy workflow or branch-protection so
   `main` only accepts the tested build.

## Procedure (for any future task)

Claim via `gh issue edit <N> --add-label "status:claimed"`, implement,
validate with `npm run gate`, commit with the task ID in the message, label
`status:done`, update `REQUIREMENT_TRACEABILITY.md` via
`python3 tools/update_traceability.py <REQ...> --status Implemented --task <id>`.
For renderer work, add vm-sandbox unit tests (mock GL via
`tools/mock_webgl.js`) and a mock-WebGL2 jsdom smoke check of the boot
path before deploying.
