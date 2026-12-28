/**
 * DOM-free terrain mesh data and distance-based LOD selection.
 *
 * The returned arrays are plain JavaScript data: no three.js objects, DOM,
 * shaders, or materials are required. A caller can upload the positions,
 * normals, and indices to its renderer of choice.
 */

export const TERRAIN_LOD_SEGMENTS = Object.freeze([32, 16, 8, 4]);
export const DEFAULT_LOD_DISTANCES = Object.freeze({ near: 120, far: 720 });

function finite(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite`);
  return value;
}
function positive(value, label) {
  finite(value, label);
  if (value <= 0) throw new Error(`${label} must be positive`);
  return value;
}

/** Return the LOD level for a camera/chunk distance (0 is most detailed). */
export function selectTerrainLOD(distance, { near = DEFAULT_LOD_DISTANCES.near, far = DEFAULT_LOD_DISTANCES.far } = {}) {
  finite(distance, 'distance');
  positive(near, 'near');
  positive(far, 'far');
  if (far <= near) throw new Error('far must be greater than near');
  const d = Math.max(0, distance);
  if (d <= near) return 0;
  if (d >= far) return TERRAIN_LOD_SEGMENTS.length - 1;
  const t = (d - near) / (far - near);
  return Math.min(TERRAIN_LOD_SEGMENTS.length - 1, Math.floor(t * TERRAIN_LOD_SEGMENTS.length));
}

export function segmentsForTerrainLOD(level) {
  if (!Number.isInteger(level) || level < 0 || level >= TERRAIN_LOD_SEGMENTS.length) throw new Error('invalid terrain LOD level');
  return TERRAIN_LOD_SEGMENTS[level];
}

function samplerFrom(options) {
  const { heightAt, terrain, heightfield } = options;
  if (typeof heightAt === 'function') return heightAt;
  if (terrain && typeof terrain.heightAt === 'function') return terrain.heightAt.bind(terrain);
  if (typeof heightfield === 'function') return heightfield;
  if (Array.isArray(heightfield) && Array.isArray(heightfield[0])) {
    const rows = heightfield.length, columns = heightfield[0].length;
    const originX = finite(options.originX ?? 0, 'originX');
    const originZ = finite(options.originZ ?? 0, 'originZ');
    const cellSize = positive(options.cellSize ?? 1, 'cellSize');
    return (x, z) => {
      const gx = (x - originX) / cellSize, gz = (z - originZ) / cellSize;
      const x0 = Math.max(0, Math.min(columns - 1, Math.floor(gx)));
      const z0 = Math.max(0, Math.min(rows - 1, Math.floor(gz)));
      const x1 = Math.min(columns - 1, x0 + 1), z1 = Math.min(rows - 1, z0 + 1);
      const tx = Math.max(0, Math.min(1, gx - x0)), tz = Math.max(0, Math.min(1, gz - z0));
      const a = heightfield[z0][x0], b = heightfield[z0][x1];
      const c = heightfield[z1][x0], d = heightfield[z1][x1];
      return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
    };
  }
  throw new TypeError('heightAt, terrain.heightAt, or a 2D heightfield is required');
}

function normalizeBounds(options) {
  const bounds = options.bounds ?? {};
  const minX = finite(options.minX ?? bounds.minX ?? -180, 'minX');
  const maxX = finite(options.maxX ?? bounds.maxX ?? 180, 'maxX');
  const minZ = finite(options.minZ ?? bounds.minZ ?? -180, 'minZ');
  const maxZ = finite(options.maxZ ?? bounds.maxZ ?? 180, 'maxZ');
  if (minX >= maxX || minZ >= maxZ) throw new Error('terrain bounds must have positive area');
  return { minX, maxX, minZ, maxZ };
}

/** Compute smooth vertex normals from a triangle-indexed position array. */
export function computeTerrainNormals(positions, indices, vertexCount = positions.length / 3) {
  if (!Array.isArray(positions) || !Array.isArray(indices)) throw new TypeError('positions and indices must be arrays');
  if (positions.length !== vertexCount * 3) throw new Error('positions length does not match vertexCount');
  const normals = new Array(positions.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
    const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
    const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
    const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const index of [ia, ib, ic]) {
      normals[index] += nx; normals[index + 1] += ny; normals[index + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= length; normals[i + 1] /= length; normals[i + 2] /= length;
  }
  return normals;
}

/**
 * Build a regular heightfield mesh. `distance` selects LOD automatically;
 * `lod` can be supplied explicitly for deterministic chunk/benchmark use.
 */
export function buildTerrainMesh(options = {}) {
  const heightAt = samplerFrom(options);
  const bounds = normalizeBounds(options);
  const distance = options.distance === undefined ? 0 : finite(options.distance, 'distance');
  const lod = options.lod === undefined ? selectTerrainLOD(distance, options.lodOptions) : options.lod;
  const segments = options.segments ?? segmentsForTerrainLOD(lod);
  if (!Number.isInteger(segments) || segments < 1) throw new Error('segments must be a positive integer');
  const segmentsX = options.segmentsX ?? segments, segmentsZ = options.segmentsZ ?? segments;
  if (!Number.isInteger(segmentsX) || segmentsX < 1 || !Number.isInteger(segmentsZ) || segmentsZ < 1) throw new Error('segmentsX and segmentsZ must be positive integers');

  const positions = [], indices = [];
  const stride = segmentsX + 1;
  for (let iz = 0; iz <= segmentsZ; iz += 1) {
    const z = bounds.minZ + (bounds.maxZ - bounds.minZ) * (iz / segmentsZ);
    for (let ix = 0; ix <= segmentsX; ix += 1) {
      const x = bounds.minX + (bounds.maxX - bounds.minX) * (ix / segmentsX);
      const y = finite(heightAt(x, z), `heightAt(${x}, ${z})`);
      positions.push(x, y, z);
    }
  }
  for (let iz = 0; iz < segmentsZ; iz += 1) {
    for (let ix = 0; ix < segmentsX; ix += 1) {
      const a = iz * stride + ix, b = a + 1, c = a + stride, d = c + 1;
      // Counter-clockwise when viewed from +Y in the XZ plane.
      indices.push(a, c, b, b, c, d);
    }
  }
  const normals = computeTerrainNormals(positions, indices);
  const triangleCount = indices.length / 3;
  return {
    positions, normals, indices, bounds, lod, segments: { x: segmentsX, z: segmentsZ },
    vertexCount: positions.length / 3, triangleCount,
  };
}

export const createTerrainMesh = buildTerrainMesh;
export const generateTerrainMesh = buildTerrainMesh;
export const getTerrainLOD = selectTerrainLOD;
