# Drive America — Compatibility Matrix

Honest status: verified in sandbox = Node build/tests/standalone gate.
Browser rows are *targets with expected behaviour*, not fabricated test runs;
real-browser validation is owed (see TEST_PLAN.md "Manual browser pass").

| Area | Requirement | Behaviour / fallback |
|---|---|---|
| WebGL | WebGL2 + three r188 (bundled) | No WebGL ⇒ explanatory `#nogl` screen, no crash-blank page. WebGL1-only devices unsupported in v0.1.0 |
| Browser (target) | Current Chrome/Edge/Firefox/Safari w/ WebGL2 | Full game; `powerPreference: high-performance` |
| HTML file | Runs from `file://` or any static host / GitHub Pages | No modules/fetch of siblings ⇒ works from `file://`; localStorage may be in-memory-only there (handled) |
| Audio | WebAudio (`AudioContext`) | Absent/blocked ⇒ silent game, no crash. Starts on user gesture (Enter/Drive) |
| Gamepad | `navigator.getGamepads`, vibrationActuator optional | Absent ⇒ keyboard/touch. `dual-rumble`/`trigger-rumble` only where supported — **not** torque FFB (ADR-008) |
| WebHID torque FFB | Experimental desktop Chromium target; secure context + user-granted device + known-safe device protocol | **Research only; no shipped adapter.** Conditional exact-device prototype per ADR-010; no Firefox/Safari/Android or unverified-wheel claim |
| Touch | Pointer events + touch buttons | Buttons shown when touch detected; responsive HUD |
| Storage | localStorage | Unavailable/private mode ⇒ defaults each load, try/catch guarded |
| DPR/scale | `devicePixelRatio` clamped by quality tier (≤2) | Auto tier adapts from measured frame times |
| Network | **None required** | Explicitly zero: no CDN, fonts, fetch, analytics (gate-checked) |
| WASM | **None** | Gate-checked (`\.wasm` absent from shipped file) |
| Hardware tiers | high/medium/low/auto | Pixel ratio, shadows, fog far, vegetation/building density, traffic count |

Device detection used: maxTouchPoints/`ontouchstart`, DPR, connected gamepads,
WebGL renderer string (boot screen). No UA-sniffing claims beyond that.
