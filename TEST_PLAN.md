# DRIVE AMERICA — TEST PLAN

Verification layers, strongest first. A requirement counts as *Implemented*
only with functioning behavior + a test (SPEC §19) — toggles/placeholders
do not count.

## L1 — Node logic tests (headless, run in sandbox)
Location: ad-hoc scripts; formalize into `tools/` as they stabilize.
- **World determinism**: same seed → identical centerline (byte-equal points);
  different seed → different. ✅ v0.1.0
- **Physics**: full-throttle acceleration (Mustang-class 0→114 mph/10 s),
  braking distance sanity, steering yaw response, reverse gear engagement,
  wet-grip slide increase, no NaN/Inf in state after mixed inputs. ✅ v0.1.0
- **Geometry audit**: all meshes (road/props/sky/shadow/8 cars) finite
  positions/normals/colors, indices < vertex count, road normals +Y. ✅ v0.1.0

## L2 — Headless full-game smoke test (fake DOM + fake WebGL Proxy)
Boots the real `main.js` wiring: module load → menu build → attract frames →
Drive click → 600 frames throttle (expect ~114 mph, gear 5) → steering →
Escape pause → resume → localStorage save present. ✅ v0.1.0 (caught 2 real
bugs during development: unscoped `lightsOn`, empty-select weather crash).

## L3 — Syntax/static gates
- `node --check` every module. ✅ v0.1.0
- Build reproducibility: `node build.js` → single `index.html`, no external refs. ✅

## L4 — Real-browser verification (pending, task 11.4 / 12.1.1)
Sandbox has no browser; this layer runs on the published page:
- Shader compile on ANGLE (D3D11), Metal, OpenGL paths; WebGL1 fallback path
  (force by disabling WebGL2 in prefs).
- FPS at Low/Medium/High on integrated GPU; HUD readout documented.
- Full loop: menu → drive → cameras → night → rain → pause → save/continue.
- Mobile viewport + touch pedals.
Record per-browser results in COMPATIBILITY_MATRIX.md.

## L5 — Regression discipline
Every release increment reruns L1–L3 and re-checks affected L4 rows.
Known weak spot to watch: rain steering over-rotation (tire tuning task
4.2.3.3.1) — re-run L1 grip test after tuning.

## Acceptance mapping
`REQUIREMENT_TRACEABILITY.md` links each requirement ID → task → code →
test layer → status (Proposed/Researched/Prototyped/Implemented/Validated/
Deferred/platform-limited/Rejected per SPEC §19).
