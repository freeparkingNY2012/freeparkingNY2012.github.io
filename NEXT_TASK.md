# Drive America — Next Task (exact, claimable cold)

## 6.3.1.2 — Police interaction outcomes (Issue #36)
- **Requirements:** WRL, UX · **GitHub:** #36 · **Phase:** 6 police
- **Objective:** Complete the stop interaction with warning/ticket states,
  cooldowns, and HUD messaging when pulled over.
- **Exact scope:**
  1. Inspect the existing `src/main.js` police pursuit/bust flow and the
     versioned save schema first. Reuse the current speeding detection and
     patrol behavior; do not replace them with a parallel police system.
  2. Add a small, pure, tested state machine for `pursue → stopped → outcome
     → cooldown`, including warning/ticket outcome selection, a cooldown, and
     one-shot completion. Keep it deterministic and independent of rendering.
  3. Persist only the necessary outcome/cooldown/progress fields with save
     migration and garbage-safe sanitization. Do not change SAVE_VERSION
     casually; if a schema change is required, test v1/v2 migration explicitly.
  4. Wire the state machine to the existing HUD and police update loop:
     speeding triggers pursuit; stopping completes an outcome once; driving
     off re-arms the interaction after the cooldown. No on-foot interaction
     or vehicle seizure.
  5. Add unit tests for one-shot outcomes, cooldown/re-trigger behavior,
     malformed save data, and HUD messaging. Run the full suite and a manual
     browser scenario when a browser is available; never claim the manual
     scenario from Node tests.
- **Non-goals:** on-foot police, vehicle seizure, new patrol vehicles, or a
  broad rewriting of traffic/police routing.
- **Expected files:** a pure police-outcome module, `src/main.js`, `src/save.js`
  only if persistence requires it, focused tests, and task/release/traceability
  documentation.
- **Acceptance:** deterministic transition tests pass; speeding/stopping and
  driving-off behavior are implemented without duplicate outcomes; save data
  remains safe; manual scenario remains explicitly owed until observed.
- **Validation:** `npm test && npm run build && npm run check`; after commit,
  `npm run verify`.
- **Risk & rollback:** incorrect state transitions could cause repeated busts
  or lost progress; keep the state machine small and revert if migration or
  interaction behavior is not proven.
- **Claim:** comment on #36 with this session branch before starting.

### Completed since the previous next-task note
#38 manufacturer-source validation is implemented in v0.2.23 as one
field-scoped Ford Mustang GT record (ADR-012); the other seven entries remain
estimated. #45 WebHID research is a no-go for shipped torque FFB, with only a
read-only development probe; rumble remains rumble.

### Browser/device evidence still owed
#25 WebGPU probe · #1–#7 and #14 browser/device passes · #45 hardware evidence
for any future torque-FFB prototype (the shipped decision remains no-go).

### Other ready leaves
Interchange-grade connectors #32 (connectors must remain drivable and the graph
connected) · texture/geometry streaming-budget evaluation · tunnels only with
a ridge-crossing design. Do not start a leaf by presenting its prototype as a
finished browser-validated feature.
