// Deterministic American road network, elevation, and surface lookup.
// Shared identically by rendering, collision, traffic, and tire physics.

import { smoothstep } from '../core/math.js';

export const ROAD_TYPES = {
  INTERSTATE: { id: 'interstate', halfWidth: 11.0, shoulderWidth: 3.0, lanes: 4, friction: 1.05, speedLimitMps: 31.3 }, // 70 mph
  ARTERIAL:   { id: 'arterial',   halfWidth: 7.5,  shoulderWidth: 2.0, lanes: 2, friction: 1.00, speedLimitMps: 22.3 }, // 50 mph
  COLLECTOR:  { id: 'collector',  halfWidth: 5.5,  shoulderWidth: 1.5, lanes: 2, friction: 0.96, speedLimitMps: 15.6 }, // 35 mph
};

export const GRID_SPACING = 600; // meters between major north-south / east-west corridors

// Smooth deterministic rolling hills elevation function.
export function getTerrainHeight(x, z, seed = 20261228) {
  const s = ((seed & 0xffff) / 65536) * 100.0;
  const h1 = Math.sin((x + s) * 0.0022) * Math.cos((z - s) * 0.0019) * 14.0;
  const h2 = Math.sin((x - z) * 0.0055 + s) * 3.5;
  const h3 = Math.cos((x + z * 0.7) * 0.0011) * 8.0;
  // Flatten slightly near the origin highway spawn so startup is crisp and inviting.
  const originDist = Math.hypot(x, z);
  const flatFactor = smoothstep(40, 220, originDist);
  return (h1 + h2 + h3) * flatFactor;
}

// Determine distance to nearest primary road axis.
// Primary Interstate runs along x = 0 (North-South). Secondary corridors every GRID_SPACING.
export function queryRoadAt(x, z, seed = 20261228) {
  // Slight gentle curve on the primary interstate so driving feels alive.
  const highwayCenterX = Math.sin(z * 0.0014) * 36.0;
  const dxHighway = Math.abs(x - highwayCenterX);

  // Nearest East-West arterial crossroad every GRID_SPACING meters.
  const zGridIndex = Math.round(z / GRID_SPACING);
  const zCross = zGridIndex * GRID_SPACING;
  const dzCross = Math.abs(z - zCross);

  // Nearest secondary North-South collector road.
  const xGridIndex = Math.round(x / GRID_SPACING);
  const xSec = xGridIndex * GRID_SPACING;
  const dxSec = Math.abs(x - xSec);

  let bestType = null;
  let dist = Infinity;
  let roadDir = 'ns';
  let laneOffset = 0;

  if (dxHighway <= ROAD_TYPES.INTERSTATE.halfWidth + ROAD_TYPES.INTERSTATE.shoulderWidth) {
    bestType = ROAD_TYPES.INTERSTATE;
    dist = dxHighway;
    roadDir = 'ns';
    laneOffset = x - highwayCenterX;
  }

  if (dzCross <= ROAD_TYPES.ARTERIAL.halfWidth + ROAD_TYPES.ARTERIAL.shoulderWidth && dzCross < dist) {
    bestType = ROAD_TYPES.ARTERIAL;
    dist = dzCross;
    roadDir = 'ew';
    laneOffset = z - zCross;
  }

  if (xGridIndex !== 0 && dxSec <= ROAD_TYPES.COLLECTOR.halfWidth + ROAD_TYPES.COLLECTOR.shoulderWidth && dxSec < dist) {
    bestType = ROAD_TYPES.COLLECTOR;
    dist = dxSec;
    roadDir = 'ns';
    laneOffset = x - xSec;
  }

  const groundY = getTerrainHeight(x, z, seed);

  if (!bestType) {
    return {
      onRoad: false,
      onShoulder: false,
      surface: 'grass',
      friction: 0.62,
      rollingResistance: 0.032,
      roadType: null,
      distToCenter: Math.min(dxHighway, dzCross),
      highwayCenterX,
      height: groundY,
      speedLimitMps: 0,
      roadDir,
      laneOffset: 0,
    };
  }

  const isShoulder = dist > bestType.halfWidth;
  return {
    onRoad: !isShoulder,
    onShoulder: isShoulder,
    surface: isShoulder ? 'gravel_shoulder' : 'asphalt',
    friction: isShoulder ? 0.80 : bestType.friction,
    rollingResistance: isShoulder ? 0.022 : 0.012,
    roadType: bestType.id,
    distToCenter: dist,
    highwayCenterX,
    height: groundY,
    speedLimitMps: bestType.speedLimitMps,
    roadDir,
    laneOffset,
  };
}

export function getHighwayCenterX(z) {
  return Math.sin(z * 0.0014) * 36.0;
}

export function getHighwayTangent(z) {
  const dx = Math.cos(z * 0.0014) * 36.0 * 0.0014;
  const len = Math.hypot(dx, 1);
  return { x: dx / len, z: 1 / len, yaw: Math.atan2(dx, 1) };
}
