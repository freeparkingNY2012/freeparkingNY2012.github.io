# DRIVE AMERICA — COMPATIBILITY MATRIX

| Capability / API | Primary Path | Fallback Path | Browser Reality / Notes |
|---|---|---|---|
| Rendering | WebGL2 Forward Renderer | Canvas2D 3D-Projection Fallback | WebGPU probed for future backend; WebGL2 broadly supported across desktop & mobile. |
| WebAssembly (WASM) | **PROHIBITED** | Pure JavaScript | Hard constraint (`SPEC.md` Section 2.2). |
| Native SIMD (AVX/AVX2/AVX-512/NEON) | Not exposed in JS | Scalar / TypedArray math | Ordinary browser JS cannot invoke native CPU intrinsics. |
| Audio | Web Audio API procedural synthesis | Silent no-op | Unlocked on first user gesture per browser autoplay policy. |
| Keyboard Input | DOM KeyboardEvent | N/A | Always available on desktop. |
| Gamepad / Controller | Standard Gamepad API | Keyboard / Touch | Axis mapping, deadzones, and sensitivity curves configurable. |
| Touchscreen Controls | Pointer/Touch Events | Keyboard / Gamepad | On-screen steering/pedals enabled automatically on touch devices or via toggle. |
| Steering Wheel FFB | WebHID investigation (future adapter) | Standard Gamepad + Rumble distinction | True torque-based force feedback is **not** available via standard Gamepad API. Rumble is distinct from steering torque. |
| Persistence | `localStorage` versioned JSON | In-memory defaults | Safe fallback when storage quota or privacy mode blocks persistence. |
| Hosting | Static GitHub Pages / local `file://` | N/A | Single self-contained HTML file requires no server. |
