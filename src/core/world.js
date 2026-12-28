/*
 * core/world.js — deterministic procedural world generation.
 *
 * Produces a reproducible American public-road environment from a seed:
 *  - A primary winding road (centerline samples with elevation).
 *  - Cross-street stubs at intervals (intersections).
 *  - Roadside objects (trees, rocks, bushes, buildings, signs, lamps).
 *  - A shared terrain-height sampler so road, objects and renderer agree.
 *
 * Implemented requirement groups (see REQUIREMENTS.md): WRL-GEN-*,
 * WRL-ENV-*, WRL-TRA-* (partial). Real-world road replication is an
 * explicitly separate, deferred optional mode per SPEC 3.2.
 *
 * Pure data + math. No DOM. Deterministic for a given seed.
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});
  const { clamp, lerp } = DA.math;

  function generateWorld(rawSeed, opts) {
    opts = opts || {};
    const seedNum = DA.rng.hashStringToSeed(String(rawSeed));
    const rng = DA.rng.createRng(seedNum ^ 0x9e3779b9);
    const length = opts.length || 4200;     // meters of primary road
    const ds = opts.ds || 2;                // centerline sample spacing
    const halfWidth = (opts.laneWidth || 3.6) * (opts.lanes || 2); // half road width
    const steps = Math.floor(length / ds);

    const curvNoise = DA.noise.makeNoise1D(seedNum ^ 0x1111);
    const elevNoise = DA.noise.makeNoise1D(seedNum ^ 0x2222);
    const elevBig = DA.noise.makeNoise1D(seedNum ^ 0x3333);
    const terrNoise = DA.noise.makeNoise2D(seedNum ^ 0x4444);

    // Shared terrain height (meters) — deterministic for any (x,z).
    function sampleTerrain(x, z) {
      const base = DA.noise.fbm2D(terrNoise, x * 0.0025, z * 0.0025, 4, 2.0, 0.5);
      const detail = DA.noise.fbm2D(terrNoise, x * 0.02 + 50, z * 0.02 + 50, 3, 2.0, 0.5);
      return base * 22 + detail * 2.2;
    }

    // ---- Primary road centerline ----
    const points = [];
    let x = 0, z = 0, theta = 0, s = 0;
    // lateral offset of the road so we don't always start at origin-ish terrain
    // (purely cosmetic; generation is still deterministic)
    const startX = DA.noise.fbm1D(curvNoise, 0.0) * 0 + 0;
    x = startX;
    for (let i = 0; i <= steps; i++) {
      const curvature = DA.noise.fbm1D(curvNoise, s * 0.0016, 4, 2.0, 0.5) * 0.0042;
      const rollHill = DA.noise.fbm1D(elevBig, s * 0.00035, 3, 2.0, 0.5) * 26;
      const bump = DA.noise.fbm1D(elevNoise, s * 0.004, 3, 2.0, 0.5) * 2.4;
      const y = clamp(rollHill + bump, -40, 80);
      points.push({
        s, x, y, z, theta, curvature,
        // local frame on the XZ plane (y up)
        tx: Math.cos(theta), tz: Math.sin(theta),
        nx: -Math.sin(theta), nz: Math.cos(theta),
      });
      theta += curvature * ds;
      x += Math.cos(theta) * ds;
      z += Math.sin(theta) * ds;
      s += ds;
    }

    function edgesAt(p) {
      return {
        lx: p.x + p.nx * halfWidth,
        lz: p.z + p.nz * halfWidth,
        rx: p.x - p.nx * halfWidth,
        rz: p.z - p.nz * halfWidth,
      };
    }

    // ---- Cross streets / intersections ----
    const crossRoads = [];
    const intersectionSpacing = 520;
    for (let d = intersectionSpacing; d < length - 80; d += intersectionSpacing) {
      const idx = Math.floor(d / ds);
      const p = points[idx];
      if (!p) continue;
      const crHalf = 60;
      // perpendicular heading
      const perp = p.theta + Math.PI / 2;
      const cx = Math.cos(perp), cz = Math.sin(perp);
      crossRoads.push({
        cx: p.x, cz: p.z, cy: p.y,
        tx: cx, tz: cz, nx: -Math.sin(perp), nz: Math.cos(perp),
        halfLen: crHalf, halfWidth: halfWidth * 0.9, angle: perp,
      });
    }

    // ---- Roadside objects ----
    const objects = [];
    const types = ['tree', 'tree', 'tree', 'rock', 'bush', 'building', 'sign', 'lamp'];
    for (let i = 4; i < steps; i += 1) {
      if (!rng.chance(0.16)) continue;
      const p = points[i];
      const side = rng.chance(0.5) ? 1 : -1;
      const off = halfWidth + rng.range(7, 46);
      const ox = p.x + p.nx * side * off;
      const oz = p.z + p.nz * side * off;
      const oy = sampleTerrain(ox, oz);
      let type = rng.pick(types);
      // bias trees near rural, buildings occasionally near intersections
      const distFromInt = Math.abs((Math.round(p.s / intersectionSpacing) * intersectionSpacing) - p.s);
      if (distFromInt < 60 && rng.chance(0.5)) type = 'building';
      let scale = 1, height = 1;
      if (type === 'tree') { scale = rng.range(0.7, 1.6); height = 8 * scale; }
      else if (type === 'building') { scale = rng.range(0.8, 2.2); height = rng.range(6, 22); }
      else if (type === 'rock') { scale = rng.range(0.4, 1.3); height = 1.5 * scale; }
      else if (type === 'bush') { scale = rng.range(0.6, 1.4); height = 1.2 * scale; }
      else if (type === 'lamp') { height = 7; }
      else if (type === 'sign') { height = 3.2; }
      objects.push({
        type, x: ox, y: oy, z: oz,
        rot: rng.range(0, Math.PI * 2),
        scale, height,
        shade: rng.range(0.7, 1.0),
      });
    }

    const spawnIdx = 8;
    const sp = points[spawnIdx];
    const world = {
      seed: String(rawSeed),
      seedNum,
      length, ds, halfWidth, lanes: opts.lanes || 2, laneWidth: opts.laneWidth || 3.6,
      points, edgesAt, crossRoads, objects, sampleTerrain,
      bounds: computeBounds(points),
      spawn: { x: sp.x, y: sp.y, z: sp.z, heading: sp.theta },
    };
    return world;
  }

  function computeBounds(points) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
    }
    return { minX, maxX, minZ, maxZ };
  }

  // Find the nearest centerline sample to a world position (for snap / off-road check).
  function nearestPoint(world, x, z) {
    const pts = world.points;
    let best = 0, bestD = Infinity;
    // uniform scan is fine for a few thousand points in tests; renderer caches.
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i].x - x, dz = pts[i].z - z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, point: pts[best], dist: Math.sqrt(bestD) };
  }

  const api = { generateWorld, nearestPoint, computeBounds };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.world = api;
})(typeof window !== 'undefined' ? window : globalThis);
