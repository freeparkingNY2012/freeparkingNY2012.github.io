# Interchange prototype — Issue #11 / WRL-003

## Status: prototyped; shipped-renderer integration deferred

This is a research prototype for task **2.2.2.1**, not a claim that the game has
drivable or grade-separated interchanges. The original WRL-003 requirement stays
open in the traceability catalog. Issue #32 remains the separate renderer,
surface, collision, and navigation implementation task.

## Benefit and compatibility

The intended benefit is a connected curved ramp between an interstate approach
and an arterial at one orthogonal crossing. The prototype is pure JavaScript:
it has no three.js or DOM dependency, so its centerlines, surface queries, and
ribbon geometry can be tested in Node. A later renderer could consume the same
samples for road ribbons, collision segments, and navigation edges.

## Prototype

- Crossing: `(x=720, z=720)`, on the existing 180 m grid with the wider
  interstate lines every 720 m.
- Four cubic centerlines, rotated by quarter turns around the crossing.
- Each ramp has 24 segments (25 samples), a 7 m research ribbon width, and
  endpoints on the existing vertical/horizontal road centerlines.
- `src/interchange.js` provides deterministic generation, polyline distance,
  research-only surface lookup, and indexed ribbon geometry.
- `tests/interchange.test.js` checks determinism, endpoint placement, finite
  geometry, index bounds, expected counts, and surface lookup.
- No elevation, bridge, tunnel, traffic-rule, or full network redesign is
  included. The shipped `surfaceAt`, physics, and renderer are unchanged.

## Measurement

Command (Node 22.22.3 in this sandbox):

```bash
node tools/interchange-benchmark.mjs 120
```

The command performs warm-up followed by 120 timed generations of the complete
four-ramp ribbon geometry. One observed run produced:

| Measurement | Result |
|---|---:|
| Ramps / segments per ramp | 4 / 24 |
| Vertices / triangles / indices | 200 / 192 / 576 |
| Total centerline length | 1168.513808 m |
| Geometry generation min / median | 0.033405 / 0.038414 ms |
| Geometry generation mean / p95 / max | 0.059844 / 0.169070 / 0.492699 ms |

These are **CPU geometry-generation timings for this prototype only**. They are
not a rendered chunk cost, GPU cost, FPS result, or cross-device performance
claim. A full chunk benchmark requires the real renderer and a browser/device
pass; that validation remains owed under #1/#14 and the performance tasks.

## Decision (SPEC §18)

**Defer shipped-renderer/drivable integration.** The pure geometry is small and
deterministic, but integrating it without corresponding collision, surface, and
navigation behavior would violate SPEC §19. Keep #32 ready for that later
implementation; do not mark WRL-003 implemented from this prototype alone.
Revisit with a real browser chunk measurement and a visual/drive pass before
changing the shipped world.

## Validation

- `node --test tests/interchange.test.js` — 3/3 pass.
- Combined `npm test` after this prototype — 63/63 pass.
- `npm run build` and `npm run check` — pass; the research module is not bundled
  into the shipped HTML.
- Browser/visual/manual drive validation — **not performed; owed**.
