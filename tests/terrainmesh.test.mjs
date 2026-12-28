// DRIVE AMERICA — tests/terrainmesh.test.mjs
import { DA } from './_setup.mjs';

function makeHf(seed, res) {
  const cm = DA.chunks.createChunkManager({ size: 500, seed: seed, half: 2000, spacing: 500 });
  return cm.get(0, 0).getHeightfield();
}

export const tests = [
  ['TerrainMesh: generates a valid triangulated mesh', () => {
    const hf = makeHf('tm', 16);
    const mesh = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);
    if (!mesh) throw new Error('no mesh generated');
    if (!(mesh.positions.length > 0)) throw new Error('empty positions');
    if (!(mesh.indices.length > 0)) throw new Error('empty indices');
    if (mesh.positions.length % 3 !== 0) throw new Error('positions not vertex-aligned');
  }],
  ['TerrainMesh: vertex count reduces with LOD distance', () => {
    const hf = makeHf('tm2', 32);
    const close = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);   // focal near
    const far = DA.terrainmesh.generateTerrainMesh(hf, 5000, 5000);  // focal far
    if (!(close.positions.length > far.positions.length))
      throw new Error('LOD did not reduce vertex count: close=' + close.positions.length + ' far=' + far.positions.length);
  }],
  ['TerrainMesh: LOD step increases with distance', () => {
    if (!(DA.terrainmesh.lodStepForDistance(100) === 1)) throw new Error('close LOD step wrong');
    if (!(DA.terrainmesh.lodStepForDistance(1000) >= 1)) throw new Error('medium LOD step wrong');
    if (!(DA.terrainmesh.lodStepForDistance(5000) > DA.terrainmesh.lodStepForDistance(100)))
      throw new Error('LOD step did not increase with distance');
  }],
  ['TerrainMesh: mesh elevation follows the heightfield', () => {
    const hf = makeHf('tm3', 16);
    const mesh = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);
    // The first vertex should be at the heightfield's corner height.
    const cornerH = hf.heights[0];
    const v0y = mesh.positions[1];
    if (Math.abs(v0y - cornerH) > 1e-6) throw new Error('vertex height does not match heightfield: ' + v0y + ' vs ' + cornerH);
  }],
  ['TerrainMesh: normals are unit length and point upward', () => {
    const hf = makeHf('tm4', 16);
    const mesh = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);
    for (let i = 0; i < mesh.normals.length; i += 3) {
      const nx = mesh.normals[i], ny = mesh.normals[i + 1], nz = mesh.normals[i + 2];
      const len = Math.hypot(nx, ny, nz);
      if (Math.abs(len - 1) > 0.01) throw new Error('normal not unit length: ' + len);
      if (ny < 0) throw new Error('normal points downward');
    }
  }],
  ['TerrainMesh: mesh is deterministic for the same heightfield+focal', () => {
    const hf = makeHf('tm5', 16);
    const a = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);
    const b = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);
    if (a.positions.length !== b.positions.length) throw new Error('vertex count differs');
    for (let i = 0; i < a.positions.length; i++) {
      if (a.positions[i] !== b.positions[i]) throw new Error('position differs at ' + i);
    }
  }],
  ['TerrainMesh: indices form valid triangles (no NaN, in range)', () => {
    const hf = makeHf('tm6', 16);
    const mesh = DA.terrainmesh.generateTerrainMesh(hf, 250, 250);
    const vcount = mesh.positions.length / 3;
    for (const idx of mesh.indices) {
      if (!Number.isFinite(idx)) throw new Error('non-finite index');
      if (idx < 0 || idx >= vcount) throw new Error('index out of range: ' + idx);
    }
    // indices should be a multiple of 3 (triangles)
    if (mesh.indices.length % 3 !== 0) throw new Error('indices not triangle-aligned');
  }],
];
