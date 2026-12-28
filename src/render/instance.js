// DRIVE AMERICA — render/instance.js
// Instanced road segment rendering (SPEC §5.7 mesh instancing/GPU instancing, issue
// #268). Builds a unit road segment quad once, then generates per-segment instance
// transforms (position, rotation, scale, color) so a whole road network renders with
// a single instanced draw instead of one draw per segment. Deterministic.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.instance = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // A unit road segment quad: 2 triangles spanning [-0.5, 0.5] in x, length 1 in z,
  // at y=0. Instanced transforms place, orient, and scale it along a road centerline.
  function unitRoadSegment() {
    const positions = [
      -0.5, 0, 0, 0.5, 0, 0,
      0.5, 0, 1, -0.5, 0, 1,
    ];
    const normals = [
      0, 1, 0, 0, 1, 0,
      0, 1, 0, 0, 1, 0,
    ];
    const indices = [0, 1, 2, 0, 2, 3];
    return { positions: positions, normals: normals, indices: indices, vertexCount: 4 };
  }

  // Compute an instance transform (as 16-float mat4, row-major) that places a unit
  // road segment at (x, z) with given half-width, oriented along direction (dx, dz).
  function segmentTransform(x, z, dx, dz, halfWidth, segLength) {
    const dlen = Math.hypot(dx, dz) || 1;
    const ux = dx / dlen, uz = dz / dlen;      // unit forward (along z in local space)
    const rx = uz, rz = -ux;                    // right axis
    // Local -> world: local z -> forward (ux, uz); local x -> right (rx, rz).
    // Build a 3x3 rotation then translate.
    // col0 = right * scaleX, col1 = up, col2 = forward * scaleZ, then translate.
    const sx = halfWidth * 2;
    const sz = (segLength || 1);
    return [
      rx * sx, 0, ux * sz, 0,      // right axis scaled (col0)
      0, 1, 0, 0,                  // up
      rz * sx, 0, uz * sz, 0,      // forward axis scaled (col2)
      x, 0, z, 1,                  // translation (col3)
    ];
  }

  // Build instance data for a list of road segments. Each road is a polyline of
  // points [x, y, z] with a width. Returns { transforms: Float32Array(16*n), colors: Float32Array(4*n),
  // count: n }. Deterministic per (points, width).
  function buildRoadInstances(roads) {
    const transforms = [];
    const colors = [];
    for (const r of roads) {
      const pts = r.points;
      const halfWidth = r.width / 2;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b[0] - a[0];
        const dz = b[2] - a[2];
        const segLen = Math.hypot(dx, dz) || 1;
        const cx = (a[0] + b[0]) / 2;
        const cz = (a[2] + b[2]) / 2;
        const t = segmentTransform(cx, cz, dx, dz, halfWidth, segLen);
        for (const v of t) transforms.push(v);
        const col = hexToRgb(r.color != null ? r.color : 0x3a3f47);
        colors.push(col[0], col[1], col[2], 1);
      }
    }
    return {
      transforms: new Float32Array(transforms),
      colors: new Float32Array(colors),
      count: transforms.length / 16,
    };
  }

  // Pack instance transforms into a Float32Array (already flat). Helper for the renderer.
  function transformsArray(instances) {
    return instances.transforms;
  }

  // Convert a 0xRRGGBB hex color to normalized [r, g, b] in [0, 1].
  function hexToRgb(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  }

  return {
    unitRoadSegment: unitRoadSegment,
    segmentTransform: segmentTransform,
    buildRoadInstances: buildRoadInstances,
    transformsArray: transformsArray,
    hexToRgb: hexToRgb,
  };
});
