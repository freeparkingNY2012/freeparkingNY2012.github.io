# DRIVE AMERICA — NEXT_TASK.md

Exact next actionable task (AGENT_PROTOCOL §2, §7, §9). Updated continuously.

## Delivered: Phase 0 + Phase 1 vertical slice (Boot → Drive)

Complete and verified this session:
- Bootstrap documentation set + technology evaluation (DEC-001..007).
- Build/verify/test pipeline (`npm run build|test|verify`).
- Deterministic seeded world (PRNG, connected road graph, terrain, `sampleSurface`).
- Fixed-step vehicle physics (longitudinal/lateral/suspension).
- WebGL2 renderer (context, meshes, chase camera, sky, lit shading).
- Input abstraction, game-flow UI, HUD, versioned persistence scaffold.
- Standalone `dist/index.html` built + verified (16/16 tests, standalone checks pass).
- Canonical GitHub issues for delivered work marked done.

## Immediate next: real-browser verification + release (#155, #329, #333)

The vertical slice code is built and machine-verified. The next dependency-unblocked
critical tasks, in order:

1. **#155 [12.1.1] v0.1.0 real-browser verification pass** — open `dist/index.html`
   in Chrome/Edge/Firefox/Safari, confirm boot → menu → garage → drive is runnable,
   the vehicle drives, and the camera/HUD respond. Record results (screenshots/notes).
2. **#329 [8.1.1.1] Final build pipeline and artifact** — confirm `dist/index.html`
   is the deployable artifact; ensure build is reproducible.
3. **#333 [8.2.2.1] Release creation workflow** — tag `v0.1.0`, create the GitHub
   Release, attach `dist/index.html`, write release notes.

## Then: continue the roadmap

After the release, claim the next unblocked `status:ready` leaf at the highest
priority. The next critical-path world/vehicle leaves include:
- **#280 [4.1.3.1] Tire model** (vehicle depth; depends on #54 done).
- **#240 [2.3.1.1] Chunk grid and generation pipeline** (world streaming).
- **#268 [3.4.1.1] Instanced road segment rendering** (renderer optimization).

## Claiming
Inspect GitHub Issues for `status:ready`, claim the highest-priority unblocked leaf,
set `status:claimed`, and follow TASK_TEMPLATE.md. Do not start a task blocked by an
unfinished dependency.
