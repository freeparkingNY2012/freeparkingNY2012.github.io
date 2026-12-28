# DRIVE AMERICA — NEXT TASK

Exact next actionable atomic task(s) after v0.1.0. Pick the first unblocked one; do not start
blocked work (AGENT_PROTOCOL §8). Full backlog: TASKS.md. Live claims: GitHub Issues.

## Next ready tasks (independency order)
1. **3.6.1.1 — Chunk-streaming seam implementation**: split world generation behind the sampler
   API into loadable chunks (3×3 active area) with deterministic regeneration. Depends on 3.2–3.5 (done v1).
2. **6.1.2.1 — Graph routing for traffic**: replace route-loop following with edge-to-edge routing
   on the validated road graph (A*/Dijkstra over nodes), keeping loop routes as special cases.
   Depends on 3.2.x (done), 6.1.1.x (done).
3. **7.1.2.1 — Manufacturer-source validation for one vehicle** (raise one roster entry from
   `estimated` to `manufacturer` with cited source in ASSET_MANIFEST/vehicle record). Independent.
4. **1.2.1.3 — WebGPU capability probe prototype**: detect `navigator.gpu`, adapter limits, and
   record a go/no-go note in DECISIONS.md. Independent research; blocks nothing on the spine.
5. **5.11.1.1 — FXAA/TAA evaluation spike**: measure aliasing vs cost at render scales; record
   decision. Depends on 5.1.x (done).

## Blocked / needs-decision
- 13.x WebHID torque-FFB research: needs device/permission reality-check on target hardware
  before any implementation claim. Research-only until then.
- Baked GI (VIS lightmap items): needs the streaming design (3.6.x) first — procedural worlds
  change under baked data; do not bake before streaming exists.

## Standing rules
- Implement exactly one leaf's scope; run its validation; update traceability + this file + Issue.
- Never declare the project finished; after each increment, cut/extend the release and continue.
