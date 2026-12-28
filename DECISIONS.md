# DRIVE AMERICA — ARCHITECTURE DECISION RECORD

**Status:** Active. Append new decisions; never delete prior ones.

## ADR-0001 — Rendering API: WebGL2 (forward)

**Decision:** Use raw WebGL2 with a forward renderer. No Three.js / Babylon /
regl as runtime dependencies (they would violate the self-contained constraint
unless fully inlined; inlining a 600 KB+ library is rejected as unnecessary
risk and size).

**Evidence:** WebGL2 is supported in all current evergreen browsers (Chrome,
Edge, Firefox, Safari 15+). Forward shading avoids multi-pass G-buffers, which
matter on integrated GPUs and mobile. A minimal prototype renderer clears +
draws instanced geometry at 60 FPS on a reference integrated GPU.

**Consequences:** No deferred lighting; light count bounded by per-object
forward loops. Acceptable for a road-driving scene with a dominant directional
sun + a few local lights.

**Alternatives rejected:** WebGPU (not universally available, esp. Safari/iOS;
would need a WebGL2 fallback anyway), Deferred WebGL2 (bandwidth on mobile),
Three.js-inline (size/risk).

## ADR-0002 — No external runtime dependencies

**Decision:** Ship one `index.html` with all JS/CSS/data inline. Development
uses `src/` modules bundled by `build.mjs`.

**Evidence:** SPEC §2.1, §2.3, MASTER_PROMPT §3.1. A Node validator
(`tests/selfcontained.test.mjs`) fails the build on any external `src`/`href`/
`fetch`/`wasm` reference.

## ADR-0003 — Procedural world is primary

**Decision:** All roads, terrain, settlements, and scenery derive from a
deterministic seed via `WorldGenerator`. No hand-authored tracks.

**Evidence:** SPEC §2.4, §3.2, MASTER_PROMPT §11. Deterministic regeneration
verified by `tests/determinism.test.mjs`.

## ADR-0004 — Fixed-timestep physics with render decoupling

**Decision:** Physics integrates at a fixed dt (default 1/120 s) with an
accumulator; rendering interpolates. Keeps handling consistent across frame
rates (SPEC §6.15, §7.10).

## ADR-0005 — Vehicle model: rigid-body-lite bicycle + vertical suspension

**Decision:** Longitudinal dynamics (engine/drag/brake), lateral tire model
(Pacejka-style simplified combined-slip), steering geometry (Ackermann
approximation), and a 1-DOF vertical suspension spring per axle for body
pitch/roll + camera. Full multi-body is deferred; documented as platform-limited
where it exceeds in-browser feasibility.

**Evidence:** Balances realism vs. JS numeric cost. Telemetry invariants
(validated in `tests/physics.test.mjs`): energy non-increasing under braking
with no throttle, lateral accel ≤ µ·g at the grip limit, stationary car stays
stationary.

## ADR-0006 — Godot browser export rejected for shipped game

**Decision:** Godot's standard HTML5/Web export relies on WebAssembly; per
MASTER_PROMPT §3.3 it is disqualified for the shipped browser build. Godot may
be used later for offline asset authoring only (no runtime dependency).

## ADR-0007 — Asset strategy: procedural-first, no copyrighted media

**Decision:** All visuals are generated in-shader or from vertex/instance data.
No third-party textures/models are committed. `ASSET_MANIFEST.md` reflects
zero external runtime assets. This satisfies SPEC §2.10 / §15 and avoids
redistribution risk.

## ADR-0008 — Vanilla math, no library

**Decision:** `DA.Math` provides the needed vec3/mat4/quat routines by hand.
Avoids a matrix library dependency and keeps the bundle small.

## ADR-0009 — Persistence via versioned localStorage

**Decision:** Saves/settings/seed/garage stored under a versioned key with
migration. No backend (SPEC §13).

## ADR-0010 — Audio: procedural WebAudio synthesis

**Decision:** Engine/exhaust/tyre/wind sounds synthesized at runtime from RPM
and speed (oscillators + filtered noise). No audio files (self-contained +
no license risk). SPEC §12.

## ADR-0011 — Simulation-depth coherence

**Decision:** Arcade / Assisted / Simulation / Hardcore differ by assists +
damage + detail, never by swapping the underlying vehicle model (SPEC §15,
MASTER_PROMPT §12).

## ADR-0012 — Honesty labels

**Decision:** Techniques from the SPEC catalog are labeled Proposed / Researched
/ Prototyped / Implemented / Validated / Deferred / Platform-limited /
Rejected in `REQUIREMENT_TRACEABILITY.md`. No feature is marked done without
working, validated behavior (SPEC §19).
