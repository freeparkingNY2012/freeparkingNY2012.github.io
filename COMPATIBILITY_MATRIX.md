# DRIVE AMERICA — COMPATIBILITY MATRIX

**Status:** Active. Updated as capabilities are probed at runtime.

## 1. Browser / API support (target: evergreen + GitHub Pages)

| Capability | Chrome/Edge | Firefox | Safari (macOS) | Safari (iOS) | Notes |
|------------|-------------|---------|----------------|--------------|-------|
| WebGL2 | ✅ | ✅ | ✅ (15+) | ✅ (15+) | Baseline renderer |
| WebGL1 fallback | ✅ | ✅ | ✅ | ✅ | Degraded mode (no instancing) |
| WebAudio | ✅ | ✅ | ✅ | ✅ | Procedural audio |
| Gamepad API | ✅ | ✅ | ⚠️ | ⚠️ | Desktop-first |
| WebHID (wheels) | ✅ (flag) | ❌ | ❌ | ❌ | True FFB not broadly available |
| Pointer/touch | ✅ | ✅ | ✅ | ✅ | Mobile controls |
| localStorage | ✅ | ✅ | ✅ | ✅ | Saves |
| requestAnimationFrame | ✅ | ✅ | ✅ | ✅ | Loop |
| Float render targets | ✅ | ✅ | ✅ | ⚠️ | Post FX quality |
| Instanced drawing | ✅ | ✅ | ✅ | ✅ | Vegetation/roads |

## 2. Renderer capability ladder (adaptive quality)

| Tier | Triggers | Shadow | Post | Vegetation | Render scale |
|------|----------|--------|------|------------|--------------|
| Low | integrated GPU / mobile | off | minimal | low | 0.6–0.75 |
| Medium | mid GPU | 1k, near | FXAA + fog + bloom | med | 0.85 |
| High | dedicated GPU | 2k cascade | full | high | 1.0 |
| Ultra | benchmark passes | 4k cascade | full + extras | max | 1.0–1.25 |

## 3. Force-feedback reality

| Device | Browser path | Honest status |
|--------|--------------|---------------|
| Keyboard | keydown/up | Full (digital) |
| Gamepad | Gamepad API | Axes + rumble (`gamepad.vibrationActuator`) |
| Steering wheel | WebHID (Chromium) | Torque possible on supported devices; NOT universal |
| Wheel rumble vs torque | — | Rumble ≠ steering torque; UI distinguishes them |

True torque-based FFB is **platform-limited** (SPEC §3.7, §6.14). We implement
the strongest honest path (WebHID where present) and clearly document limits.

## 4. Feature support flags (runtime-probed)

The renderer exposes `DA.Render.capabilities` so UI can hide unsupported
toggles. Examples:
- `floatBlending` (post quality)
- `instancing` (WebGL2 always true; WebGL1 false → slower path)
- `maxTextureSize`
- `webgl2` (false → WebGL1 fallback)

## 5. Prohibited at runtime (enforced by tests)

- WebAssembly / `.wasm`
- External `<script src>`, `<link href>`, `fetch()` to network
- Remote fonts, textures, audio files
- Backend / web socket services
