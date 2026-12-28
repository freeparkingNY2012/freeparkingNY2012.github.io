# Drive America — Next Task (exact, claimable cold)

## 12.1.1.1 — WebHID torque-FFB research (Issue #45)
- **Requirements:** INP / PHY · **GitHub:** #45 · **Phase:** 12 peripherals
- **Objective:** Record an honest browser/WebHID torque-force-feedback
  feasibility decision, including permissions, device classes, failure
  modes, and required hardware evidence. Do not turn rumble into a fake FFB
  claim.
- **Exact scope:**
  1. Consult primary WebHID/browser documentation and record source URLs,
     access date, and the exact API/permission constraints. Distinguish
     standard Gamepad vibration actuators (rumble) from WebHID device-specific
     output reports.
  2. Add an ADR and compatibility-matrix row with a go/no-go or
     platform-limited decision. Identify the hardware/browser evidence needed
     before any prototype; do not claim a device was tested without one.
  3. If a safe, source-supported probe is feasible, keep it dev-only and
     explicit about not sending torque commands. Otherwise document why no
     code prototype is appropriate. The shipped game must retain rumble-only
     behavior and the existing no-torque-FFB constraint.
- **Non-goals:** shipping torque FFB from rumble, claiming WebHID support
  without hardware evidence, changing keyboard/gamepad/touch behavior, or
  adding external runtime dependencies.
- **Expected files:** `DECISIONS.md`, `COMPATIBILITY_MATRIX.md`, optionally a
  dev-only probe under `tools/`, `TASKS.md`, `REQUIREMENT_TRACEABILITY.md`,
  `RELEASE_NOTES.md`, `CURRENT_STATE.md`, `NEXT_TASK.md`.
- **Acceptance:** sourced research note + explicit decision + required
  hardware evidence; any code prototype is separately gated and tested.
  No FFB capability claim without device evidence.
- **Validation:** documentation review plus `npm test && npm run build &&
  npm run check && npm run verify` if code changes are made.
- **Risk & rollback:** unsafe or unsupported output commands could damage
  hardware or mislead users; default to research/no prototype unless a safe
  path is established.
- **Claim:** comment on #45 with this session branch before starting.

### WebGPU probe evidence still owed (Issue #25)
Run `/tools/webgpu-probe.html?run=1` in a real browser and fill ADR-009 with
adapter/limits/format/triangle evidence or a clean unsupported result.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after WebHID research
#38 manufacturer-spec validation · merging the two physics models (own leaf,
high risk) · tunnels only with a ridge-crossing design.
