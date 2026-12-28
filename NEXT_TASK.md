# Drive America — Next Task (exact, claimable cold)

## 1.2.1.3 — WebGPU capability probe (go/no-go, Issue #25)
- **Requirements:** VIS / OPT / SYS-0007 · **GitHub:** #25 · **Phase:** 1 platform
- **Objective:** Detect WebGPU availability and adapter/device limits in a
  real browser, render one triangle behind an explicit probe flag, and
  record a measured go/no-go for a future renderer prototype.
- **Exact scope:**
  1. Add a small dev-only probe page/script (not pulled into the game's
     shipped bundle): feature-detect `navigator.gpu`, request an adapter
     and device, report adapter info and relevant limits, query the canvas
     format, and cleanly report unsupported/errors. Render one triangle
     only when the probe flag is explicitly enabled; WebGL2 remains the
     game baseline.
  2. Keep all probe resources and errors contained. No renderer migration,
     no automatic WebGPU use in the game, and no claim of support from
     detection alone.
  3. Run the probe in a real browser/device when available and add an ADR
     to `DECISIONS.md` with the actual browser/device context, adapter and
     limits evidence, triangle result, and fallback decision. If no browser
     is available in the sandbox, leave the ADR evidence explicitly pending
     rather than inventing measurements.
- **Non-goals:** WebGPU renderer migration, changing the game's default
  renderer, performance claims without measurements, external runtime deps.
- **Expected files:** `tools/webgpu-probe.html`, `tools/webgpu-probe.js`,
  `DECISIONS.md`, `TASKS.md`, `REQUIREMENT_TRACEABILITY.md`,
  `RELEASE_NOTES.md`, `CURRENT_STATE.md`, `NEXT_TASK.md`.
- **Acceptance:** standalone game gate remains green; probe page reports
  adapter/limits or clean unsupported status; ADR contains real evidence
  and fallback statement. Browser evidence is owed #1/#7 if unavailable.
- **Validation:** `npm test && npm run build && npm run check && npm run verify`;
  probe validation is browser-specific and must be recorded honestly.
- **Risk & rollback:** a probe must never weaken the single-file game or
  its offline gate; keep it dev-only and revert the probe/ADR commit if
  it affects the shipped artifact.
- **Claim:** comment on #25 with this session branch before starting.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 smoke → #2 chunks → #14 feature sweep → #3 police → #5 save/pause →
#6 low-tier → #7 Pages in-browser → #4 devices.

### Other ready leaves after WebGPU probe
#45 WebHID FFB research · #38 manufacturer-spec validation · merging the
two physics models (own leaf, high risk) · tunnels only with a
ridge-crossing design.
