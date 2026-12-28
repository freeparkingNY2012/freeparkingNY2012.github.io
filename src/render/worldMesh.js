// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Procedural chunk mesh builder (road ribbon, lane markings, terrain, instanced pine trees).
 * Reads exclusively from roadGraph & terrain (single source of truth).
 */

import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { ROAD_HALF_WIDTH, SHOULDER_WIDTH } from '../world/roadGraph.js';

function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Asphalt base
  ctx.fillStyle = '#33363b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle grain
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 42 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${g},${g},${g + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // White edge lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(16, 0, 10, 512);
  ctx.fillRect(486, 0, 10, 512);

  // Double yellow centerline
  ctx.fillStyle = '#e6b422';
  ctx.fillRect(247, 0, 6, 512);
  ctx.fillRect(259, 0, 6, 512);

  // Dashed lane dividers
  ctx.fillStyle = '#d1d5db';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(130, y, 6, 60);
    ctx.fillRect(376, y, 6, 60);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWorldMaterials() {
  return {
    road: new THREE.MeshStandardMaterial({
      map: createRoadTexture(),
      roughness: 0.88,
      metalness: 0.05,
    }),
    shoulder: new THREE.MeshStandardMaterial({
      color: 0x6f6a5e,
      roughness: 0.96,
      metalness: 0.0,
    }),
    terrain: new THREE.MeshStandardMaterial({
      color: 0x4f6d3f,
      roughness: 0.95,
      metalness: 0.0,
    }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x4f3828, roughness: 0.95 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x264b2c, roughness: 0.9 }),
    post: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.45 }),
    sign: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }),
  };
}

function buildRibbon(roadGraph, zStart, zEnd, segments, leftOff, rightOff, yOffset, uvRepeatZ) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = zStart + (zEnd - zStart) * t;
    const r = roadGraph.sample(z);

    const lx = r.x + r.nx * leftOff;
    const lz = r.z + r.nz * leftOff;
    const rx = r.x + r.nx * rightOff;
    const rz = r.z + r.nz * rightOff;

    positions.push(lx, r.y + yOffset, lz);
    positions.push(rx, r.y + yOffset, rz);

    uvs.push(0, t * uvRepeatZ);
    uvs.push(1, t * uvRepeatZ);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildChunkMesh(chunkIdx, zStart, zEnd, roadGraph, terrain, materials) {
  const group = new THREE.Group();
  const segments = 24;

  // Paved road surface
  const roadGeo = buildRibbon(roadGraph, zStart, zEnd, segments, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.03, 4);
  const roadMesh = new THREE.Mesh(roadGeo, materials.road);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Gravel shoulders
  const leftShoulder = new THREE.Mesh(
    buildRibbon(roadGraph, zStart, zEnd, segments, -(ROAD_HALF_WIDTH + SHOULDER_WIDTH), -ROAD_HALF_WIDTH, 0.015, 2),
    materials.shoulder
  );
  const rightShoulder = new THREE.Mesh(
    buildRibbon(roadGraph, zStart, zEnd, segments, ROAD_HALF_WIDTH, ROAD_HALF_WIDTH + SHOULDER_WIDTH, 0.015, 2),
    materials.shoulder
  );
  leftShoulder.receiveShadow = true;
  rightShoulder.receiveShadow = true;
  group.add(leftShoulder, rightShoulder);

  // Terrain strip following road corridor
  const tSegX = 16;
  const tSegZ = 14;
  const halfSpan = 135;
  const pos = [];
  const idx = [];
  for (let iz = 0; iz <= tSegZ; iz++) {
    const z = zStart + (zEnd - zStart) * (iz / tSegZ);
    const r = roadGraph.sample(z);
    for (let ix = 0; ix <= tSegX; ix++) {
      const fx = (ix / tSegX) * 2 - 1;
      const x = r.x + fx * halfSpan;
      const y = terrain.heightAt(x, z);
      pos.push(x, y, z);
    }
  }
  const stride = tSegX + 1;
  for (let iz = 0; iz < tSegZ; iz++) {
    for (let ix = 0; ix < tSegX; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tGeo.setIndex(idx);
  tGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(tGeo, materials.terrain);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Instanced pine trees along roadside
  const rng = createRng(`${roadGraph.seed}:chunk:${chunkIdx}`);
  const treeCount = 26;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.4, 3.2, 6);
  const coneGeo = new THREE.ConeGeometry(2.1, 7.2, 7);
  const trunks = new THREE.InstancedMesh(trunkGeo, materials.trunk, treeCount);
  const cones = new THREE.InstancedMesh(coneGeo, materials.foliage, treeCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < treeCount; i++) {
    const z = rng.range(zStart, zEnd);
    const r = roadGraph.sample(z);
    const side = rng.next() < 0.5 ? -1 : 1;
    const dist = rng.range(ROAD_HALF_WIDTH + SHOULDER_WIDTH + 7, 92);
    const x = r.x + side * dist;
    const y = terrain.heightAt(x, z);
    const scale = rng.range(0.75, 1.65);

    dummy.position.set(x, y + 1.5 * scale, z);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = rng.range(0, Math.PI * 2);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 5.8 * scale, z);
    dummy.updateMatrix();
    cones.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  cones.instanceMatrix.needsUpdate = true;
  group.add(trunks, cones);

  // Roadside mile-marker posts (every 30 m on both shoulders)
  const postGeo = new THREE.BoxGeometry(0.14, 1.05, 0.14);
  const postCount = 8;
  const posts = new THREE.InstancedMesh(postGeo, materials.post, postCount);
  for (let i = 0; i < 4; i++) {
    const z = zStart + (zEnd - zStart) * (i / 4);
    const r = roadGraph.sample(z);
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 0 ? -1 : 1;
      const off = side * (ROAD_HALF_WIDTH + SHOULDER_WIDTH + 0.6);
      dummy.position.set(r.x + r.nx * off, r.y + 0.5, r.z + r.nz * off);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      posts.setMatrixAt(i * 2 + sideIdx, dummy.matrix);
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  // American green highway sign every 4th chunk
  if (Math.abs(chunkIdx) % 4 === 0) {
    const zMid = (zStart + zEnd) * 0.5;
    const r = roadGraph.sample(zMid);
    const off = ROAD_HALF_WIDTH + SHOULDER_WIDTH + 1.8;
    const sx = r.x + r.nx * off;
    const sz = r.z + r.nz * off;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.4, 6), materials.post);
    pole.position.set(sx, r.y + 2.2, sz);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 0.12), materials.sign);
    board.position.set(sx - 1.1, r.y + 3.9, sz);
    group.add(pole, board);
  }

  return group;
}

export function disposeChunkMesh(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
  });
}
