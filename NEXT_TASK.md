# Drive America — Next Task (exact, claimable cold)

_Reconciled 2026-12-28 against live Git/GitHub state._

**PR #345 reconciliation (2026-12-29, v0.2.29):** the v0.2.11–v0.2.28 branch
line merged main's post-incident tree. Duplicate key-remap implementations
canonicalised to mainline's strict whitelist version (branch UI/tests
adapted; both suites retained, 186/186). Catalogue = 7 entries (pickup +
C8 `corvette-c8` distinct-id). Screenshot pipeline (CI Chromium captures in
`README.md`/`screenshots/`) and cockpit-camera fixes (v0.2.25–27) landed on
this branch. Post-merge unblocked leaves: police patrol/pursuit adoption,
LOD call-site wiring, 5.1.3.1 intersection resolver live wiring (pure
modules tested, shipped `main.js` calls only the traffic.js yield today).

## Exact next atomic task

**#35 remainder — player-facing right-of-way indication (HUD).**
- Goal: surface the unsignalized-junction yield state to the player (e.g. a
  "YIELD" pill when an agent is yielding / when the player approaches an
  unsignalized junction with a committed cross-approach) — reuse the
  signal-HUD widget path; gate on sim depth; label it as v1 HUD guidance,
  not a driving rule.
- Files: `src/main.js` (HUD emit) + HUD preset config; NO changes to
  `src/traffic.js` needed (state already tracked: `agent.yieldingTo`).
- Validation: `npm test && npm run build && npm run check && npm run verify`
  + browser pass owed under #1 (label it, never claim it).
- **Blocker:** PR #345 modifies `src/main.js` heavily (12 increments).
  Confirm its merge/close outcome before starting; until then do NOT start
  this leaf.
- Preceding dependency: reconcile VERSION LINE when #345 resolves (bump
  package.json to the settled version; move Unreleased entries; rebuild;
  commit artifact; DEPLOYMENT.md caveat retire).

## If and only after that lands (or is declined)

1. **LOD call-site wiring (5.1.4.1)** — use `lodPlan` inside
   `stepTraffic`: skip spawn acceptance beyond `farDistance`; for
   detail-1 agents skip lane-change/per-corner work; measure frame time
   in a real browser before claiming any numbers (#8 owes measurement).
2. **Police patrol wiring (5.2.1.1, #295)** — stepPatrol/patrolSpawnOk are merged as policy; wiring `createPatrolCar` into the traffic spawn/step loop follows the same post-#345 sequencing as the resolver.
3. **Pursuit policy adoption (5.2.2.1, #296)** — pursuit.js encodes the shipped v1 constants + explicit termination; adopting it in src/main.js (replace the inline speeding/bustTimer block) follows the post-#345 sequencing.
4. **Intersection resolver wiring (5.1.3.1, WRL-0039)** — feed
   `approachId`/`turn` derived from route nodes into
   `src/traffic/intersections.js`; supplant (or reconcile with) the
   `junctionYieldAgent` v1 in `src/traffic.js`; keep the scenario test
   green in both forms until one is retired.

## Standing owed verification (never claim otherwise)

- #1 full real-browser boot + drive pass (live Pages URL included).
- #4 gamepad + Rebind capture hardware pass; touch pass on mobile.
- #8 measured frame-time/FPS per tier + auto-quality adaptation in browser.
- #14 mobile HUD layout check.

## Not to be touched without the maintainer

- PR #345 (another session's open branch: v0.2.11–v0.2.23).
- `src/js/*` retained library (consolidation is future work; ADR-005).
- Release binary assets (uploads host blocked from the sandbox; see
  LIMITATIONS.md "Platform-limited").
