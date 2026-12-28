# DRIVE AMERICA — COMPATIBILITY MATRIX

Capability = what the game detects at runtime and how it degrades.
SPEC §15/§14: detect, fall back, never misreport.

## Runtime detection (implemented)
- Context order: `webgl2` → `webgl` → `experimental-webgl` → fatal screen.
- Same GLSL ES 1.00 shaders run on both APIs (no WebGL2-only features).
- Menu displays detected API, GPU renderer string, max texture size.
- Quality presets independent of API: pixel-ratio cap 1/1.5/2, terrain
  49²/97²/129² grids, fog density scaled — Low tier targets integrated GPUs.

## Browser matrix (status at v0.1.0)

| Browser | Engine | WebGL2 path | WebGL1 path | Status |
|---|---|---|---|---|
| Chrome / Edge | Blink/ANGLE | expected ✅ | expected ✅ | ⏳ pending real-browser pass (task 11.4.1) |
| Firefox | Gecko | expected ✅ | expected ✅ | ⏳ pending (11.4.2) |
| Safari | WebKit | expected ✅ (mature since 15) | expected ✅ | ⏳ pending (11.4.3) |
| Mobile Safari/Chrome | WebKit/Blink | expected, Low tier advised | — | ⏳ pending; touch controls implemented |

Verification method for pending rows: open published page → confirm no
console errors, drive 60 s, cycle cameras, night + rain presets, record
FPS (HUD readout) in this file. The sandbox has no browser, so v0.1.0 was
verified headlessly (fake-GL smoke test) — see TEST_PLAN.md.

## Hardware tiers (SPEC §14 targets)

| Tier | Example class | Preset | Targets |
|---|---|---|---|
| Low | integrated/older laptop, phone | Low (DPR 1, 49² terrain) | ≥30 fps |
| Medium | typical laptop/iGPU | Medium (DPR ≤1.5, 97²) | ≥45 fps |
| High | discrete GPU | High (DPR ≤2, 129²) | ≥60 fps |

## Platform-limited items (honest reporting)
- Force feedback: no standard web API → deferred, not faked.
- Gamepad haptics: partial via Gamepad API where supported (future).
- WebGL absent entirely: game refuses to start with an explanation
  (no fake 2D fallback claimed).
