# DRIVE AMERICA — COMPATIBILITY & CAPABILITY MATRIX

Honest support record. "Supported" means implemented **and** validated at the stated level;
anything else is a fallback or a documented limitation. Update when evidence changes.

## Rendering APIs

| Capability | Requirement | Baseline fallback | v0.1.0 status |
|---|---|---|---|
| WebGL2 (required) | VIS renderer core | — (unsupported-browser screen with explanation) | Implemented; detected at boot (`navigator.gpu`-style probe via `webgl2` context) |
| WebGPU | SPEC §5.12 research | WebGL2 path | Not implemented — prototype task 1.2.1.3; never claimed |
| Instanced rendering | OPT-… GPU instancing | per-mesh draws | Implemented (trees/buildings/lights/barriers/signs) |
| Shadow maps (PCF) | VIS soft shadows | quality preset "off" | Implemented, single directional cascade, quality-scaled |
| Float render targets / HDR pipeline | SPEC §5.8 | LDR + in-shader ACES tonemap | Platform-limited by design in v0.x; HDR pipeline is a tracked research item |
| Texture compression (BC/ASTC/ETC2) | OPT §7.6 | procedural canvas-free shader detail (no textures shipped) | N/A until textured assets exist; recorded, not claimed |
| Variable-rate shading, FSR/XeSS/NIS, neural upscalers | SPEC §5.6/§7.16 | render-scale settings + adaptive resolution | Not implemented; render scale is the honest v0.x equivalent |

## Browsers (validation targets — update with real test evidence only)

| Browser/engine | WebGL2 | Gamepad API | WebAudio | localStorage | Notes |
|---|---|---|---|---|---|
| Chrome/Edge (Chromium) | expected | expected | expected | expected | Primary validation target; record versions here as tested |
| Firefox | expected | expected | expected | expected | WebGL2 widely available; validate before claiming |
| Safari (WebKit) | WebGL2 available in modern versions | varies | expected | expected | Must validate; shader compile differences possible |
| Mobile Safari/Chrome | varies by GPU | n/a (touch controls) | expected | expected | Touch layout implemented; perf tier Low recommended |

Rule: a cell is only marked tested after an actual run is recorded in RELEASE_NOTES/Issue.
Blank/expected ≠ claimed.

## Input devices

| Device class | Support | Honest limits |
|---|---|---|
| Keyboard | Implemented, remappable | — |
| Gamepad (standard mapping) | Implemented: axes/buttons, dead zones, curves, profiles | Browser-dependent mapping quirks possible |
| Touchscreen | Implemented overlay controls | Layout scales; no multi-touch wheel/pedal pedals beyond buttons |
| Steering wheel / pedals / shifters | Read as gamepad axes/buttons where the OS/API exposes them | Browser visibility varies by device/driver |
| **True torque force feedback** | **Not available via standard Gamepad API** | `vibrationActuator` gives rumble only — UI labels it "rumble", never "FFB". WebHID torque FFB is research task 13.x in TASKS.md (permission-gated, device-dependent) |
| Load-cell pedals / direct-drive wheels | Not claimed | Same WebHID research track |

## Performance exposure

| Signal | Availability | v0.1.0 handling |
|---|---|---|
| Frame time / FPS | universal (our loop) | Measured; benchmark reports median/p95 |
| GPU time | not exposed by WebGL2 | Reported as "not exposed by this browser/API" — never fabricated |
| JS heap (performance.memory) | Chromium-only | Shown when present, hidden otherwise |
| CPU cores (`hardwareConcurrency`) | broadly available | Used only as a hint for quality suggestion, recorded as such |
| DPR / screen size | universal | Render scale accounts for it; capped for stability |

## Persistence & platform

| Feature | Status |
|---|---|
| localStorage save (settings/input/vehicle/world/benchmark) | Implemented, versioned, migration-tested |
| GitHub Pages static hosting | Implemented via branch publishing from `main` (ADR-006) |
| Offline play (file:// or saved page) | Works from the single HTML file; localStorage may be restricted per-browser on file:// — game still runs with in-memory defaults |
| Network dependency at runtime | None (verified by `tools/check-standalone.mjs`) |
| WASM at runtime | None (verified by checker + CI) |
