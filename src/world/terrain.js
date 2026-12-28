// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Deterministic terrain heightfield coupled to the road corridor.
 * Flattens cleanly onto the road & shoulders, then rises into rolling hills.
 */

import { hashSeed } from '../core/rng.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function createTerrain(roadGraph) {
  const s = hashSeed(`${roadGraph.seed}:terrain`);
  const ph1 = ((s & 0xff) / 255) * Math.PI * 2;
  const ph2 = (((s >>> 8) & 0xff) / 255) * Math.PI * 2;

  function heightAt(x, z) {
    const r = roadGraph.sample(z);
    const dist = Math.abs(x - r.x);
    const flatWidth = roadGraph.halfWidth + roadGraph.shoulderWidth + 2.5;
    const blend = smoothstep(flatWidth, flatWidth + 45, dist);

    const hills =
      Math.sin(x * 0.014 + ph1) * Math.cos(z * 0.011 + ph2) * 18 +
      Math.sin(x * 0.037 - z * 0.029) * 5 +
      Math.max(0, (dist - 80) * 0.14);

    return r.y + blend * hills - (blend === 0 ? 0.04 : 0);
  }

  return { heightAt };
}
