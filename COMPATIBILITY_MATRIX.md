# DRIVE AMERICA — COMPATIBILITY MATRIX

| Feature / API | Chrome / Edge | Firefox | Safari | Fallback Strategy |
|---|---|---|---|---|
| WebGL2 (`webgl2`) | Supported | Supported | Supported | Clear fallback message / Canvas 2D diagnostics |
| WebGPU (`navigator.gpu`) | Supported (HW dependent) | Partial / Flagged | Partial | Detected; WebGL2 is default baseline renderer |
| Web Audio API | Supported | Supported | Supported (gesture unlock) | Safe silent mode if unavailable or locked |
| Gamepad API | Supported | Supported | Supported | Keyboard & touch controls always available |
| WebHID (Direct-Drive / FFB) | Supported (Chromium) | Unsupported | Unsupported | Documented limitation; rumble != steering torque |
| `localStorage` | Supported | Supported | Supported | In-memory fallback if storage blocked |
| `requestAnimationFrame` | Supported | Supported | Supported | Standard browser loop |
| Pointer Lock / Fullscreen | Supported | Supported | Supported | Optional enhancement only |
