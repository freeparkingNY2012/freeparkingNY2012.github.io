# Drive America — Known Limitations and Deferred Work

Registry for Issue #335 / task 8.2.3.1. Updated through v0.2.27 on
2026-12-28. This file records limitations honestly; it does not claim that a
deferred feature or a manual validation has been completed. The canonical
requirement inventory remains `REQUIREMENT_TRACEABILITY.md` and `SPEC.md`.

## Deferred, platform-limited, partial, or rejected

| ID | Status | Rationale and current boundary | Revisit evidence / reference |
|---|---|---|---|
| SYS-007 | Prototyped; evidence pending | WebGL2/three.js is shipped. WebGPU is only a dev probe; no browser adapter/device/triangle result or renderer go/no-go is claimed. A comparable custom-renderer and browser load-cost measurement is also absent. | ADR-009/ADR-010; #25/#27; real-browser WebGPU and load measurements |
| SYS-008 | Platform constraint | WebGL2 is required. WebGL1-only devices are unsupported; the explanatory no-WebGL screen is the fallback, not a WebGL1 renderer. | `COMPATIBILITY_MATRIX.md`; real-browser capability pass |
| SAV-001 | Platform constraint | `localStorage` can be unavailable or memory-only for `file://`/private contexts. The save layer falls back safely, but persistence across reloads is not guaranteed there. | `COMPATIBILITY_MATRIX.md`; browser storage test |
| WRL-003 | Deferred / reconciled | Tunnels are deferred until a ridge-crossing design exists. #32's nearest-node ring/arterial connectors belong to the retained unshipped `src/js/world.js` graph; shipped #11 already provides curved highway ramps. Do not present the parallel graph as shipped. | #32/#234; a separate migration/design decision and ridge-crossing plan |
| WRL-007 | Implemented in shipped line; validation owed | Geometry lane markings for straight roads and ramps, roadside highway barriers, and deterministic procedural speed/warning signs are shipped in `src/roadDetails.js` + the shipped chunk renderer. The issue’s unshipped `src/render/road_details.js` schema is not claimed as wired. Browser placement/orientation/seam/culling and FPS validation remains owed. | #270; browser sign inventory and distance-culling pass |
| WRL-011 | Implemented with approximation | Intersection turning-conflict priority uses a dominant-axis approximation inside the box, not a complete general right-of-way solver. | ADR/task #35 remainder; manual intersection observation #1/#14 |
| VEH-001 | Partial provenance | Seven roster entries remain estimated archetypes. The single Mustang GT record is sourced only for its documented fields; unsupported handling values and other vehicles are not manufacturer-verified. | ADR-012; #38; per-field manufacturer sources for any future conversion |
| VEH-003 | Partial presentation | The cockpit is one coherent shell, not a distinct interior for every vehicle model. | `CURRENT_STATE.md`; per-vehicle interior design and browser visual pass |
| VEH-009 | Partial | Dirt tint/roughness and impact derate exist, but damage visuals/failures are incomplete; mechanical failures are not modelled. | `REQUIREMENT_TRACEABILITY.md` VEH-009/PHY-012; damage visual and failure-model tasks |
| PHY-009 | Proxy model | Brake fade, tyre temperature/wear, and coolant derate are gameplay proxies, not a finite-element thermal model. | `REQUIREMENT_TRACEABILITY.md` PHY-009; measured thermal validation if fidelity is raised |
| PHY-012 | Partial | Impact damage derates grip/power, but mechanical failures and reliability modelling are not implemented. | `REQUIREMENT_TRACEABILITY.md` PHY-012; failure-model specification and tests |
| VIS-007 | Deferred | SSAO/GI, reflection probes, and volumetrics remain evaluation work under SPEC §18; no shipped implementation is claimed. | `REQUIREMENT_TRACEABILITY.md` VIS-007; per-technique prototype and measurements |
| VIS-008 | Prototype / incomplete | The post chain is vignette/grain with optional FXAA, default off. Bloom, SMAA, and TAA are not shipped; real-browser visual/FPS impact remains unmeasured. | ADR/postfx records; #42 and browser benchmark/screenshot evidence |
| OPT-007 | Deferred | Shader/texture streaming budgets are not yet evaluated; `renderer.info` profiling is available but is not a budget validation. | `REQUIREMENT_TRACEABILITY.md` OPT-007; phase 10 measurement task |
| INP-004 | Platform-limited | Wheel/pedal/shifter adapters depend on browser/vendor APIs. No generic steering-wheel or pedal adapter is shipped. | ADR-008/ADR-011; vendor protocol and hardware evidence |
| INP-005 | Rejected for current shipment | Gamepad vibration is rumble only. WebHID research is a no-go for shipping torque FFB without a vendor-specific protocol, consent, safe bounded commands, and hardware/browser validation. | ADR-008/ADR-011; #45; future hardware-safety plan |

## Validation evidence still owed

These are **not** claims that the underlying feature is missing. They are
completed or prototyped features whose real-world evidence has not been
recorded in this sandbox:

- **SYS-004 / SYS-009 / general #1–#7, #14:** real-browser boot, console,
  driving, visuals, GitHub Pages load, and input checks.
- **SYS-007 / #25 / #27:** WebGPU adapter/device/limits/format/triangle result
  and a real custom-renderer/browser load-cost comparison.
- **AUD-003 / #43:** manual listening for engine/tyre/wind/impact sounds,
  spatialization, and smoothed camera transitions, including click checks.
- **INP-002 / INP-003 / INP-006 / #4 / #6:** physical gamepad, touch, and
  calibration/remapping checks.
- **VEH-001 / #38:** garage display of the Ford source URL/access date and
  sourced-versus-estimated labels; no whole-roster validation is claimed.
- **WRL-012 / #36:** speeding, close/slow stop, one-shot warning/ticket,
  drive-off/cooldown/re-pursuit, and R restart scenario.
- **WRL-013 / #294:** traffic LOD pool budget, distant update behavior, pop-in,
  and actual browser FPS under high/medium/low and density changes.
- **WRL-007 / #270:** geometry marking alignment, sign/barrier placement and road-facing orientation, bridge-height placement, chunk-seam behavior, distance culling, and actual browser FPS in a real browser pass.
- **WRL-003 / #1:** curved ramps and bridge decks in a real drive/visual pass.
- **PERF-001–003 / #8 / #9 / #14:** benchmark/overlay correlation, auto-tier
  behavior, and low-end browser performance.

## Parallel-line boundary

`src/js/`, `src/core/`, `src/render/`, `src/ui/`, `src/vehicle/`, `src/world/`,
`src/audio/`, and `src/input/` are retained unshipped parallel-line modules.
Their schemas and tests do not substitute for the shipped `src/*.js` game or
its single-file bundle. Consolidation requires a separate migration decision;
#32 must not be used to claim that the retained graph is live gameplay.

## Registry maintenance

When a limitation changes, update this file and `REQUIREMENT_TRACEABILITY.md`
together. The `tests/limitations.test.js` cross-check requires the registry's
IDs to exist in traceability and requires the registry to be referenced from
traceability. Browser/device evidence must be recorded only after it is
actually observed.
