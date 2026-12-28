// DRIVE AMERICA — world/props.js
// Deterministic roadside object placement per chunk (SPEC §3.2 roadside objects,
// §5.10 environmental objects). Objects are placed off the roadway on a seeded grid
// so placement is deterministic and seam-consistent across chunk boundaries.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.props = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Object types with collision radius (m) and visual scale.
  const TYPES = {
    TREE: { radius: 1.2, scale: 4, color: 0x2f5d2f },
    SIGN: { radius: 0.6, scale: 3, color: 0x8a8f96 },
    BARRIER: { radius: 0.8, scale: 2, color: 0xc9ccd1 },
    BUILDING: { radius: 6, scale: 6, color: 0x6b7280 },
    POLELIGHT: { radius: 0.4, scale: 5, color: 0x4a4f57 },
  };

  // Generate roadside objects for a chunk. Objects are placed on a deterministic
  // jittered grid, excluding positions too close to road centerlines (so they don't
  // sit on the drivable road). Returns [{x, z, type, radius, scale, color}].
  function generateProps(chunk, options) {
    options = options || {};
    const seed = options.seed || 'drive-america';
    const spacing = options.propSpacing || 40;   // grid spacing for prop placement
    const roadClear = options.roadClear || 12;   // min distance from road centerline
    const b = chunk.bounds;
    const size = chunk.size;

    const prng = DA.prng.createPRNG(seed + ':props:' + chunk.cx + ',' + chunk.cz);
    const objs = [];
    const typeKeys = Object.keys(TYPES);

    // Determine road centerlines near this chunk for exclusion testing.
    const roads = chunk.roads;

    function tooCloseToRoad(x, z) {
      for (const r of roads) {
        const c = DA.network.closestOnPolyline(r.points, x, z);
        if (c.dist < roadClear + r.width / 2) return true;
      }
      return false;
    }

    for (let gx = Math.floor(b.minX / spacing); gx * spacing < b.maxX; gx++) {
      for (let gz = Math.floor(b.minZ / spacing); gz * spacing < b.maxZ; gz++) {
        const jx = gx * spacing + prng.range(-spacing * 0.3, spacing * 0.3);
        const jz = gz * spacing + prng.range(-spacing * 0.3, spacing * 0.3);
        if (jx < b.minX || jx > b.maxX || jz < b.minZ || jz > b.maxZ) continue;
        if (tooCloseToRoad(jx, jz)) continue;
        // deterministic type choice, weighted toward trees/signs
        const roll = prng.next();
        const type = roll < 0.5 ? 'TREE' : roll < 0.7 ? 'SIGN' : roll < 0.85 ? 'BARRIER' : roll < 0.95 ? 'POLELIGHT' : 'BUILDING';
        const def = TYPES[type];
        objs.push({
          x: jx, z: jz, type: type,
          radius: def.radius, scale: def.scale, color: def.color,
        });
      }
    }
    return objs;
  }

  return { TYPES: TYPES, generateProps: generateProps };
});
