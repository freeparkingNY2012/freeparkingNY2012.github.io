# Drive America — Decision Records

## ADR-001 — Godot evaluated first, rejected for the shipped game
- **Constraints (SPEC §2):** one self-contained HTML, *no WASM*, no remote deps.
- Godot's browser export is a WASM build (Godot 3 HTML5/4 web export both ship
  wasm + JS glue), so any Godot export violates the hard no-WASM constraint.
- **Decision:** reject Godot for the deliverable; keep it citable as evaluated.
  Non-WASM path proceeds with prototypes + measurements (SPEC §18).
- Status: Accepted. Revisit only if a non-WASM Godot web export ever exists.

## ADR-002 — three.js bundled inline (no CDN)
- CDN would violate "no required network/external runtime dependency".
- esbuild bundles three r188 into `src/main.js` output; build injects it into
  the single HTML. Licence (MIT) recorded in `ASSET_MANIFEST.md`.
- Trade-off: ~800 KiB HTML. Accepted for offline/GitHub Pages robustness.

## ADR-003 — Deterministic infinite grid world (v1)
- Grid roads every 180 m with wider interstate lines every 720 m, district
  rings (city/suburb/rural/desert/forest/mountain), chunk-streamed 3×3.
- Gives connected roads, lane traffic and collision consistency from one
  height/surface function family. Real-map replication (SPEC §3.2 optional
  mode) is deferred, never displacing procedural generation.

## ADR-004 — Pure physics core, no renderer imports
- `src/physics.js` + `src/rng.js` + `src/save.js` import nothing from three/DOM,
  so dynamics, determinism and save migration are unit-testable in Node.
- Model: torque curve, ratio gearbox (auto/manual/reverse), ABS-capped brakes
  with heat fade, aero+rolling resistance, bicycle yaw, surface grip with
  wheelspin loss, TCS intervention. Same model across sim-depth profiles.

## ADR-005 — Vehicle archetypes, not claimed real specs
- SPEC §4.1 forbids presenting invented data as verified. Catalogue entries
  are stylised archetypes with `confidence: 0.35`, labelled in-game
  ("Stylised archetype — not verified factory data").

## ADR-006 — localStorage v2 save with migration
- Versioned schema, tested migration, garbage-safe clamping. No cookies/backend.

## ADR-007 — Measured auto-quality, honest benchmark
- Auto mode adapts tiers from rolling measured frame times vs target FPS.
- Benchmark renders the *live scene* N times and reports real ms/FPS/calls.
  No fabricated numbers anywhere (MASTER_PROMPT §7).

## ADR-008 — Rumble ≠ force feedback
- Browser Gamepad API offers vibration actuators only. We expose rumble and
  document that torque-based FFB is platform-limited (SPEC §8), not faked.

## Parallel-branch reconciliation (v0.1.3)
Two sessions built from `5a19739` concurrently. Decision: ship the
chunk-streamed three.js line already on `main` (v0.1.2) as the game; keep the
parallel branch's generated full traceability inventory and its tested pure
core (`src/js/`) as library+tests for future migration; drop the duplicate
custom-WebGL2 shell. Rationale: streaming world + districts shipped > finite
world duplicate; nothing tested was deleted (both test suites run in CI).
Consolidation/migration of `src/js` core into the shipped modules is future
work, tracked in TASKS.md (parallel backlog section).

## ADR-009 — WebGPU: probe only, WebGL2 remains baseline (task 1.2.1.3, issue #25)
- Status: Proposed (no browser/GPU in the build sandbox — no runtime numbers
  are claimed here).
- Evidence (code): `probe/webgpu.html` — feature-detects `navigator.gpu`,
  requests a high-performance adapter + device, dumps adapter info, features
  and limits, and renders one triangle. Cleanly reports `navigator.gpu`
  missing, null adapter, or device/render failure with the reason logged.
- Evidence (runtime): NONE yet — running the probe in a real browser is
  owed (tracked under #25 / #1). Until then there is no measured go/no-go;
  any claim of WebGPU readiness would be fabrication.
- Decision (current): WebGL2 (three.js inline, ADR-002) remains THE shipped
  renderer. WebGPU is a probe, not a baseline. No game code depends on GPU
  API availability beyond WebGL2 capability detection (ADR-006 lineage).
- Fallback statement: if WebGPU is absent/denied/refused by the driver, the
  game behaves exactly as today; the probe page is a standalone diagnostic
  artifact and is NOT imported by index.html.
- Revisit criteria for a go/no-go: run the probe on Chrome/Edge + Firefox
  (where WebGPU is available behind/without flags) and Safari; record adapter
  limits, one-triangle success, and a measured instancing/shadow sanity
  benchmark before considering any renderer work.
## ADR-010 — Pages serves the deterministic built artifact; DA-engine episode recorded (2026-12-29)
- Context: after PRs #365/#366, `main` accumulated the direct
  `deploy: publish Drive America build …` series (56551c8 → dadfb04), which
  incrementally replaced the built three.js `index.html` with a hand-authored
  single-file WebGL2 game ("DA engine", ~51 inline-module sections; author
  "Drive America <drive-america@localhost>", co-author arena-ai-coding-agent).
  Its module sources were never in this repository. CI was red on `main` from
  8a50a27 through dadfb04: the "committed artifact == fresh build" gate cannot
  pass for a hand-authored file. Reverting those deploys unilaterally was
  avoided; the artifact contract was, however, considered for splitting
  (build → dist/ only; hand-authored index.html gated on self-containment +
  parse) on branch arena/64186e6a — but PR #368 landed first and restored the
  original contract instead: `index.html` regenerated from the three.js
  sources (deterministic esbuild), dead `src/ui/app.js` removed, CI green
  (run 52430689443), headless-Chromium gameplay reported in the PR body
  (25/21 mph after 6 s throttle; not independently observed here).
- Decision: KEEP the original built-artifact contract. Pages' `index.html` is
  the deterministic output of `npm run build` and must equal a fresh build
  (CI + `npm run verify` enforce this, byte-for-byte). The DA engine is
  retired, not adopted: its sources do not exist in-repo, it had no tests,
  and its gameplay was never verified here. It remains recoverable from
  `main` history (56551c8..dadfb04). The split-contract design is NOT adopted.
- Non-goals / still owed (tracked in #369): policy on direct `deploy: publish`
  commits vs mandatory PR review; where feature work lands from here.
 - Status: Superseded by 2026-12-29 (c) side-by-side + chooser: `/` is a static
   chooser menu (keys 1/2), `/da-engine.html` the hand-authored DA engine,
   `/3d.html` the built artifact (`cmp`-enforced). The maintainer playtests and
   picks; the loser gets pruned and this record finalized. The original
   built-artifact-at-/ decision was unmaintainable against the deploy loop;
   see CURRENT_STATE 2026-12-29 (b) and (c).

## ADR-011 — Garage collection is informational; no unlock locks (2026-12-28)
_(Renumbered from ADR-010 at the v0.2.30 merge: mainline ADR-010 is the built-artifact contract / DA-engine episode record.)_
- SPEC/MASTER_PROMPT define lifetime progress (distance/top-speed/drives,
  task 8.2.2.1) but NO vehicle unlock rules or economy.
- Decision: track "collection" as the set of vehicles actually driven
  (`progress.vehiclesDriven`), shown as a garage badge. Every vehicle
  remains selectable from the start — no locks are invented, because
  fabricated gating would contradict the no-fabricated-specs rule.
- Revisit only if a future SPEC revision defines unlock conditions.


## ADR-012 — Side-by-side deployment split adopted on PR #345 line (2026-12-29)
Supersedes the root-artifact clause of ADR-010. GitHub Pages serves two
builds from one repo: `/` = static chooser menu (`index.html`, #376),
`/da-engine.html` = the hand-authored DA engine (maintained as source,
never build output) and `/3d.html` = the deterministic three.js build. The build writes `dist/drive-america.html`
only; `3d.html` is a committed byte-copy of that artifact, refreshed with
`cp dist/drive-america.html 3d.html` and enforced equal by `tools/verify.mjs`
and CI (`cmp`). Gates on the DA engine are self-containment/parse only —
no byte-equality claim (see CURRENT_STATE "Session 2026-12-29 (b)/(c)").
Converged on this branch at v0.2.33 so PR #345 merges without clobbering
the live chooser/DA deployments; the screenshot harness captures the fresh
`dist/` build. Revisit only via #369's decision on which build owns `/`.
