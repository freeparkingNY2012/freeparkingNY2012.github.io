// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Deterministic AI traffic following the single-source-of-truth road graph.
 * Supports 4 lanes (2 forward along -Z, 2 oncoming along +Z) and player collision.
 */

import { createRng } from '../core/rng.js';

const LANE_OFFSETS = [-5.4, -1.85, 1.85, 5.4];
const CAR_COLORS = [0xe2e8f0, 0x334155, 0x1d4ed8, 0xb91c1c, 0x0f766e, 0xd97706, 0x64748b, 0x4b5563];

export function createTrafficSystem(roadGraph, count = 16) {
  const rng = createRng(`${roadGraph.seed}:traffic`);
  const cars = [];

  function spawnCar(idx, centerZ) {
    const laneIdx = idx % LANE_OFFSETS.length;
    const laneOff = LANE_OFFSETS[laneIdx];
    const dir = laneOff > 0 ? -1 : 1; // right lanes travel forward (-Z)
    const z = centerZ + rng.range(-260, 260);
    const speed = dir * rng.range(17, 29); // ~38–65 mph
    const r = roadGraph.sample(z);
    return {
      id: idx,
      laneOff,
      dir,
      z,
      x: r.x + laneOff,
      y: r.y,
      yaw: dir < 0 ? 0 : Math.PI,
      speed,
      color: CAR_COLORS[idx % CAR_COLORS.length],
      length: rng.next() > 0.72 ? 5.2 : 4.3,
      width: rng.next() > 0.72 ? 2.05 : 1.85,
    };
  }

  for (let i = 0; i < count; i++) {
    cars.push(spawnCar(i, -120));
  }

  function update(dt, playerState) {
    let hit = false;
    for (const c of cars) {
      c.z += c.speed * dt;

      // Recycle vehicles far behind/ahead of player
      const dz = c.z - playerState.z;
      if (dz > 240) {
        c.z = playerState.z - 280 - Math.random() * 140;
      } else if (dz < -340) {
        c.z = playerState.z + 200 + Math.random() * 90;
      }

      const r = roadGraph.sample(c.z);
      c.x = r.x + r.nx * c.laneOff;
      c.y = r.y;
      c.yaw = (c.dir < 0 ? 0 : Math.PI) + Math.atan2(r.dxDz, 1) * (c.dir < 0 ? -1 : 1);

      // Simple AABB-like collision against player vehicle
      const dxP = playerState.x - c.x;
      const dzP = playerState.z - c.z;
      const minX = (c.width + 1.85) * 0.5;
      const minZ = (c.length + 4.3) * 0.5;
      if (Math.abs(dxP) < minX && Math.abs(dzP) < minZ) {
        hit = true;
        // Gently separate & reduce player speed
        const pushSign = dxP === 0 ? 1 : Math.sign(dxP);
        playerState.x += pushSign * (minX - Math.abs(dxP)) * 0.65;
        playerState.speed *= 0.68;
      }
    }
    return hit;
  }

  return { cars, update };
}
