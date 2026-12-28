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

## ADR-005 — Vehicle archetypes and per-field provenance
- SPEC §4.1 forbids presenting invented data as verified. The original five
  catalogue entries remain stylised archetypes with `confidence: 0.35`, labelled
  in-game ("Stylised archetype — not verified factory data").
- Issue #38 adds one Ford Mustang GT Fastback (2026) record backed by Ford's
  published technical specifications. Its `confidence: 1` is valid only with
  `sourceUrl`, `specSource`, `sourceFields`, and `confidenceByField`; unsourced
  handling/gameplay fields remain `0.35`. The garage displays the source and
  distinguishes sourced fields from estimates. Issue #40 adds pickup, classic
  muscle, and wagon archetypes with the same estimated `0.35` labelling and
  procedural body variants; it does not upgrade their provenance. No
  manufacturer media or trademarks are redistributed.

## ADR-006 — localStorage v2 save with migration
- Versioned schema, tested migration, garbage-safe clamping. No cookies/backend.

## ADR-007 — Measured auto-quality, honest benchmark
- Auto mode adapts tiers from rolling measured frame times vs target FPS.
- Benchmark renders the *live scene* N times and reports real ms/FPS/calls.
  No fabricated numbers anywhere (MASTER_PROMPT §7).

## ADR-008 — Rumble ≠ force feedback
- The standard browser Gamepad API offers optional vibration actuators, not a
  continuous steering-torque command. We expose rumble only and never relabel it
  as torque FFB (SPEC §8).
- WebHID research (#45 / ADR-010) found a conditional device-specific prototype
  path, not a universal browser torque API. No WebHID adapter is shipped until
  exact-device protocol and hardware evidence exists.

## ADR-012 — Interchange ramps prototyped, renderer integration deferred
- **Task / requirement:** Issue #11, 2.2.2.1, WRL-003 (SPEC §18).
- **Benefit:** curved, connected ramp geometry at one interstate/arterial
  crossing; the pure samples can later feed rendering, collision, and routing.
- **Compatibility and complexity:** `src/interchange.js` is DOM/three-free and
  deterministic, but the shipped grid renderer has no interchange collision or
  navigation path. Grade separation and full network redesign are non-goals.
- **Measurement:** `node tools/interchange-benchmark.mjs 120` measured pure
  geometry generation (200 vertices, 192 triangles; median 0.038414 ms in the
  recorded Node 22.22.3 run). This is not rendered chunk cost or FPS evidence.
- **Decision:** defer shipped-renderer/drivable integration. Keep #32 separate
  and require real browser chunk/visual/drive validation before implementation.
  WRL-003 remains open; see `INTERCHANGE_PROTOTYPE.md`.
- Status: Prototyped; integration Deferred.

## ADR-010 — WebHID torque FFB is conditional, not a generic platform capability
- **Task / requirement:** Issue #45, 12.1.1.1, INP/PHY.
- **Evidence:** the standard Gamepad haptic interface defines rumble effects, not
  steering torque. WebHID exposes device-defined reports but requires a secure
  context, explicit user permission, and a device-specific protocol. The fetched
  MDN compatibility data lists desktop Chromium support and no Firefox/Safari or
  Android support for the inspected entries.
- **Decision:** conditional go only for a future exact-device research prototype;
  no-go for a universal or shipping adapter now. Require descriptor/protocol
  review, bounded serialized writes, fail-to-zero lifecycle, OS-driver conflict
  handling, and observed hardware behavior before implementation.
- **Current deliverable:** documentation only. Existing gamepad rumble remains
  explicitly not FFB. No wheel compatibility or hardware test is claimed.
- **Status:** Research complete, pending PR review; implementation remains
  gated by hardware evidence. See `WEBHID_FFB_RESEARCH.md`.

## ADR-011 — Finite pure World connectors are not the shipped world (Issue #32)
- **Task / requirement:** Issue #32, 3.2.1.6, WRL-003.
- **Evidence:** the retained `src/js/world.js` is a finite World with an
  elliptical highway ring (`rx=1030`, `rz=890`), arterial lines at ±200/±600/
  ±1000 m, and its own terrain/graph. The shipped `src/main.js` is an infinite
  180 m grid with 720 m highway lines, different terrain and chunk functions,
  and grid-adjacent traffic routing. The existing at-grade ramps in
  `src/interchanges.js` are a separate shipped feature.
- **Decision:** do not import the finite World into, replace, or overlay its
  ellipse/connectors on the shipped infinite grid as part of #32. Preserve the
  infinite grid as the shipped game world and the finite World as retained
  library/test code. A wholesale replacement would discard the shipped layout;
  an overlay would create competing roads, surface/height ambiguity, chunk
  seams, prop-placement conflicts, and routes that violate the grid router's
  adjacent-node contract.
- **Consequence:** #32 is not complete. The pure connector geometry, graph
  chains, BFS connectivity, and shared pure-World `surfaceAt` tests remain
  valid, but they do not prove shipped rendering, driving, or routing. The
  existing at-grade highway ramps must not be relabelled as the elliptical
  ring/arterial connectors.
- **Future implementation gate:** choose one canonical layout through a new,
  separately scoped architecture task: either an explicit finite-World mode
  with complete renderer/traffic migration, or a redesigned infinite-grid
  ring/arterial network. That task must define chunk ownership and road
  elevation/surface ownership, preserve or migrate the infinite grid, extend
  graph routing to curved edges, and pass `npm run verify` plus a real-browser
  ring↔arterial drive. No such mode or network redesign is silently included
  here.
- **Status:** Accepted; shipped connector integration remains blocked pending
  that canonical-layout decision. See `ARCHITECTURE.md` and `NEXT_TASK.md`.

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
