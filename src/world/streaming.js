/**
 * DOM-free 2D chunk streaming policy.
 *
 * The policy computes a desired neighborhood from player position and travel
 * direction. It does not own scene objects: callers receive load/unload
 * callbacks and can attach their own chunk handles. Distances use chunk-grid
 * coordinates; heading follows the game convention (0 = +Z, PI/2 = +X).
 */

export const DEFAULT_CHUNK_SIZE = 360;

function nonNegativeInteger(value, label) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${label} must be a non-negative integer`);
  return value;
}
function finite(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite`);
  return value;
}
function keyFor(cx, cz) { return `${cx},${cz}`; }
function compareKeys(a, b) {
  const [ax, az] = a.split(',').map(Number), [bx, bz] = b.split(',').map(Number);
  return ax - bx || az - bz;
}

function normalizePose(input, z, heading) {
  if (typeof input === 'number') return { x: input, z, heading };
  return input ?? {};
}

/**
 * Create a streaming policy. `radius` is the square Chebyshev neighborhood;
 * `ahead` and `behind` add directional rays beyond that square. The dominant
 * travel axis selects the ray, avoiding diagonal ambiguity.
 */
export function createStreamingPolicy({
  radius = 1,
  ahead = 1,
  behind = 0,
  chunkSize = DEFAULT_CHUNK_SIZE,
  onLoad = null,
  onUnload = null,
} = {}) {
  nonNegativeInteger(radius, 'radius');
  nonNegativeInteger(ahead, 'ahead');
  nonNegativeInteger(behind, 'behind');
  finite(chunkSize, 'chunkSize');
  if (chunkSize <= 0) throw new Error('chunkSize must be positive');
  const active = new Map();

  function desiredNeighborhood(x, z, heading, velocity) {
    const cx = Math.floor(x / chunkSize), cz = Math.floor(z / chunkSize);
    const desired = new Map();
    const add = (dx, dz, predictive) => {
      const key = keyFor(cx + dx, cz + dz);
      if (!desired.has(key)) desired.set(key, { key, cx: cx + dx, cz: cz + dz, predictive });
    };
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) add(dx, dz, false);
    }

    let dx = 0, dz = 0;
    if (velocity && Number.isFinite(velocity.x) && Number.isFinite(velocity.z)
      && Math.hypot(velocity.x, velocity.z) > 1e-9) {
      const length = Math.hypot(velocity.x, velocity.z);
      dx = velocity.x / length; dz = velocity.z / length;
    } else if (Number.isFinite(heading)) {
      dx = Math.sin(heading); dz = Math.cos(heading);
    }
    const horizontal = Math.abs(dx) >= Math.abs(dz);
    const sign = horizontal ? Math.sign(dx) : Math.sign(dz);
    if (sign !== 0) {
      for (let step = 1; step <= ahead; step += 1) {
        for (let lateral = -radius; lateral <= radius; lateral += 1) {
          if (horizontal) add(sign * (radius + step), lateral, true);
          else add(lateral, sign * (radius + step), true);
        }
      }
      for (let step = 1; step <= behind; step += 1) {
        for (let lateral = -radius; lateral <= radius; lateral += 1) {
          if (horizontal) add(-sign * (radius + step), lateral, true);
          else add(lateral, -sign * (radius + step), true);
        }
      }
    }
    return { cx, cz, desired };
  }

  function update(input, z, heading) {
    const pose = normalizePose(input, z, heading);
    const x = finite(pose.x ?? 0, 'player x');
    const pz = finite(pose.z ?? 0, 'player z');
    const { cx, cz, desired } = desiredNeighborhood(x, pz, pose.heading, pose.velocity);
    const loaded = [], unloaded = [];

    // Release first so a direction change cannot retain distant scene data
    // while the replacement neighborhood is being loaded.
    for (const [key, record] of [...active.entries()]) {
      if (!desired.has(key)) {
        active.delete(key);
        if (onUnload) onUnload(record);
        unloaded.push(record);
      }
    }
    for (const key of [...desired.keys()].sort(compareKeys)) {
      const record = desired.get(key);
      const existing = active.get(key);
      if (existing) {
        existing.predictive = record.predictive;
        continue;
      }
      const handle = onLoad ? onLoad(record) : undefined;
      const stored = { ...record, handle };
      active.set(key, stored);
      loaded.push(stored);
    }
    return { loaded, unloaded, active, cx, cz, desired };
  }

  function clear() {
    const unloaded = [];
    for (const [key, record] of [...active.entries()]) {
      active.delete(key);
      if (onUnload) onUnload(record);
      unloaded.push(record);
    }
    return unloaded;
  }

  function snapshot() {
    return [...active.values()]
      .sort((a, b) => compareKeys(a.key, b.key))
      .map((record) => ({ ...record }));
  }

  return { update, clear, snapshot, active, chunkKeyFor: keyFor, chunkIndexForPosition: (x, z) => ({
    cx: Math.floor(x / chunkSize), cz: Math.floor(z / chunkSize),
  }) };
}

export const createStreamingManager = createStreamingPolicy;
