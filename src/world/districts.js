/**
 * Deterministic, DOM-free settlement and building placement data.
 *
 * This module intentionally does not render buildings. It works with the pure
 * roadGraph/terrain pair (or a World-like object supplying roadDistanceAt and
 * heightAt) so placement can be tested without a browser or three.js.
 */

import { createRng, hashSeed } from '../core/rng.js';

export const DISTRICT_TYPES = Object.freeze(['city', 'town', 'suburban', 'rural', 'commercial', 'industrial']);
export const DEFAULT_DISTRICT_SIZE = 360;
export const DEFAULT_BUILDING_CLEARANCE = 4;

function finite(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite`);
  return value;
}
function positive(value, label) {
  finite(value, label);
  if (value <= 0) throw new Error(`${label} must be positive`);
  return value;
}
function keyFor(cx, cz) { return `${cx},${cz}`; }
function compareKeys(a, b) {
  const [ax, az] = a.split(',').map(Number), [bx, bz] = b.split(',').map(Number);
  return ax - bx || az - bz;
}
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

/** A deterministic terrain-context classifier used when no context callback is supplied. */
export function classifySettlement({ distance = 0, slope = 0, elevation = 0, noise = 0.5 } = {}) {
  const d = Math.max(0, finite(distance, 'distance'));
  const s = Math.max(0, finite(slope, 'slope'));
  const n = clamp(finite(noise, 'noise'), 0, 1);
  if (s > 0.42 || elevation > 75) return 'rural';
  if (d < 90 && n >= 0.18) return 'city';
  if (d < 190 && n >= 0.12) return 'suburban';
  if (d < 330 && n >= 0.08) return 'town';
  return 'rural';
}

function roadDistance(world, roadGraph, x, z) {
  if (world && typeof world.roadDistanceAt === 'function') return world.roadDistanceAt(x, z);
  if (roadGraph && typeof roadGraph.querySurface === 'function') {
    const surface = roadGraph.querySurface(x, z);
    if (surface.surface === 'asphalt' || surface.surface === 'gravel') return -1;
    const r = roadGraph.sample(z);
    return Math.max(0, Math.abs((x - r.x) * r.nx) - r.halfWidth - r.shoulderWidth);
  }
  if (world && typeof world.surfaceAt === 'function') {
    const surface = world.surfaceAt(x, z);
    if (surface.onRoad) return -1;
    return Number.isFinite(surface.distToRoad) ? surface.distToRoad : 9999;
  }
  return 9999;
}

function heightAt(world, terrain, x, z) {
  if (world && typeof world.heightAt === 'function') return world.heightAt(x, z);
  if (terrain && typeof terrain.heightAt === 'function') return terrain.heightAt(x, z);
  return 0;
}

function slopeAt(world, terrain, x, z) {
  if (world && typeof world.normalAt === 'function') return 1 - world.normalAt(x, z).y;
  if (terrain && typeof terrain.slopeAt === 'function') return terrain.slopeAt(x, z);
  const h = (px, pz) => heightAt(world, terrain, px, pz);
  const e = 2;
  const dx = (h(x + e, z) - h(x - e, z)) / (2 * e);
  const dz = (h(x, z + e) - h(x, z - e)) / (2 * e);
  return Math.hypot(dx, dz);
}

function contextAt(world, roadGraph, terrain, x, z, seed, supplied) {
  if (typeof supplied === 'function') return supplied({ x, z, seed, world, roadGraph, terrain });
  if (supplied && typeof supplied === 'object') return supplied;
  if (world && typeof world.districtAt === 'function') return world.districtAt(x, z, seed);
  if (terrain && typeof terrain.contextAt === 'function') return terrain.contextAt(x, z, seed);
  const r = roadGraphDistance(world, roadGraph, terrain, x, z);
  const noise = hashSeed(`${seed}:context:${Math.floor(x / 90)}:${Math.floor(z / 90)}`) / 4294967295;
  return classifySettlement({
    distance: r,
    slope: slopeAt(world, terrain, x, z),
    elevation: heightAt(world, terrain, x, z),
    noise,
  });
}

// A small adapter keeps context classification independent of a concrete graph.
function roadGraphDistance(world, roadGraph, terrain, x, z) {
  if (world && typeof world.roadDistanceAt === 'function') return Math.max(0, world.roadDistanceAt(x, z));
  const graph = roadGraph ?? terrain?.roadGraph;
  if (graph && typeof graph.sample === 'function') {
    const r = graph.sample(z);
    return Math.max(0, Math.abs((x - r.x) * r.nx) - r.halfWidth - r.shoulderWidth);
  }
  return Math.hypot(x, z);
}

function normalizeType(type) {
  if (type === 'smalltown') return 'town';
  if (type === 'city' || type === 'town' || type === 'suburban' || type === 'rural' || type === 'commercial' || type === 'industrial') return type;
  return 'rural';
}

function footprintCorners(building) {
  const c = Math.cos(building.rotation), s = Math.sin(building.rotation);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({
    x: building.x + (x * building.width / 2) * c - (z * building.depth / 2) * s,
    z: building.z + (x * building.width / 2) * s + (z * building.depth / 2) * c,
  }));
}

function makeBuilding({ id, district, x, z, y, width, depth, height, rotation, kind, rng }) {
  const building = {
    id, district: district.id, districtType: district.type,
    x, z, y, width, depth, height, rotation, kind,
    footprint: [],
  };
  building.footprint = footprintCorners(building);
  building.bounds = {
    minX: Math.min(...building.footprint.map((p) => p.x)),
    maxX: Math.max(...building.footprint.map((p) => p.x)),
    minZ: Math.min(...building.footprint.map((p) => p.z)),
    maxZ: Math.max(...building.footprint.map((p) => p.z)),
  };
  building.tint = rng.next();
  return building;
}

/**
 * Generate district cells and building records for a rectangular world region.
 * `bounds` defaults to a 2x2 district region around the origin. Each district
 * owns its RNG stream, so adding another district does not reshuffle existing
 * building placements.
 */
export function generateDistricts({
  seed = 'drive-america',
  world = null,
  roadGraph = null,
  terrain = null,
  bounds = { minX: -DEFAULT_DISTRICT_SIZE, maxX: DEFAULT_DISTRICT_SIZE, minZ: -DEFAULT_DISTRICT_SIZE, maxZ: DEFAULT_DISTRICT_SIZE },
  districtSize = DEFAULT_DISTRICT_SIZE,
  density = 1,
  clearance = DEFAULT_BUILDING_CLEARANCE,
  contextAt: suppliedContext = null,
  maxBuildingsPerDistrict = 48,
} = {}) {
  positive(districtSize, 'districtSize');
  positive(density, 'density');
  finite(clearance, 'clearance');
  if (clearance < 0) throw new Error('clearance must be non-negative');
  if (!Number.isInteger(maxBuildingsPerDistrict) || maxBuildingsPerDistrict < 0) throw new Error('maxBuildingsPerDistrict must be a non-negative integer');
  for (const key of ['minX', 'maxX', 'minZ', 'maxZ']) finite(bounds[key], `bounds.${key}`);
  if (bounds.minX >= bounds.maxX || bounds.minZ >= bounds.maxZ) throw new Error('bounds must have positive area');

  const minCX = Math.floor(bounds.minX / districtSize), maxCX = Math.floor((bounds.maxX - 1e-9) / districtSize);
  const minCZ = Math.floor(bounds.minZ / districtSize), maxCZ = Math.floor((bounds.maxZ - 1e-9) / districtSize);
  const districts = [], buildings = [];
  let buildingId = 0;

  for (let cx = minCX; cx <= maxCX; cx += 1) {
    for (let cz = minCZ; cz <= maxCZ; cz += 1) {
      const id = keyFor(cx, cz);
      const minX = cx * districtSize, minZ = cz * districtSize;
      const center = { x: minX + districtSize / 2, z: minZ + districtSize / 2 };
      const context = contextAt(world, roadGraph, terrain, center.x, center.z, seed, suppliedContext) ?? 'rural';
      const type = normalizeType(typeof context === 'string' ? context : context.type);
      const rng = createRng(`${seed}:district:${id}`);
      const district = {
        id, cx, cz, type, settlementType: type,
        bounds: { minX, maxX: minX + districtSize, minZ, maxZ: minZ + districtSize },
        center,
        context: typeof context === 'object' ? { ...context } : context,
        seed: `${seed}:${id}`,
      };
      districts.push(district);

      const profile = {
        city: { count: 32, minWidth: 12, maxWidth: 28, minDepth: 12, maxDepth: 26, minHeight: 10, maxHeight: 58, spacing: 15 },
        commercial: { count: 24, minWidth: 10, maxWidth: 24, minDepth: 10, maxDepth: 22, minHeight: 6, maxHeight: 24, spacing: 13 },
        industrial: { count: 18, minWidth: 18, maxWidth: 38, minDepth: 16, maxDepth: 34, minHeight: 5, maxHeight: 16, spacing: 20 },
        town: { count: 14, minWidth: 8, maxWidth: 16, minDepth: 7, maxDepth: 15, minHeight: 4, maxHeight: 10, spacing: 12 },
        suburban: { count: 12, minWidth: 7, maxWidth: 13, minDepth: 7, maxDepth: 13, minHeight: 3, maxHeight: 7, spacing: 14 },
        rural: { count: 4, minWidth: 6, maxWidth: 12, minDepth: 6, maxDepth: 12, minHeight: 3, maxHeight: 6, spacing: 22 },
      }[type];
      const target = Math.min(maxBuildingsPerDistrict, Math.round(profile.count * density));
      let attempts = 0;
      const maxAttempts = Math.max(24, target * 30);
      while (buildings.filter((b) => b.district === id).length < target && attempts < maxAttempts) {
        attempts += 1;
        // Keep a margin for the rotated footprint, not just its center.
        const margin = 24;
        const x = rng.range(minX + margin, minX + districtSize - margin);
        const z = rng.range(minZ + margin, minZ + districtSize - margin);
        const width = rng.range(profile.minWidth, profile.maxWidth);
        const depth = rng.range(profile.minDepth, profile.maxDepth);
        const height = rng.range(profile.minHeight, profile.maxHeight);
        const rotation = rng.range(0, Math.PI * 2);
        const candidate = makeBuilding({
          id: `building-${buildingId}`, district, x, z,
          y: heightAt(world, terrain, x, z), width, depth, height, rotation,
          kind: type === 'rural' || type === 'suburban' ? 'house' : type === 'industrial' ? 'warehouse' : 'building', rng,
        });
        const radius = Math.hypot(width, depth) / 2;
        if (roadDistance(world, roadGraph, x, z) < radius + clearance) continue;
        if (buildings.some((b) => b.district === id && Math.hypot(b.x - x, b.z - z) < (Math.hypot(b.width, b.depth) + Math.hypot(width, depth)) / 2 + profile.spacing)) continue;
        buildings.push(candidate);
        buildingId += 1;
      }
    }
  }

  districts.sort((a, b) => compareKeys(a.id, b.id));
  buildings.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  return { seed: String(seed), districts, buildings, districtSize, density, clearance };
}

/** Generate only buildings, with the same deterministic district streams. */
export function generateBuildings(options = {}) {
  return generateDistricts(options).buildings;
}

/** Generate only district zoning records. */
export function generateDistrictsOnly(options = {}) {
  return generateDistricts(options).districts;
}

/** Check deterministic shape, finite geometry, and road clearance. */
export function validateDistricts(result, { world = null, roadGraph = null, clearance = result?.clearance ?? DEFAULT_BUILDING_CLEARANCE } = {}) {
  const errors = [];
  if (!result || !Array.isArray(result.districts) || !Array.isArray(result.buildings)) return { valid: false, errors: ['invalid district result'] };
  const ids = new Set();
  for (const district of result.districts) {
    if (ids.has(district.id)) errors.push(`duplicate district ${district.id}`);
    ids.add(district.id);
    if (!DISTRICT_TYPES.includes(district.type)) errors.push(`invalid district type ${district.type}`);
  }
  for (const building of result.buildings) {
    for (const key of ['x', 'z', 'y', 'width', 'depth', 'height', 'rotation']) {
      if (!Number.isFinite(building[key])) errors.push(`${building.id} has non-finite ${key}`);
    }
    if (building.width <= 0 || building.depth <= 0 || building.height <= 0) errors.push(`${building.id} has invalid dimensions`);
    if (!ids.has(building.district)) errors.push(`${building.id} references an unknown district`);
    if (!Array.isArray(building.footprint) || building.footprint.length !== 4) errors.push(`${building.id} has an invalid footprint`);
    const radius = Math.hypot(building.width, building.depth) / 2;
    if (Number.isFinite(radius) && roadDistance(world, roadGraph, building.x, building.z) < radius + clearance) errors.push(`${building.id} violates road clearance`);
  }
  return { valid: errors.length === 0, errors };
}

export const createDistrictGenerator = (options = {}) => (overrides = {}) => generateDistricts({ ...options, ...overrides });
export const generateSettlements = generateDistricts;
