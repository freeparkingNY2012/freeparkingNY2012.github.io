// DRIVE AMERICA — world/intersections.js
// Intersection generation (SPEC §3.2 intersection generation, issue #232). Detects
// where road centerlines cross and generates intersection nodes with turning
// geometry. Deterministic and seam-consistent (pure function of position/seed).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.intersections = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Compute the intersection point of two segments (a-b and c-d), if any.
  // Returns {x, z} or null. Robust to near-parallel segments.
  function segmentIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
    const r1x = bx - ax, r1z = bz - az;
    const r2x = dx - cx, r2z = dz - cz;
    const denom = r1x * r2z - r1z * r2x;
    if (Math.abs(denom) < 1e-9) return null; // parallel or coincident
    const t = ((cx - ax) * r2z - (cz - az) * r2x) / denom;
    const u = ((cx - ax) * r1z - (cz - az) * r1x) / denom;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: ax + t * r1x, z: az + t * r1z };
  }

  // Generate intersections for a set of roads. Returns [{x, z, roads:[ids],
  // turningRadius, type}]. Detects crossings between road segments, merges
  // crossings that are very close (same intersection), and assigns turning geometry.
  function generateIntersections(roads, options) {
    options = options || {};
    const mergeDist = options.mergeDist != null ? options.mergeDist : 3.0;
    const turnRadius = options.turnRadius != null ? options.turnRadius : 8.0;

    // Collect all segment crossings.
    const crossings = [];
    for (let i = 0; i < roads.length; i++) {
      const ra = roads[i];
      for (let j = i + 1; j < roads.length; j++) {
        const rb = roads[j];
        const pa = ra.points, pb = rb.points;
        for (let sa = 0; sa < pa.length - 1; sa++) {
          for (let sb = 0; sb < pb.length - 1; sb++) {
            const ip = segmentIntersect(
              pa[sa][0], pa[sa][2], pa[sa + 1][0], pa[sa + 1][2],
              pb[sb][0], pb[sb][2], pb[sb + 1][0], pb[sb + 1][2]
            );
            if (ip) crossings.push({ x: ip.x, z: ip.z, roads: [ra.id, rb.id] });
          }
        }
      }
    }

    // Merge crossings that are very close (same intersection node).
    const merged = [];
    for (const cr of crossings) {
      let placed = false;
      for (const m of merged) {
        if (Math.hypot(cr.x - m.x, cr.z - m.z) < mergeDist) {
          for (const rid of cr.roads) if (m.roads.indexOf(rid) < 0) m.roads.push(rid);
          placed = true;
          break;
        }
      }
      if (!placed) merged.push({ x: cr.x, z: cr.z, roads: cr.roads.slice() });
    }

    // Assign intersection type and turning geometry.
    for (const m of merged) {
      // highway-type intersection if any connecting road is a highway
      m.type = m.roads.some((id) => roads[id] && roads[id].surface.type === 'highway') ? 'highway' : 'standard';
      m.turningRadius = m.type === 'highway' ? turnRadius * 1.5 : turnRadius;
    }
    return merged;
  }

  // Generate intersections for a chunk's roads.
  function generateChunkIntersections(chunk, options) {
    return generateIntersections(chunk.roads, options);
  }

  return { segmentIntersect: segmentIntersect, generateIntersections: generateIntersections, generateChunkIntersections: generateChunkIntersections };
});
