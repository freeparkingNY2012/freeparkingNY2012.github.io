# DRIVE AMERICA — COMPATIBILITY MATRIX

Browser, API, renderer, device, and feature support. Entries marked
**Detected at runtime** are probed by the game on startup; fallbacks are
documented for each. No capability is assumed universal (MASTER_PROMPT §3.7).

## 1. Browsers and rendering APIs

| Platform | WebGL2 | WebGPU | Web Audio | Canvas 2D | localStorage | IndexedDB | Gamepad API |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chrome (desktop/Android) | Required | Optional enhancement (probed; falls back to WebGL2) | Yes | Yes | Yes | Yes | Yes |
| Firefox (desktop/Android) | Required | Optional enhancement (probed; falls back to WebGL2) | Yes | Yes | Yes | Yes | Yes |
| Edge (desktop) | Required | Optional enhancement (probed; falls back to WebGL2) | Yes | Yes | Yes | Yes | Yes |
| Safari (macOS/iOS) | Required | Not assumed; falls back to WebGL2 | Yes | Yes | Yes | Yes (iOS private mode may limit) | Yes (limited on iOS) |

**Rule:** WebGL2 is the baseline. If WebGL2 is unavailable, the game shows an
unsupported-browser screen. WebGPU is never required.

## 2. Web API capability matrix

| Capability | Status | Fallback / notes |
| --- | --- | --- |
| WebGL2 context | Required | Unsupported-browser message |
| WebGPU context | Optional | Probed; WebGL2 remains the renderer unless a WebGPU backend is implemented later |
| WebGL extensions (anisotropic, float render targets, VAO, UBO, instancing) | Probed per-feature | Feature-level fallbacks in the renderer |
| Web Audio API | Required for audio | Audio gracefully disabled if unavailable |
| Gamepad API | Standard gamepads supported | Keyboard/touch always available |
| WebHID (steering wheels, pedals, load-cell pedals) | Probed behind user permission | Optional; requires user gesture; documented as non-universal |
| Pointer Lock | Probed | Optional; camera control without it |
| localStorage / IndexedDB | Probed | Save fallback to in-memory with a user notice |
| SharedArrayBuffer | Not required | Single-threaded architecture; no COOP/COEP dependency |
| Web Workers | Available but not required | Main-thread architecture; workers optional for future streaming work |
| WASM | **Prohibited** in the shipped game (SYS-0002) | Never loaded or referenced |
| Remote scripts/styles/assets | **Prohibited** (SYS-0003) | Artifact validator enforces |

## 3. Input devices

| Device | Support | Notes |
| --- | --- | --- |
| Keyboard | Full | Default input; remappable |
| Mouse | Full | Menus, camera, optional steering |
| Standard gamepad | Full | Axis mapping, dead zones, profiles |
| Touchscreen | Full | On-screen controls; responsive layouts |
| Steering wheel (Gamepad API) | Best effort | Many wheels appear as gamepads; axis mapping with calibration |
| Steering wheel (WebHID direct) | Optional | Requires permission; documented limitation |
| Pedals / load-cell pedals | Optional | WebHID where supported; otherwise gamepad axes |
| H-pattern / sequential shifters | Optional | Gamepad/keyboard emulation fallback |
| Handbrake | Full | Keyboard/gamepad/touch mapping |

**Force feedback policy:** Gamepad rumble is treated as a separate capability
from steering torque feedback. True torque FFB requires hardware/browser
support that is not universal; the strongest honest implementation is
implemented behind detection, with limitations documented (MASTER_PROMPT §3.7,
§13).

## 4. Hardware tiers

Quality tiers are selectable and auto-benchmarkable (PERF requirements).
Adaptation axes: resolution/render scale, shadow distance and resolution,
reflection quality, lighting quality, ambient occlusion, volumetrics,
particle density, vegetation density, geometry LOD, traffic density, distant
simulation fidelity, post-processing. No effect is assumed present on all
devices (SPEC §14).

## 5. Hosting

| Target | Support | Notes |
| --- | --- | --- |
| GitHub Pages (static) | Required | Single-file artifact; no server dependencies |
| file:// local opening | Best effort | WebGL and some storage features can be limited under file://; a local static server is recommended |
| Backend / network | Prohibited | No remote calls at runtime |

## 6. Verification

Capability detection code (`src/render/gl.js` capability probe) implements the
probes above. The matrix is updated whenever a new platform or API path is
validated; measurements recorded in `DECISIONS.md`.
