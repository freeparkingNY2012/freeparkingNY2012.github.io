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
    this.pursuitActive = false;
    this.nearestPoliceDist = Infinity;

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

  update(dt, playerZ, playerSpeedMph = 0, playerX = 0) {
    const speedLimitMph = this.world.roadType.speedLimitMph || 70;
    let nearestPolice = Infinity;
    let spottedSpeeding = false;

    for (const v of this.vehicles) {
      if (v.isPolice && this.pursuitActive && v.dir > 0) {
        // Police slightly pace the player during pursuit
        const targetZ = playerZ - 16;
        const deltaZ = targetZ - v.z;
        v.speed = Math.max(18, Math.min(58, (playerSpeedMph / 2.23694) + deltaZ * 0.45));
      }

      v.z += v.dir * v.speed * dt;
      if (v.z - playerZ > 320) {
        v.z = playerZ - 260 - this.rng() * 60;
      } else if (v.z - playerZ < -260) {
        v.z = playerZ + 320 + this.rng() * 60;
      }
      v.x = this.world.getRoadCenterX(v.z) + v.laneOffset;
      v.y = this.world.getRoadElevation(v.z);
      const tx = this.world.getRoadTangentX(v.z);
      v.yaw = Math.atan2(tx, 1) + (v.dir < 0 ? Math.PI : 0);

      if (v.isPolice) {
        const dist = Math.hypot(v.x - playerX, v.z - playerZ);
        if (dist < nearestPolice) nearestPolice = dist;
        if (dist < 65 && playerSpeedMph > speedLimitMph + 15) {
          spottedSpeeding = true;
        }
      }
    }

    this.nearestPoliceDist = nearestPolice;
    if (spottedSpeeding) {
      this.pursuitActive = true;
    } else if (this.pursuitActive && (playerSpeedMph < speedLimitMph - 10 || nearestPolice > 210)) {
      this.pursuitActive = false;
    }
  }

  /**
   * Resolves physical collision between the player vehicle and traffic vehicles.
   * Returns true if a collision occurred this step.
   */
  resolvePlayerCollisions(player) {
    let collided = false;
    const playerRadius = 1.55;
    for (const v of this.vehicles) {
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const minDist = playerRadius + 1.45;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minDist) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        player.x += nx * overlap * 0.9;
        player.z += nz * overlap * 0.9;
        // Damp forward/lateral velocity gently on contact
        player.vz *= 0.62;
        player.vx += nx * 4.5;
        collided = true;
      }
    }
    return collided;
  }
}
