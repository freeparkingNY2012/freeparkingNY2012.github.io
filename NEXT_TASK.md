# Drive America — Next Task (exact, claimable cold)

## 1.2.1.4 — Three.js inline-bundle feasibility measurement (Issue #27)
- **Requirements:** SYS-007 / SYS-0007 alias · **GitHub:** #27 · **Phase:** 1 platform
- **Objective:** Measure the current inline three.js bundle and record a
  keep/revisit recommendation against the custom-renderer alternative.
  This is a measurement task, not a renderer replacement.
- **Exact scope:**
  1. Add a small reproducible measurement tool that reports the actual
     built HTML bytes, JavaScript bundle bytes, and gzip sizes from the
     real build (no hard-coded numbers). If a historical custom-renderer
     artifact is available locally, measure it separately and label its
     provenance; otherwise explicitly mark that comparison unmeasured.
  2. Record the measurements and feature fit for instancing, shadows, and
     custom shaders in an ADR appendix in `DECISIONS.md`. Keep ADR-002's
     inline/no-CDN constraint and state a keep/revisit recommendation based
     only on the measurements and existing evidence.
  3. Do not claim browser load-cost numbers without a real browser run;
     mark load cost pending if it cannot be measured here.
- **Non-goals:** replacing the renderer, resurrecting the dropped custom
  shell, changing the shipped bundle, or inventing a custom-renderer size.
- **Expected files:** `tools/measure-bundle.mjs` (or equivalent), `package.json`
  only if a script is useful, `DECISIONS.md`, `TASKS.md`,
  `REQUIREMENT_TRACEABILITY.md`, `RELEASE_NOTES.md`, `CURRENT_STATE.md`,
  `NEXT_TASK.md`.
- **Acceptance:** reproducible measured size output + honest ADR note;
  tests/build/standalone/verify remain green. Browser load cost is explicitly
  pending if not measured.
- **Validation:** run the measurement tool and `npm run verify`; quote only
  its actual output in the ADR.
- **Risk & rollback:** measurement tooling must stay out of the shipped
  HTML; revert the tool/ADR commit if it contaminates the deliverable.
- **Claim:** comment on #27 with this session branch before starting.

### WebGPU probe evidence still owed (Issue #25)
Run `/tools/webgpu-probe.html?run=1` in a real browser and fill ADR-009 with
adapter/limits/format/triangle evidence or a clean unsupported result.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after bundle feasibility
#45 WebHID FFB research · #38 manufacturer-spec validation · merging the
two physics models (own leaf, high risk) · tunnels only with a
ridge-crossing design.
