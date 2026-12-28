# Drive America — Compatibility Matrix

Honest status: verified in sandbox = Node build/tests/standalone gate.
Browser rows are *targets with expected behaviour*, not fabricated test runs;
real-browser validation is owed (see TEST_PLAN.md "Manual browser pass").

| Area | Requirement | Behaviour / fallback |
|---|---|---|
| WebGL | WebGL2 + three r188 (bundled) | No WebGL ⇒ explanatory `#nogl` screen, no crash-blank page. WebGL1-only devices unsupported in v0.1.0 |
| WebGPU (dev probe only) | `navigator.gpu`, adapter/device, canvas format | Opt-in `tools/webgpu-probe.html?run=1`; unsupported/error is reported cleanly. Game remains WebGL2; no renderer migration or support claim without browser evidence (ADR-009) |
| Browser (target) | Current Chrome/Edge/Firefox/Safari w/ WebGL2 | Full game; `powerPreference: high-performance` |
| HTML file | Runs from `file://` or any static host / GitHub Pages | No modules/fetch of siblings ⇒ works from `file://`; localStorage may be in-memory-only there (handled) |
| Audio | WebAudio (`AudioContext`) | Absent/blocked ⇒ silent game, no crash. Starts on user gesture (Enter/Drive) |
| Gamepad | `navigator.getGamepads`, vibrationActuator optional | Absent ⇒ keyboard/touch. Rumble only — **not** torque FFB (ADR-008) |
| WebHID / torque FFB | Research only; no shipped torque commands | Read-only `tools/webhid-probe.html?run=1` inspects already-granted metadata. No device picker/output reports; no-go without vendor protocol and hardware evidence (ADR-011) |
| Touch | Pointer events + touch buttons | Buttons shown when touch detected; responsive HUD |
| Storage | localStorage | Unavailable/private mode ⇒ defaults each load, try/catch guarded |
| DPR/scale | `devicePixelRatio` clamped by quality tier (≤2) | Auto tier adapts from measured frame times |
| Police outcomes | Deterministic interaction state + saved counters | Warning/ticket once per stop; drive-off/escape starts cooldown; R restart retained (ADR-013) |
| Traffic LOD | Distance + quality/density policy | Near 60 Hz/full detail; far reduced cadence and transform sync; tier-capped reusable pool (ADR-014) |
| Road details | Geometry markings, deterministic signs/barriers + distance culling | Straight/ramp marking geometry, seeded speed/warning boards/posts, and roadside highway barriers are chunk-owned; ownership, geometry, and quality ranges are tested in Node. Browser visual/culling/FPS smoke pass owed (#270) |
| Network | **None required** | Explicitly zero: no CDN, fonts, fetch, analytics (gate-checked) |
| WASM | **None** | Gate-checked (`\.wasm` absent from shipped file) |
| Hardware tiers | high/medium/low/auto | Pixel ratio, shadows, fog far, vegetation/building density, traffic count |

Device detection used: maxTouchPoints/`ontouchstart`, DPR, connected gamepads,
WebGL renderer string (boot screen). No UA-sniffing claims beyond that.
