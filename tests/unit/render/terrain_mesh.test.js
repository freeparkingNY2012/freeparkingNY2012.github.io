import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTerrainMesh,
  computeTerrainNormals,
  selectTerrainLOD,
  segmentsForTerrainLOD,
} from '../../../src/render/terrain_mesh.js';

const flat = () => 4;

test('mesh vertices follow the heightfield and normals are finite and upward', () => {
  const heightAt = (x, z) => x * 0.1 + z * 0.2 + 7;
  const mesh = buildTerrainMesh({ heightAt, minX: -10, maxX: 10, minZ: -20, maxZ: 20, segments: 4 });
  assert.equal(mesh.vertexCount, 25);
  assert.equal(mesh.triangleCount, 32);
  for (let iz = 0; iz <= 4; iz += 1) {
    for (let ix = 0; ix <= 4; ix += 1) {
      const index = (iz * 5 + ix) * 3;
      const x = -10 + ix * 5, z = -20 + iz * 10;
      assert.equal(mesh.positions[index], x);
      assert.equal(mesh.positions[index + 2], z);
      assert.ok(Math.abs(mesh.positions[index + 1] - heightAt(x, z)) < 1e-9);
      assert.ok(mesh.normals[index + 1] > 0);
      assert.ok(Number.isFinite(mesh.normals[index]));
    }
  }
});

test('LOD selection reduces triangle count with distance', () => {
  const near = buildTerrainMesh({ heightAt: flat, distance: 0 });
  const far = buildTerrainMesh({ heightAt: flat, distance: 10000 });
  assert.equal(near.lod, 0);
  assert.equal(far.lod, 3);
  assert.equal(segmentsForTerrainLOD(far.lod), 4);
  assert.ok(far.triangleCount < near.triangleCount);
  assert.equal(selectTerrainLOD(0), 0);
  assert.equal(selectTerrainLOD(10000), 3);
  assert.throws(() => selectTerrainLOD(10, { near: 100, far: 50 }), /greater/);
});

test('mesh generation is deterministic per chunk and supports heightfield arrays', () => {
  const heightfield = [[0, 1, 2], [3, 4, 5], [6, 7, 8]];
  const options = { heightfield, originX: -10, originZ: -10, cellSize: 10, minX: -10, maxX: 10, minZ: -10, maxZ: 10, segments: 2 };
  const first = buildTerrainMesh(options);
  const second = buildTerrainMesh(options);
  assert.deepEqual(first, second);
  assert.equal(first.positions[(1 * 3 + 1) * 3 + 1], 4);
  assert.notDeepEqual(first, buildTerrainMesh({ ...options, minX: -20, maxX: 0 }));
});

test('normal computation handles a simple triangle and rejects invalid input', () => {
  const normals = computeTerrainNormals([0, 0, 0, 1, 0, 0, 0, 0, 1], [0, 2, 1]);
  assert.deepEqual(normals, [0, 1, 0, 0, 1, 0, 0, 1, 0]);
  assert.throws(() => buildTerrainMesh({ heightAt: () => Number.NaN, segments: 1 }), /finite/);
  assert.throws(() => buildTerrainMesh({ heightAt: flat, segments: 0 }), /positive/);
  assert.throws(() => segmentsForTerrainLOD(99), /invalid/);
});
