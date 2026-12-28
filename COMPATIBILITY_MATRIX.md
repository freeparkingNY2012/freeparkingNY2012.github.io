# Compatibility Matrix

Status key: **Unknown** = not yet measured. Nothing in this matrix is claimed as supported until a capability probe or test records it.

| Capability | Chrome/Edge | Firefox | Safari | Mobile | Probe task |
|---|---|---|---|---|---|
| Standalone HTML (no network) | Expected; verified by checker only | Unknown | Unknown | Unknown | 1.1.1 (artifact) |
| WebGL2 | Unknown | Unknown | Unknown | Unknown | 1.4.2 |
| WebGPU | Unknown | Unknown | Unknown | Unknown | 1.4.2 |
| Gamepad API | Unknown | Unknown | Unknown | Unknown | 6.x |
| WebHID (steering wheels) | Unknown | Not expected | Not expected | Unknown | 6.x |
| Touch input | Unknown | Unknown | Unknown | Unknown | 6.x |
| Device orientation | Unknown | Unknown | Unknown | Unknown | 6.x |
| localStorage / IndexedDB | Unknown | Unknown | Unknown | Unknown | 7.x |
| Force feedback (torque) | Not established | Not established | Not established | Not established | see SPEC §6.14 |

Rumble (gamepad vibration) and steering-wheel torque force feedback are distinct capabilities and must never be reported as the same thing.
