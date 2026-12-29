// DRIVE AMERICA — world/network.js
// Deterministic procedural road network (DEC-002, SPEC §3.2). Produces a connected
// graph of road centerlines built as segments between explicit intersection nodes.
// Provides a spatial-hash index for surface sampling and a node graph for tests.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.network = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Road surface classes. speedLimit is the default (mph) used for rendering/physics.
  const SURFACE = {
    HIGHWAY: { type: 'highway', speedLimit: 70, width: 22, color: 0x3a3f47 },
    ARTERIAL: { type: 'arterial', speedLimit: 45, width: 16, color: 0x40454d },
    LOCAL: { type: 'local', speedLimit: 30, width: 11, color: 0x454a52 },
  };

  // Closest point on a 3D polyline to (px,pz); returns {x,z,dist,t,segment}.
  function closestOnPolyline(points, px, pz) {
    let best = { dist: Infinity };
    for (let i = 0; i < points.length - 1; i++) {
      const ax = points[i][0], az = points[i][2];
      const bx = points[i + 1][0], bz = points[i + 1][2];
      const dx = bx - ax, dz = bz - az;
      const len2 = dx * dx + dz * dz || 1e-9;
      let t = ((px - ax) * dx + (pz - az) * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + dx * t, cz = az + dz * t;
      const d = Math.hypot(px - cx, pz - cz);
      if (d < best.dist) best = { dist: d, x: cx, z: cz, t: t, segment: i };
    }
    return best;
  }

  // Deterministic road network generator.
  // The grid is built as segments between consecutive intersection nodes so that the
  // resulting graph is genuinely connected (adjacent segments share endpoint nodes).
  function generate(prng, options) {
    options = options || {};
    const half = options.half || 2000;
    const spacing = options.spacing || 500;
    const roads = [];
    const nodes = [];            // {id, x, z, roads:[]}
    const nodeMap = new Map();   // key -> node
    let roadId = 0;

    function nodeKey(x, z) { return x.toFixed(1) + ',' + z.toFixed(1); }
    function registerNode(x, z, roadId) {
      const k = nodeKey(x, z);
      let n = nodeMap.get(k);
      if (!n) { n = { id: nodes.length, x: x, z: z, roads: [] }; nodes.push(n); nodeMap.set(k, n); }
      n.roads.push(roadId);
      return n;
    }

    // Build grid intersection nodes: a lattice of points spaced `spacing` apart.
    const linesX = [], linesZ = [];
    for (let g = -half; g <= half + 1e-6; g += spacing) linesX.push(g);
    for (let g = -half; g <= half + 1e-6; g += spacing) linesZ.push(g);

    // addRoad between two points; registers endpoints as shared nodes.
    function addRoad(ax, az, bx, bz, surface, ctrl) {
      const points = [];
      if (ctrl) {
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const u = 1 - t;
          const x = u * u * ax + 2 * u * t * ctrl[0] + t * t * bx;
          const z = u * u * az + 2 * u * t * ctrl[1] + t * t * bz;
          points.push([x, 0, z]);
        }
      } else {
        points.push([ax, 0, az], [bx, 0, bz]);
      }
      const r = { id: roadId++, points: points, surface: surface, width: surface.width, speedLimit: surface.speedLimit };
      roads.push(r);
      registerNode(ax, az, r.id);
      registerNode(bx, bz, r.id);
      return r;
    }

    // 1) Connected grid lattice: vertical + horizontal arterial segments between
    //    adjacent intersection nodes. Every segment shares endpoints with neighbors.
    for (let i = 0; i < linesX.length; i++) {
      const gx = linesX[i];
      for (let j = 0; j < linesZ.length - 1; j++) {
        addRoad(gx, linesZ[j], gx, linesZ[j + 1], SURFACE.ARTERIAL);
      }
    }
    for (let j = 0; j < linesZ.length; j++) {
      const gz = linesZ[j];
      for (let i = 0; i < linesX.length - 1; i++) {
        addRoad(linesX[i], gz, linesX[i + 1], gz, SURFACE.ARTERIAL);
      }
    }

    // 2) Perimeter highway ring along the outermost grid lines.
    const hx0 = linesX[0], hxN = linesX[linesX.length - 1];
    const hz0 = linesZ[0], hzN = linesZ[linesZ.length - 1];
    addRoad(hx0, hz0, hxN, hz0, SURFACE.HIGHWAY);
    addRoad(hx0, hzN, hxN, hzN, SURFACE.HIGHWAY);
    addRoad(hx0, hz0, hx0, hzN, SURFACE.HIGHWAY);
    addRoad(hxN, hz0, hxN, hzN, SURFACE.HIGHWAY);

    // 3) Curved avenues + local stubs attached to existing intersection nodes
    //    so they remain part of the connected graph.
    const nodeList = nodes.slice();
    function pickPair() {
      let a = nodeList[Math.floor(prng.next() * nodeList.length)];
      let b = nodeList[Math.floor(prng.next() * nodeList.length)];
      let guard = 0;
      while (b === a && guard++ < 20) b = nodeList[Math.floor(prng.next() * nodeList.length)];
      return [a, b];
    }
    for (let i = 0; i < 3; i++) {
      const [a, b] = pickPair();
      const surface = prng.chance(0.4) ? SURFACE.ARTERIAL : SURFACE.LOCAL;
      addRoad(a.x, a.z, b.x, b.z, surface, [prng.range(a.x, b.x), prng.range(a.z, b.z)]);
    }
    for (let i = 0; i < 6; i++) {
      const [a, b] = pickPair();
      addRoad(a.x, a.z, b.x, b.z, SURFACE.LOCAL);
    }

    // Build a spatial hash index over roads for fast sampling.
    const cell = options.cell || 250;
    const index = new Map();
    function hashCell(cx, cz) { return cx + ',' + cz; }
    for (const r of roads) {
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
      for (const p of r.points) {
        if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
        if (p[2] < minz) minz = p[2]; if (p[2] > maxz) maxz = p[2];
      }
      for (let cx = Math.floor(minx / cell); cx <= Math.floor(maxx / cell); cx++) {
        for (let cz = Math.floor(minz / cell); cz <= Math.floor(maxz / cell); cz++) {
          const k = hashCell(cx, cz);
          if (!index.has(k)) index.set(k, []);
          index.get(k).push(r.id);
        }
      }
    }

    return {
      half: half,
      spacing: spacing,
      roads: roads,
      nodes: nodes,
      nodeMap: nodeMap,
      index: index,
      cell: cell,
      closestOnPolyline: closestOnPolyline,
    };
  }

  // Position-based road generation for a region. Deterministic and seam-consistent:
  // the grid roads are a pure function of position, and seeded avenues are derived
  // from (seed, index), so any two chunks deriving the same road produce identical
  // centerline geometry. This is the foundation for chunk streaming (SPEC §3.2).
  function roadsInRegion(prng, options, minX, minZ, maxX, maxZ) {
    options = options || {};
    const half = options.half || 2000;
    const spacing = options.spacing || 500;
    const roads = [];
    let roadId = 0;

    function addRoad(ax, az, bx, bz, surface, ctrl) {
      const points = [];
      if (ctrl) {
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const u = 1 - t;
          const x = u * u * ax + 2 * u * t * ctrl[0] + t * t * bx;
          const z = u * u * az + 2 * u * t * ctrl[1] + t * t * bz;
          points.push([x, 0, z]);
        }
      } else {
        points.push([ax, 0, az], [bx, 0, bz]);
      }
      roads.push({ id: roadId++, points: points, surface: surface, width: surface.width, speedLimit: surface.speedLimit });
      return roads[roads.length - 1];
    }

    // Interior grid roads. Grid lines are at -half + k*spacing (k = 0..2*hi),
    // matching network.generate so chunk roads and the full network share the
    // same centerlines (seam-consistent; otherwise a car placed on a generate
    // road would be off-road relative to the chunk roads used for sampling).
    const hi = Math.round(half / spacing);
    const kLo = Math.max(0, Math.ceil((minX + half) / spacing));
    const kHi = Math.min(2 * hi, Math.floor((maxX + half) / spacing));
    for (let k = kLo; k <= kHi; k++) {
      const x = -half + k * spacing;
      const isPerimeter = (k === 0 || k === 2 * hi);
      addRoad(x, minZ, x, maxZ, isPerimeter ? SURFACE.HIGHWAY : SURFACE.ARTERIAL);
    }
    const mLo = Math.max(0, Math.ceil((minZ + half) / spacing));
    const mHi = Math.min(2 * hi, Math.floor((maxZ + half) / spacing));
    for (let m = mLo; m <= mHi; m++) {
      const z = -half + m * spacing;
      const isPerimeter = (m === 0 || m === 2 * hi);
      addRoad(minX, z, maxX, z, isPerimeter ? SURFACE.HIGHWAY : SURFACE.ARTERIAL);
    }

    // Seeded avenues: deterministic per-index curves. Include those overlapping the region.
    const avenueCount = options.avenueCount != null ? options.avenueCount : 24;
    for (let k = 0; k < avenueCount; k++) {
      const ap = DA.prng.createPRNG((options.seed || 'drive-america') + ':avenue:' + k);
      const ax = ap.range(-half, half), az = ap.range(-half, half);
      const bx = ap.range(-half, half), bz = ap.range(-half, half);
      // bounding box overlap test
      if (Math.max(ax, bx) < minX || Math.min(ax, bx) > maxX ||
          Math.max(az, bz) < minZ || Math.min(az, bz) > maxZ) continue;
      const surface = ap.chance(0.4) ? SURFACE.ARTERIAL : SURFACE.LOCAL;
      addRoad(ax, az, bx, bz, surface, [ap.range(ax, bx), ap.range(az, bz)]);
    }
    return roads;
  }

  return { SURFACE: SURFACE, generate: generate, roadsInRegion: roadsInRegion, closestOnPolyline: closestOnPolyline };
});
