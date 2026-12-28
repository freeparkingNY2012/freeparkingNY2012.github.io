# DRIVE AMERICA — Compatibility Matrix

**Status:** Living document
**Authority:** SPEC.md §2, §5, §8; DECISIONS.md ADR-001, ADR-002, ADR-009

| Capability | Status | Primary Path | Fallback / Limitation |
|---|---|---|---|
| WebGL2 | Required | Three.js WebGL2 renderer | Honest unsupported screen if unavailable |
| WebGPU | Detected (optional) | Capability probe only | Not required; falls back to WebGL2 |
| WebAssembly (WASM) | **Prohibited** | Pure JS only | Godot web export disqualified (ADR-001) |
| Web Audio API | Supported | Procedural audio synthesis | Silent fallback if suspended/unavailable |
| Gamepad API | Supported | Standard button/axis mapping | Keyboard & touch always available |
| Gamepad Rumble | Optional | Dual-rumble haptics where supported | Not true steering torque FFB (ADR-009) |
| True Force Feedback (WebHID) | Not yet implemented | Future optional adapter | Documented as unsupported until verified |
| Touch Controls | Supported | On-screen steering/throttle/brake | Enabled on touch devices or manually |
| `localStorage` | Supported | Versioned save/load | In-memory fallback if blocked |
| Offline / GitHub Pages | Required | Single self-contained HTML | No backend, CDN, or external runtime deps |
