import { mulberry32 } from '../core/prng.js';

const TRAFFIC_COLORS = [
  [0.78, 0.8, 0.83],
  [0.18, 0.22, 0.28],
  [0.62, 0.14, 0.14],
  [0.16, 0.34, 0.58],
  [0.86, 0.84, 0.78],
  [0.24, 0.42, 0.32],
];

export class TrafficManager {
  constructor(world, seed = 1776, count = 16) {
    this.world = world;
    this.rng = mulberry32(seed ^ 0x51a7c9);
    this.vehicles = [];
    for (let i = 0; i < count; i++) {
      const isPolice = i === 0 || i === 8;
      const laneIndex = i % 4; // 0,1 oncoming (-z), 2,3 forward (+z)
      const dir = laneIndex < 2 ? -1 : 1;
      const laneOffset = (laneIndex - 1.5) * 4.0;
      const z = (i - count * 0.5) * 48 + this.rng() * 18;
      const speed = isPolice ? 29 : 22 + this.rng() * 11;
      this.vehicles.push({
        id: `npc-${i}`,
        isPolice,
        dir,
        laneOffset,
        z,
        x: world.getRoadCenterX(z) + laneOffset,
        y: world.getRoadElevation(z),
        yaw: dir > 0 ? 0 : Math.PI,
        speed,
        color: isPolice ? [0.1, 0.12, 0.16] : TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        length: 4.5,
        width: 1.9,
        height: 1.42,
      });
    }
  }

  update(dt, playerZ) {
    for (const v of this.vehicles) {
      v.z += v.dir * v.speed * dt;
      // Recycle vehicles smoothly ahead/behind player
      if (v.z - playerZ > 320) {
        v.z = playerZ - 260 - this.rng() * 60;
      } else if (v.z - playerZ < -260) {
        v.z = playerZ + 320 + this.rng() * 60;
      }
      v.x = this.world.getRoadCenterX(v.z) + v.laneOffset;
      v.y = this.world.getRoadElevation(v.z);
      const tx = this.world.getRoadTangentX(v.z);
      v.yaw = Math.atan2(tx, 1) + (v.dir < 0 ? Math.PI : 0);
    }
  }
}
