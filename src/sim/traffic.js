// Civilian traffic & police patrol AI vehicles following the procedural highway.

import { getHighwayCenterX, getHighwayTangent, queryRoadAt } from '../world/road-network.js';

const TRAFFIC_COLORS = [
  [0.85, 0.85, 0.88],
  [0.20, 0.25, 0.30],
  [0.52, 0.14, 0.16],
  [0.18, 0.38, 0.62],
  [0.28, 0.42, 0.28],
  [0.72, 0.60, 0.36],
];

export function createTrafficSystem(count = 14) {
  const agents = [];
  for (let i = 0; i < count; i++) {
    const isPolice = i % 7 === 0;
    const dir = i % 2 === 0 ? 1 : -1;
    const laneIdx = (i % 2) === 0 ? 0 : 1;
    const laneOffset = dir * (2.6 + laneIdx * 3.6);
    const z = -120 + i * 42;
    agents.push({
      id: i,
      isPolice,
      dir,
      laneOffset,
      speed: isPolice ? 26 : 18 + (i % 5) * 2.8,
      z,
      x: getHighwayCenterX(z) + laneOffset,
      y: 0,
      heading: 0,
      color: isPolice ? [0.08, 0.10, 0.14] : TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
      sirenPhase: i * 1.3,
    });
  }
  return agents;
}

export function stepTraffic(agents, playerX, playerZ, dt, seed = 20261228) {
  const spawnRange = 280;
  for (const a of agents) {
    a.z += a.dir * a.speed * dt;
    // Recycle far-behind / far-ahead traffic around player.
    if (a.z - playerZ > spawnRange) a.z -= spawnRange * 2;
    if (a.z - playerZ < -spawnRange) a.z += spawnRange * 2;

    a.x = getHighwayCenterX(a.z) + a.laneOffset;
    const tan = getHighwayTangent(a.z);
    a.heading = a.dir > 0 ? tan.yaw : tan.yaw + Math.PI;
    a.y = queryRoadAt(a.x, a.z, seed).height;
    a.sirenPhase += dt * 10.0;
  }
}

export function resolveTrafficCollisions(vehicle, trafficAgents) {
  let hit = false;
  const minDist = 2.6;
  for (const a of trafficAgents) {
    const dx = vehicle.x - a.x;
    const dz = vehicle.z - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      vehicle.x += nx * overlap;
      vehicle.z += nz * overlap;
      // Reflect relative velocity mildly and accumulate damage.
      const impactSpeed = Math.abs(vehicle.vx * nx + vehicle.vz * nz);
      vehicle.vx = vehicle.vx * 0.6 + nx * Math.max(2.0, impactSpeed * 0.45);
      vehicle.vz = vehicle.vz * 0.6 + nz * Math.max(2.0, impactSpeed * 0.45);
      vehicle.damage = Math.min(1.0, (vehicle.damage || 0) + impactSpeed * 0.015);
      hit = true;
    }
  }
  return hit;
}
