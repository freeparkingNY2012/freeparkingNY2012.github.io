// DRIVE AMERICA — render/vehiclemesh.js
// Vehicle body, wheels, and glass rendering (SPEC §3.6 vehicle visuals, issue #271).
// Builds deterministic vehicle geometry from a vehicle spec: a body (chassis +
// cabin), glass (windows), and four wheels (cylinders), all in vehicle-local space
// (meters, origin at vehicle center, forward = +z). Testable geometry; the renderer
// uploads each part and draws them with the car transform.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.vehiclemesh = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Append a box mesh (positions/normals/indices) into accumulators, translated to
  // center (cx,cy,cz) and scaled (sx,sy,sz). Box centered at origin, unit size.
  function addBox(acc, cx, cy, cz, sx, sy, sz) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const v = [
      // bottom (-y)
      cx - hx, cy - hy, cz - hz, cx + hx, cy - hy, cz - hz, cx + hx, cy - hy, cz + hz, cx - hx, cy - hy, cz + hz,
      // top (+y)
      cx - hx, cy + hy, cz - hz, cx + hx, cy + hy, cz - hz, cx + hx, cy + hy, cz + hz, cx - hx, cy + hy, cz + hz,
      // -x
      cx - hx, cy - hy, cz - hz, cx - hx, cy + hy, cz - hz, cx - hx, cy + hy, cz + hz, cx - hx, cy - hy, cz + hz,
      // +x
      cx + hx, cy - hy, cz - hz, cx + hx, cy + hy, cz - hz, cx + hx, cy + hy, cz + hz, cx + hx, cy - hy, cz + hz,
      // -z (front)
      cx - hx, cy - hy, cz - hz, cx - hx, cy + hy, cz - hz, cx + hx, cy + hy, cz - hz, cx + hx, cy - hy, cz - hz,
      // +z (rear)
      cx - hx, cy - hy, cz + hz, cx - hx, cy + hy, cz + hz, cx + hx, cy + hy, cz + hz, cx + hx, cy - hy, cz + hz,
    ];
    const n = [
      0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
      0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
      -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
      1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
      0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
      0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
    ];
    const i = [
      0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7,
      8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 15,
      16, 17, 18, 16, 18, 19, 20, 21, 22, 20, 22, 23,
    ];
    const base = acc.positions.length / 3;
    for (const x of v) acc.positions.push(x);
    for (const x of n) acc.normals.push(x);
    for (const x of i) acc.indices.push(x + base);
  }

  // Append a cylinder (wheel) mesh. Axis along x (wheel spins around x). Height h
  // along x, radius r in the y-z plane, centered at (cx,cy,cz).
  function addWheel(acc, cx, cy, cz, r, h, segments) {
    const segs = segments || 12;
    const base = acc.positions.length / 3;
    // side quads around the cylinder
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const cy0 = Math.cos(a0), sz0 = Math.sin(a0);
      const cy1 = Math.cos(a1), sz1 = Math.sin(a1);
      const nx = -sz0, nz = cy0;
      const v = [
        cx - h / 2, cy + cy0 * r, cz + sz0 * r,
        cx + h / 2, cy + cy0 * r, cz + sz0 * r,
        cx + h / 2, cy + cy1 * r, cz + sz1 * r,
        cx - h / 2, cy + cy1 * r, cz + sz1 * r,
      ];
      for (const x of v) acc.positions.push(x);
      for (let k = 0; k < 4; k++) acc.normals.push(nx, 0, nz);
      // indices: two triangles (a, b, c, a, c, d)
      acc.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // caps: two discs (approx with a fan)
    for (const sign of [-1, 1]) {
      const cbase = acc.positions.length / 3;
      const cx0 = cx + sign * (h / 2);
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        acc.positions.push(cx0, cy, cz);
        acc.positions.push(cx0, cy + Math.cos(a0) * r, cz + Math.sin(a0) * r);
        acc.positions.push(cx0, cy + Math.cos(a1) * r, cz + Math.sin(a1) * r);
        for (let k = 0; k < 3; k++) acc.normals.push(sign, 0, 0);
        acc.indices.push(cbase, cbase + 1, cbase + 2);
      }
    }
  }

  // Build the three vehicle part meshes from a spec. Returns
  // { body:{positions,normals,indices}, glass:{...}, wheels:{...} } in vehicle-local
  // space (meters, origin at center, forward = +z).
  function buildVehicleMeshes(spec) {
    const wb = spec.wheelbase;     // m, axle-to-axle
    const track = spec.track;      // m, left-right wheel span
    const body = { positions: [], normals: [], indices: [] };
    const glass = { positions: [], normals: [], indices: [] };
    const wheels = { positions: [], normals: [], indices: [] };

    // Derive body dimensions from the spec.
    const bodyLen = wb * 1.5;
    const bodyW = track * 1.35;
    const bodyH = 0.62;
    const cabinH = 0.55;
    const cabinW = bodyW * 0.86;
    const cabinLen = bodyLen * 0.52;

    // Lower chassis
    addBox(body, 0, bodyH / 2, 0, bodyW, bodyH, bodyLen);
    // Cabin
    addBox(body, 0, bodyH + cabinH / 2, -bodyLen * 0.08, cabinW, cabinH, cabinLen);

    // Glass: a thin-walled box for the cabin windows (slightly larger than cabin).
    const glassH = cabinH * 0.7;
    addBox(glass, 0, bodyH + cabinH / 2, -bodyLen * 0.08, cabinW * 1.01, glassH, cabinLen * 1.01);

    // Four wheels at the corners.
    const wheelR = Math.max(0.3, track * 0.22);
    const wheelW = 0.22;
    const fz = wb / 2, rz = -wb / 2;
    const lx = track / 2, rx = -track / 2;
    const wy = wheelR;
    addWheel(wheels, lx, wy, fz, wheelR, wheelW);
    addWheel(wheels, rx, wy, fz, wheelR, wheelW);
    addWheel(wheels, lx, wy, rz, wheelR, wheelW);
    addWheel(wheels, rx, wy, rz, wheelR, wheelW);

    return { body: body, glass: glass, wheels: wheels };
  }

  return { buildVehicleMeshes: buildVehicleMeshes, addBox: addBox, addWheel: addWheel };
});
