// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Single source of truth for the deterministic procedural American highway.
 * Rendering, collision, navigation, and surface physics all query this graph.
 */

import { hashSeed } from '../core/rng.js';

export const GENERATOR_VERSION = '1.0.0';
export const ROAD_HALF_WIDTH = 7.5; // 4-lane interstate (~15 m paved width)
export const SHOULDER_WIDTH = 3.0;
export const LANE_WIDTH = 3.7;

export function createRoadGraph(seed = 'USA-INTERSTATE-95') {
  const s = hashSeed(seed);
  // Deterministic phase/amplitude coefficients derived from seed
  const p1 = ((s & 0xff) / 255) * Math.PI * 2;
  const p2 = (((s >>> 8) & 0xff) / 255) * Math.PI * 2;
  const p3 = (((s >>> 16) & 0xff) / 255) * Math.PI * 2;
  const p4 = (((s >>> 24) & 0xff) / 255) * Math.PI * 2;

  const amp1 = 22 + (s % 18);
  const amp2 = 10 + ((s >>> 5) % 12);
  const elev1 = 8 + ((s >>> 9) % 14);
  const elev2 = 3 + ((s >>> 13) % 6);

  function sample(z) {
    // Highway extends along -Z (forward) and +Z (backward)
    const x =
      Math.sin(z * 0.0022 + p1) * amp1 +
      Math.sin(z * 0.0061 + p2) * amp2;
    const dxDz =
      Math.cos(z * 0.0022 + p1) * amp1 * 0.0022 +
      Math.cos(z * 0.0061 + p2) * amp2 * 0.0061;

    const y =
      Math.sin(z * 0.0017 + p3) * elev1 +
      Math.sin(z * 0.0049 + p4) * elev2;
    const dyDz =
      Math.cos(z * 0.0017 + p3) * elev1 * 0.0017 +
      Math.cos(z * 0.0049 + p4) * elev2 * 0.0049;

    const tangentLen = Math.hypot(dxDz, 1);
    // Right-hand perpendicular vector on XZ plane (assuming forward is -Z)
    const nx = 1 / tangentLen;
    const nz = -dxDz / tangentLen;

    return {
      x,
      y,
      z,
      dxDz,
      dyDz,
      nx,
      nz,
      heading: Math.atan2(dxDz, 1),
      halfWidth: ROAD_HALF_WIDTH,
      shoulderWidth: SHOULDER_WIDTH,
    };
  }

  function querySurface(x, z) {
    const r = sample(z);
    const lateral = (x - r.x) * r.nx;
    const absLat = Math.abs(lateral);
    if (absLat <= ROAD_HALF_WIDTH) {
      return { surface: 'asphalt', grip: 1.0, rollingResistance: 0.014, road: r, lateral };
    }
    if (absLat <= ROAD_HALF_WIDTH + SHOULDER_WIDTH) {
      return { surface: 'gravel', grip: 0.72, rollingResistance: 0.035, road: r, lateral };
    }
    return { surface: 'dirt', grip: 0.52, rollingResistance: 0.065, road: r, lateral };
  }

  return {
    seed,
    generatorVersion: GENERATOR_VERSION,
    halfWidth: ROAD_HALF_WIDTH,
    shoulderWidth: SHOULDER_WIDTH,
    sample,
    querySurface,
  };
}
