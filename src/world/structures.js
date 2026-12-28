// DRIVE AMERICA — world/structures.js
// Interchanges, bridges, and tunnels (SPEC §3.2, issue #234). Generates deterministic
// structure geometry: highway interchange ramps at highway crossings, bridge decks
// over terrain gaps, and tunnel segments through high terrain. Seam-consistent (pure
// function of position/seed).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.structures = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    interchangeSpacing: 800,   // min distance between interchanges on a highway
    bridgeMinSpan: 40,          // min length for a bridge
    tunnelMaxGrade: 0.45,       // max slope (rise/run) before a tunnel is placed
  };

  // Generate interchanges where highways cross other roads. An interchange connects
  // a highway with a crossing road via ramp geometry. Returns
  // [{x, z, roads:[ids], ramps:[[x,z],[x,z]]}].
  function generateInterchanges(roads, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    const highways = roads.filter((r) => r.surface.type === 'highway');
    const interchanges = [];
    const seed = options.seed || 'drive-america';

    // Find crossings between each highway and every other road (highway or arterial).
    for (const ra of highways) {
      for (const rb of roads) {
        if (rb.id === ra.id) continue;
        const ip = findCrossing(ra, rb);
        if (!ip) continue;
        // deterministic placement check (avoid clustering)
        const prng = DA.prng.createPRNG(seed + ':interchange:' + ra.id + '-' + rb.id);
        if (prng.next() < 0.5) continue; // not every crossing gets an interchange
        interchanges.push({
          x: ip.x, z: ip.z,
          roads: [ra.id, rb.id],
          // ramp endpoints: offset around the crossing
          ramps: [
            [ip.x + prng.range(-20, 20), ip.z + prng.range(-20, 20)],
            [ip.x + prng.range(-20, 20), ip.z + prng.range(-20, 20)],
          ],
          type: 'interchange',
        });
      }
    }
    return interchanges;
  }

  // Find the crossing point of two polylines (highway centerlines).
  function findCrossing(ra, rb) {
    const pa = ra.points, pb = rb.points;
    for (let sa = 0; sa < pa.length - 1; sa++) {
      for (let sb = 0; sb < pb.length - 1; sb++) {
        const ip = DA.intersections.segmentIntersect(
          pa[sa][0], pa[sa][2], pa[sa + 1][0], pa[sa + 1][2],
          pb[sb][0], pb[sb][2], pb[sb + 1][0], pb[sb + 1][2]
        );
        if (ip) return ip;
      }
    }
    return null;
  }

  // Determine bridge vs tunnel placement along a road based on terrain vs road
  // elevation. Given a road polyline (with y elevation) and a terrain height
  // function, classify segments. A bridge is a segment where the terrain drops
  // away below the road (road elevated over a gap); a tunnel is a segment with a
  // steep grade climbing through terrain. Returns [{type, points, ...}].
  function classifyStructures(road, terrainHeight, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    const points = road.points;
    const structures = [];

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const ha = terrainHeight(a[0], a[2]);
      const hb = terrainHeight(b[0], b[2]);
      const roadYa = a[1], roadYb = b[1];
      const grade = Math.abs(hb - ha) / Math.max(dist, 1);
      // terrain below the road (positive = road elevated over terrain)
      const belowA = roadYa - ha;
      const belowB = roadYb - hb;
      const avgBelow = (belowA + belowB) / 2;

      if (avgBelow > 25 && dist > p.bridgeMinSpan) {
        structures.push({ type: 'bridge', points: [a, b], span: dist });
      } else if (grade > p.tunnelMaxGrade && dist > 10) {
        structures.push({ type: 'tunnel', points: [a, b], grade: grade });
      }
    }
    return structures;
  }

  // Generate all structures for a chunk: interchanges + bridge/tunnel classifications.
  function generateChunkStructures(chunk, terrainHeight, options) {
    const opts = Object.assign({}, options || {});
    opts.seed = opts.seed || 'drive-america';
    const interchanges = generateInterchanges(chunk.roads, opts);
    const structures = [];
    for (const r of chunk.roads) {
      const segs = classifyStructures(r, terrainHeight, opts);
      for (const s of segs) structures.push(Object.assign({ roadId: r.id }, s));
    }
    return { interchanges: interchanges, structures: structures };
  }

  return {
    DEFAULTS: DEFAULTS,
    generateInterchanges: generateInterchanges,
    findCrossing: findCrossing,
    classifyStructures: classifyStructures,
    generateChunkStructures: generateChunkStructures,
  };
});
