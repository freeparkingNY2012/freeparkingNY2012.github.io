# DRIVE AMERICA — RELEASE NOTES

**Status:** Active. Per MASTER_PROMPT §19, AGENT_PROTOCOL §10.

Versioning: `vMAJOR.MINOR.PATCH` (MINOR = meaningful runnable increment).

## v0.2.0 — First drivable open-world build

- One self-contained `index.html` (140 KB): no WASM, no external requests,
  no backend. Serves directly from GitHub Pages.
- Procedural world from a seed: noise terrain + infinite street grid with
  arterials + scenic highway; road/collision/query derived from one graph.
- Bicycle-model vehicle physics (friction circles, load transfer, torque
  curve, 6–8 speed automatics), headless-validated at 120 Hz fixed step.
- WebGL2 renderer: PBR-lite lighting, PCF shadows, MSAA + ACES post,
  procedural sky, fog, cached chunk tiles, merged static world mesh.
- Five vehicles (estimated specs), garage, 6 experience presets, 4
  simulation-depth profiles, adaptive auto-quality, synthesized audio,
  localStorage saves, touch controls, pause menu with live settings.

**Test evidence:** 8/8 determinism · 11/11 physics · 18/18 packaging ·
17/17 self-contained · 7/7 no-WASM · 11/11 headless smoke.

**Known limitations:** traffic/police AI, weather gameplay, skid marks and
snow/rain visuals incomplete; renderer pending real-GPU validation; no
WebGL1 fallback; damage model cosmetic only; Pages deploy verified at release.

## v0.1.0 — Bootstrap & headless core (planned)
- Full documentation scaffold (SPEC, traceability, architecture, decisions,
  compatibility, tasks, test plan, quality gates, asset manifest).
- Deterministic PRNG + noise core.
- Math, input, storage, game-loop scaffolding.
- Node validation harness: self-contained, no-WASM, determinism, physics.
- **Known limitations:** No rendering yet; world/vehicle physics validated
  headlessly only.

## v0.2.0 — First drivable build (planned)
- WebGL2 forward renderer + PBR-lite.
- Procedural road network + terrain + one vehicle.
- Keyboard driving, chase camera, HUD.

## v0.3.0 — Game flow (planned)
- Boot/menu/garage/vehicle-select/pause.
- UI presets, simulation-depth config, save/load.

## v0.4.0 — World life (planned)
- Vegetation, traffic, weather visuals, procedural audio.

## v0.5.0+ — Optimization (planned)
- Benchmark + adaptive quality, culling/LOD pass, more vehicles.

*(Releases are increments, not completion. The roadmap remains active.)*
