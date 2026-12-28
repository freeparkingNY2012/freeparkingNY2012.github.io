# DRIVE AMERICA — DECISION RECORD

Architecture Decision Records (ADR). Newest first. Each decision states the
options considered, the choice, and the evidence. Requirement IDs refer to
`REQUIREMENTS.md`.

---

## ADR-001 — Ship NO WASM; evaluate Godot first, then reject its web export

**Status:** Accepted (2026-12-28). **Governs:** SYS-*, PERF-*.
**Mandate (MASTER_PROMPT §5 / SPEC §1):** evaluate Godot first; reject any
browser export that requires WASM; no runtime engine downloads; the game must
be ONE self-contained HTML file with no network dependencies.

### Options considered
1. **Godot 4 HTML5 export.** Godot is a mature open-source engine and the
   natural first candidate. However, its web platform export serves a
   `.pck` data file plus a JavaScript glue layer that **instantiates a
   WebAssembly module** (`godot.wasm`) — the engine core is compiled to
   WASM. That violates the hard constraints twice over:
   - "NO WASM in shipped game" (SPEC §1, MASTER_PROMPT §5).
   - "Single standalone HTML file; no external runtime assets" — the export
     is multiple files (html + js + wasm + pck) that cannot be inlined into
     one artifact without the WASM module itself.
   → **Rejected for the web target.** (Godot remains a valid choice for a
   future native build; that is out of scope for this repo.)
2. **Unity / Unreal web exports.** Both rely on WASM for the player runtime
   in-browser, plus heavy multi-file payloads and runtime downloads.
   → **Rejected** (same WASM veto).
3. **Custom WebGL2/WebGL1 renderer in plain JavaScript.** Zero engine
   runtime, inlines into one HTML file, deterministic procedural world,
   full control over physics/AI. Cost: we own the renderer.
   → **Chosen.**

### Decision
Build the game on a hand-written WebGL renderer (WebGL2 preferred, WebGL1
fallback, identical GLSL ES 1.00 shaders) with all JS/CSS/data inlined by
`build.js` into a single `index.html` (~125 KB at v0.1.0). No WASM anywhere
in the shipped artifact. This satisfies: single-file delivery, no backend,
no external assets, GitHub Pages hosting, offline-after-load play.

### Consequences
- We must maintain our own math/physics/AI (acceptable: bicycle-model
  dynamics + procedural generation are well-understood and Node-testable).
- Capability tiers are handled by quality presets (pixel-ratio caps,
  terrain density, fog distance) rather than engine scalability settings.
- Future shadow mapping / instancing must be re-implemented in raw GL;
  design keeps draw calls low enough (≤ ~60/frame) that this stays viable.

---

## ADR-002 — Renderer: WebGL2 → WebGL1 fallback, one shader set

**Status:** Accepted. **Governs:** VIS-*, OPT-*, PERF-*.
Try `webgl2`, then `webgl`, then `experimental-webgl`. Shaders are GLSL ES
1.00, which compiles under both. No VAOs, no instancing (WebGL1-safe).
MSAA via the context `antialias` attribute. If no context exists, the game
shows an honest platform-limitation screen (SYS validation requirement)
instead of a blank page.

## ADR-003 — Physics: planar bicycle model, fixed-substep, DOM-free core

**Status:** Accepted. **Governs:** PHY-*.
Kinematic bicycle longitudinal/lateral model with Pacejka-style saturating
tire forces (linear region + load-based caps), engine torque curve,
geometric gear ratios, ABS/TCS/stability assists, vertical spring
suspension. Fixed 240 Hz internal substeps for determinism (SPEC §6.15).
The core (`src/core/`) has no DOM/WebGL dependencies and is unit-tested in
Node — physics correctness is verified headlessly, not by eyeballing.

## ADR-004 — World: seeded procedural generation, streamable-friendly

**Status:** Accepted. **Governs:** WRL-*.
mulberry32 RNG + value-noise FBM. A primary centerline (curvature + elevation
noise), perpendicular cross streets, roadside placement, and a shared
`sampleTerrain` function used by physics, placement, and the renderer so all
three agree. Same seed ⇒ identical world (verified by test). Real-world
road replication is a separate, deferred optional mode (SPEC §3.2).

## ADR-005 — Vehicles: real-car templates, honestly labeled specs

**Status:** Accepted. **Governs:** VEH-*.
Catalog vehicles use plausible public-spec parameters, every entry flagged
`verified:false` until a source is recorded (SPEC §4.1/§6.15). The UI shows
"∼ estimated specs". Meshes are parametric (class-aware proportions), built
from primitives — no third-party models, no licensing exposure.

## ADR-006 — Art/audio: 100% procedural, zero external assets

**Status:** Accepted. **Governs:** VIS-*, AUD-*, SYS asset provenance.
All geometry is generated from code; all audio is synthesized with WebAudio
(engine/wind/skid/horn). No downloads, no uncleared redistribution risk.
Music/radio features requiring licensed tracks are deferred, not faked.

## ADR-007 — Persistence: localStorage saves, advisory GitHub workflow

**Status:** Accepted. **Governs:** SYS-*.
Save = JSON in localStorage (seed, vehicle, pose, time, weather, odometer).
GitHub Issues are the claim/task record per AGENT_PROTOCOL; claims are
advisory. Releases attach the built `index.html` artifact.
