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
- Trade-off: measured v0.2.21 HTML is 886,734 bytes (866 KiB; 236,808 bytes gzip); see ADR-010. Accepted for offline/GitHub Pages robustness.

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

## ADR-009 — WebGPU is a dev probe; WebGL2 remains the game baseline
- Issue #25 / task 1.2.1.3.1 (distinct from the canvas-texture leaf) adds
  `tools/webgpu-probe.html` and `tools/webgpu-probe.js`. The probe is served
  by the dev server and is not imported by `src/main.js` or the single-file
  game. It runs only with the explicit `?run=1` flag.
- The probe requests an adapter/device, reports adapter info and selected
  limits, queries the preferred canvas format, and submits a one-triangle
  render. Unsupported browsers and probe errors are reported cleanly.
- **Evidence status:** Node helper/shader tests pass (124/124 total suite)
  and the dev server returns the probe page with HTTP 200. No real browser
  or GPU adapter was available in this sandbox, so adapter details, limits,
  canvas format, triangle completion, and a WebGPU go/no-go decision are
  **pending real-browser evidence**. No measurement is invented here.
- **Decision:** keep the existing three.js/WebGL2 renderer as the shipped
  baseline. A future WebGPU renderer prototype requires the measured ADR
  evidence above; detection alone is not validation. Revert the probe/ADR
  commit if it ever affects the shipped artifact or offline gate.

## ADR-010 — Inline three.js bundle feasibility (Issue #27)
- **Measured artifact (v0.2.21):** `npm run measure:bundle -- --json`
  reported `dist/drive-america.html` = **886,734 bytes** (gzip **236,808**),
  inline JavaScript = **868,835 bytes** (gzip **231,338**), and
  `index.html` byte-identical to `dist/drive-america.html`.
- The measurement tool extracts the actual inline script and computes
  UTF-8/gzip sizes; it does not hard-code these values. The historical
  `4053a29` renderer was inspected and also imports `three`, so it is not a
  valid custom-WebGL2 baseline. No custom-renderer size is claimed.
- Feature fit: the shipped game uses instancing, PCF shadows, custom
  materials/shaders, and the optional post chain; the inline bundle supplies
  these without a runtime CDN. Browser load cost remains unmeasured and is
  owed in a real browser (#1/#7).
- **Decision:** keep ADR-002's inline three.js approach for this feature
  set. Revisit only with a real custom-renderer prototype and comparable
  size/load/feature measurements; this task does not replace the renderer.

## ADR-011 — WebHID torque FFB: research complete, no-go for shipped game
- **Research date:** 2026-12-28. Primary sources consulted:
  - [WHATWG WebHID](https://hid.spec.whatwg.org/): device access requires
    explicit user grant; HID output/feature reports can be powerful and
    device-specific, and invalid commands can damage hardware.
  - [Chrome developer documentation](https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/articles/hid/index.md):
    WebHID exposes device-specific input/output/feature reports and uses
    `requestDevice()` / `getDevices()`; it is not a generic torque API.
  - [MDN WebHID API](https://developer.mozilla.org/en-US/docs/Web/API/WebHID_API):
    experimental, limited-availability API; browser compatibility must be
    checked rather than assumed.
  - [W3C Gamepad](https://www.w3.org/TR/gamepad/): haptic actuators expose
    vibration effects such as dual-rumble/trigger-rumble magnitudes, not a
    steering-torque control contract.
- **Decision:** **no-go for shipping torque FFB in the current game.** Keep
  standard Gamepad vibration labelled rumble only (ADR-008). A future
  prototype needs a secure context, explicit user consent, an exact
  vendor/product protocol and report descriptor, bounded safe commands, a
  defined physics torque signal, and real browser/OS/hardware validation.
  No device was tested in this sandbox, so no hardware capability is claimed.
- **Safe diagnostic added:** `tools/webhid-probe.html?run=1` only calls
  `getDevices()` for devices already granted to the origin and summarizes
  metadata/report IDs. It does not request a device, open one, or send an
  output/feature report. The game bundle is unchanged.

## ADR-012 — Field-scoped manufacturer provenance (Issue #38)
- **Primary source (accessed 2026-12-28):** Ford, *2024 Ford Mustang
  technical specification EU*:
  https://media.ford.com/content/dam/fordmedia/Europe/en/2024/01/NewMustang/2024_Ford_Mustang_technical_specification_EU.pdf
- **Scoped entry:** only `muscle-rwd`, now explicitly the 2024 Mustang GT
  fastback manual with the published 3.55 final-drive option. Its id is
  retained so existing saves and unlock rules remain stable. The other seven
  entries remain estimated archetypes; no other vehicle is converted.
- **Source-backed gameplay values:** 1808 kg Ford estimated fastback-manual
  kerbweight (including the published driver/fuel assumptions), 328 kW
  (446 PS, rounded), 540 Nm, six manual ratios 3.237/2.104/1.422/1.000/0.814/
  0.622, 3.55 final drive, 4810 mm length, 1916 mm width without mirrors,
  2719 mm wheelbase, RWD. Ford publishes a 1394–1414 mm fastback height
  range; the game uses the 1394 mm lower bound as a visual-envelope choice.
- **Not claimed as factory data:** weight distribution, redline, idle, wheel
  radius, brake force, grip, drag area, frontal area, and engine sound base
  remain estimated. The kerbweight is used as a game-mass approximation, not
  represented as a dry or weighed vehicle mass.
- **Confidence:** `muscle-rwd` has entry-level confidence 0.9 with
  `confidenceLabel: manufacturer for sourceFields only`; this is not a claim
  that every field is manufacturer-verified. `sourceFields` and
  `estimatedFields` are the authoritative per-field labels. The garage shows
  the source URL and access date as inert text, not a runtime link. No
  manufacturer media or badge assets are copied.

## ADR-013 — Police outcomes are one-shot and re-armable (Issue #36)
- **Decision:** use the pure `src/policeOutcomes.js` state machine for the
  existing pursuit interaction: `idle → pursue → stopped → outcome → cooldown
  → idle`. A close (<8 m), slow (<2.2 m/s) stop must hold for 1.6 s. The first
  completed stop records a warning; later completed stops record tickets.
- **One-shot behavior:** an outcome remains until the player drives off or
  escapes. It cannot be issued repeatedly for the same stop. Driving off or
  escaping starts an 8 s cooldown; after cooldown, a new speeding trigger can
  start another pursuit. Cancelling a stop before the outcome returns to
  pursuit without recording an outcome.
- **Compatibility with existing controls:** the old terminal-only `busted`
  path is replaced for warning/ticket outcomes by `policeRestart`. R still
  restarts the drive after an outcome; driving off is also a valid way to
  clear the outcome and begin cooldown. Police vehicle physics and the existing
  speeding trigger are reused.
- **Persistence:** warning/ticket/outcome counters and `lastOutcome` are
  sanitized and stored in the existing save object (`settings.police`). Active
  pursuit, stop timers, and cooldown remain session-local; no SAVE_VERSION
  bump is needed. HUD text exposes pursuit, pull-over, warning, and ticket
  states. Real-browser scenario validation remains owed.

## ADR-014 — Traffic LOD is an update/population policy (Issue #294)
- **Decision:** add DOM-free `src/trafficLod.js` and use it in the shipped
  traffic loop. Geometry, materials, road routing, and signal rules are
  unchanged. Near vehicles update at 60 Hz with full transform detail; distant
  vehicles accumulate frame time and update at the tier's reduced rate, with
  additional transform-sync throttling at low detail. Catch-up is capped at
  0.2 s to avoid tab-resume jumps.
- **Profiles:** high = 24 population cap / 140 m near / 560 m far / 15 Hz far;
  medium = 16 / 110 m / 440 m / 10 Hz; low = 10 / 80 m / 320 m / 5 Hz. The
  density-scaled budget is `round(cap * (0.25 + 0.75 * density))`, clamped to
  at least one. `auto` uses the measured `appliedQuality` in the game; pure
  callers default to medium.
- **Pool behavior:** the existing mesh pool is a reusable high-water allocation;
  entries beyond the current budget are inactive and hidden, and can be reused
  when quality or density increases. The pure assignment helper selects nearest
  active entities deterministically with id tie-breaking.
- **Validation:** pure tests cover near/far fidelity, density/tier budgets,
  deterministic selection, accumulator cadence, and shipped wiring. Real
  browser frame-rate/pop-in validation remains owed; no performance improvement
  is claimed from policy tests alone.

## Parallel-branch reconciliation (v0.1.3)
Two sessions built from `5a19739` concurrently. Decision: ship the
chunk-streamed three.js line already on `main` (v0.1.2) as the game; keep the
parallel branch's generated full traceability inventory and its tested pure
core (`src/js/`) as library+tests for future migration; drop the duplicate
custom-WebGL2 shell. Rationale: streaming world + districts shipped > finite
world duplicate; nothing tested was deleted (both test suites run in CI).
Consolidation/migration of `src/js` core into the shipped modules is future
work, tracked in TASKS.md (parallel backlog section).
