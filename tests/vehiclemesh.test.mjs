// DRIVE AMERICA — tests/vehiclemesh.test.mjs
import { DA } from './_setup.mjs';

function spec() {
  return { wheelbase: 2.7, track: 1.55, mass: 1400 };
}

export const tests = [
  ['VehicleMesh: builds body, glass, and wheels meshes', () => {
    const m = DA.vehiclemesh.buildVehicleMeshes(spec());
    if (!m.body || !m.glass || !m.wheels) throw new Error('missing part meshes');
    for (const part of [m.body, m.glass, m.wheels]) {
      if (part.positions.length === 0) throw new Error('empty positions in a part');
      if (part.indices.length === 0) throw new Error('empty indices in a part');
      if (part.positions.length % 3 !== 0) throw new Error('positions not vertex-aligned');
    }
  }],
  ['VehicleMesh: body has more geometry than glass', () => {
    const m = DA.vehiclemesh.buildVehicleMeshes(spec());
    if (!(m.body.positions.length > m.glass.positions.length))
      throw new Error('body should have more geometry than glass');
  }],
  ['VehicleMesh: wheels mesh contains four wheels', () => {
    // four wheels, each a cylinder with side segments (12) * 4 verts = 48 verts per wheel
    const m = DA.vehiclemesh.buildVehicleMeshes(spec());
    // 4 wheels * (12 sides * 4 verts) = 192 side verts minimum (plus caps)
    const vertCount = m.wheels.positions.length / 3;
    if (!(vertCount >= 4 * 12 * 4)) throw new Error('wheels vertex count too low: ' + vertCount);
  }],
  ['VehicleMesh: geometry is centered at origin', () => {
    const m = DA.vehiclemesh.buildVehicleMeshes(spec());
    // x and z extents should be roughly symmetric around 0
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < m.body.positions.length; i += 3) {
      minX = Math.min(minX, m.body.positions[i]); maxX = Math.max(maxX, m.body.positions[i]);
      minZ = Math.min(minZ, m.body.positions[i + 2]); maxZ = Math.max(maxZ, m.body.positions[i + 2]);
    }
    if (Math.abs(minX + maxX) > 0.1) throw new Error('body not centered on x: ' + minX + '..' + maxX);
    if (Math.abs(minZ + maxZ) > 0.1) throw new Error('body not centered on z: ' + minZ + '..' + maxZ);
  }],
  ['VehicleMesh: forward is +z (body extends forward)', () => {
    const m = DA.vehiclemesh.buildVehicleMeshes(spec());
    let maxZ = -Infinity;
    for (let i = 0; i < m.body.positions.length; i += 3) maxZ = Math.max(maxZ, m.body.positions[i + 2]);
    if (!(maxZ > 0)) throw new Error('body should extend in +z (forward)');
  }],
  ['VehicleMesh: deterministic for the same spec', () => {
    const a = DA.vehiclemesh.buildVehicleMeshes(spec());
    const b = DA.vehiclemesh.buildVehicleMeshes(spec());
    for (const part of ['body', 'glass', 'wheels']) {
      if (a[part].positions.length !== b[part].positions.length) throw new Error(part + ' vertex count differs');
      for (let i = 0; i < a[part].positions.length; i++) {
        if (a[part].positions[i] !== b[part].positions[i]) throw new Error(part + ' differs at ' + i);
      }
    }
  }],
  ['VehicleMesh: normals are unit length', () => {
    const m = DA.vehiclemesh.buildVehicleMeshes(spec());
    for (const part of [m.body, m.glass, m.wheels]) {
      for (let i = 0; i < part.normals.length; i += 3) {
        const len = Math.hypot(part.normals[i], part.normals[i + 1], part.normals[i + 2]);
        if (Math.abs(len - 1) > 0.02) throw new Error('normal not unit length: ' + len);
      }
    }
  }],
  ['VehicleMesh: scales with spec dimensions', () => {
    const small = DA.vehiclemesh.buildVehicleMeshes({ wheelbase: 2.5, track: 1.5, mass: 1000 });
    const large = DA.vehiclemesh.buildVehicleMeshes({ wheelbase: 3.5, track: 2.0, mass: 2000 });
    // larger spec should produce a larger body (x/z extents scale with wheelbase/track)
    let sMax = 0, lMax = 0;
    for (let i = 0; i < small.body.positions.length; i += 3) {
      sMax = Math.max(sMax, Math.abs(small.body.positions[i]), Math.abs(small.body.positions[i + 2]));
    }
    for (let i = 0; i < large.body.positions.length; i += 3) {
      lMax = Math.max(lMax, Math.abs(large.body.positions[i]), Math.abs(large.body.positions[i + 2]));
    }
    if (!(lMax > sMax)) throw new Error('body did not scale with spec: small=' + sMax + ' large=' + lMax);
  }],
];
