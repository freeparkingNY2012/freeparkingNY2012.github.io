// Pure interchange research prototype (SPEC §18 / Issue #11).
// This module deliberately does not import three.js or DOM APIs. It describes
// one crossing's ramp centerlines and optional ribbon geometry so the research
// can be tested and measured without pretending the shipped renderer supports
// grade-separated interchanges yet.

import { ROAD_SPACING } from './rng.js';

export const DEFAULT_RAMP_WIDTH = 7;
export const DEFAULT_RAMP_SEGMENTS = 24;
export const INTERCHANGE_CROSSING = Object.freeze({
  x: ROAD_SPACING * 4,
  z: ROAD_SPACING * 4,
});

function point(x, z) { return { x, z }; }
function rotateQuarter(turns, p, center) {
  let dx = p.x - center.x;
  let dz = p.z - center.z;
  for (let i = 0; i < turns; i += 1) {
    const nextX = -dz;
    dz = dx;
    dx = nextX;
  }
  return point(center.x + dx, center.z + dz);
}

function cubic(a, b, c, d, t) {
  const u = 1 - t;
  const aWeight = u * u * u;
  const bWeight = 3 * u * u * t;
  const cWeight = 3 * u * t * t;
  const dWeight = t * t * t;
  return point(
    a.x * aWeight + b.x * bWeight + c.x * cWeight + d.x * dWeight,
    a.z * aWeight + b.z * bWeight + c.z * cWeight + d.z * dWeight,
  );
}

function assertPoint(p, label) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) {
    throw new Error(`${label} must have finite x/z coordinates`);
  }
}

export function polylineLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  return length;
}

/** Build one sampled cubic centerline. Endpoints and tangents are road-aligned
 * by the caller; keeping this function pure makes the prototype easy to test. */
export function makeRamp(id, start, control1, control2, end, segments = DEFAULT_RAMP_SEGMENTS) {
  assertPoint(start, 'start');
  assertPoint(control1, 'control1');
  assertPoint(control2, 'control2');
  assertPoint(end, 'end');
  if (!Number.isInteger(segments) || segments < 1) throw new Error('segments must be a positive integer');
  const points = [];
  for (let i = 0; i <= segments; i += 1) points.push(cubic(start, control1, control2, end, i / segments));
  return { id, points, length: polylineLength(points), width: DEFAULT_RAMP_WIDTH };
}

/**
 * Four right-turn-like cubic connectors around one orthogonal crossing. The
 * base ramp runs from the south interstate approach to the east arterial;
 * quarter-turn rotations provide the other three connections. Endpoints are
 * on the existing grid centerlines, not invented off-road destinations.
 */
export function createInterchangePrototype({
  crossing = INTERCHANGE_CROSSING,
  segments = DEFAULT_RAMP_SEGMENTS,
  width = DEFAULT_RAMP_WIDTH,
} = {}) {
  assertPoint(crossing, 'crossing');
  if (!Number.isFinite(width) || width <= 0) throw new Error('width must be positive');
  const south = point(crossing.x, crossing.z - ROAD_SPACING);
  const east = point(crossing.x + ROAD_SPACING, crossing.z);
  const controlSouth = point(crossing.x, crossing.z - ROAD_SPACING / 3);
  const controlEast = point(crossing.x + ROAD_SPACING / 3, crossing.z);
  const ramps = [0, 1, 2, 3].map((turns) => {
    const ramp = makeRamp(
      `ramp-${turns}`,
      rotateQuarter(turns, south, crossing),
      rotateQuarter(turns, controlSouth, crossing),
      rotateQuarter(turns, controlEast, crossing),
      rotateQuarter(turns, east, crossing),
      segments,
    );
    return { ...ramp, width };
  });
  return { crossing: point(crossing.x, crossing.z), ramps, width, segments };
}

export function distanceToSegment(x, z, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return Math.hypot(x - a.x, z - a.z);
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared));
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

export function distanceToRamp(x, z, ramp) {
  let best = Infinity;
  for (let i = 1; i < ramp.points.length; i += 1) {
    best = Math.min(best, distanceToSegment(x, z, ramp.points[i - 1], ramp.points[i]));
  }
  return best;
}

/** Research-only surface query. The shipped surfaceAt remains unchanged. */
export function rampSurfaceAt(prototype, x, z) {
  let distance = Infinity;
  for (const ramp of prototype.ramps) distance = Math.min(distance, distanceToRamp(x, z, ramp));
  return { onRoad: distance <= prototype.width / 2, type: 'interchange', distance };
}

/** Convert sampled centerlines to simple triangle-strip ribbon arrays. */
export function buildInterchangeGeometry(prototype) {
  const positions = [];
  const indices = [];
  let vertexOffset = 0;
  for (const ramp of prototype.ramps) {
    const half = ramp.width / 2;
    for (let i = 0; i < ramp.points.length; i += 1) {
      const previous = ramp.points[Math.max(0, i - 1)];
      const next = ramp.points[Math.min(ramp.points.length - 1, i + 1)];
      const dx = next.x - previous.x;
      const dz = next.z - previous.z;
      const length = Math.hypot(dx, dz) || 1;
      const nx = -dz / length;
      const nz = dx / length;
      const p = ramp.points[i];
      positions.push(p.x + nx * half, 0, p.z + nz * half);
      positions.push(p.x - nx * half, 0, p.z - nz * half);
    }
    for (let i = 0; i < ramp.points.length - 1; i += 1) {
      const a = vertexOffset + i * 2;
      const b = a + 2;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
    vertexOffset += ramp.points.length * 2;
  }
  return { positions, indices };
}

export function interchangeGeometryStats(prototype) {
  const geometry = buildInterchangeGeometry(prototype);
  return {
    ramps: prototype.ramps.length,
    segmentsPerRamp: prototype.segments,
    vertices: geometry.positions.length / 3,
    triangles: geometry.indices.length / 3,
    indices: geometry.indices.length,
    centerlineLength: prototype.ramps.reduce((sum, ramp) => sum + ramp.length, 0),
  };
}
