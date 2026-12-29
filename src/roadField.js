// Pure distance-field helpers for the shipped orthogonal road grid.
//
// `distance` is the distance to the nearest centreline and `halfWidth` is that
// road's half-width. `edgeDistance` is the signed distance to the union of the
// paved strips: <= 0 means on pavement, and positive values are metres beyond
// the pavement. Keeping both is important at junctions, where the nearest
// centreline and the nearest pavement can belong to different roads.
import { ROAD_SPACING } from './rng.js';

export const ROAD_FIELD_DEFAULTS = Object.freeze({
  spacing: ROAD_SPACING,
  highwaySpacing: 720,
  localHalfWidth: 5.6,
  highwayHalfWidth: 10.5,
  shoulderWidth: 3,
});

// Clearances are metres beyond the paved edge, not beyond the centreline.
// Lights keep a 3 m shoulder plus a 6 m verge; signs keep a 3 m shoulder plus
// a 4 m verge. Signal heads need only 1 m beyond pavement for their pole/board
// footprint. Barriers intentionally sit close to the pavement edge.
export const ROADSIDE_CLEARANCE = Object.freeze({
  light: 9,
  sign: 7,
  signal: 1,
  barrier: 0.8,
});

// Scatter objects need room for their whole footprint, not just their centre.
// The margin also covers the small procedural rotation/overhang tolerances.
export const SCATTER_FOOTPRINT_MARGIN = 0.5;

function optionsWithDefaults(options) {
  return { ...ROAD_FIELD_DEFAULTS, ...(options || {}) };
}

export function isHighwayLine(line, options = {}) {
  const o = optionsWithDefaults(options);
  const phase = ((line % o.highwaySpacing) + o.highwaySpacing) % o.highwaySpacing;
  return phase < 1 || phase > o.highwaySpacing - 1;
}

export function gridRoadHalfWidth(line, options = {}) {
  const o = optionsWithDefaults(options);
  return isHighwayLine(line, o) ? o.highwayHalfWidth : o.localHalfWidth;
}

function axisRoad(axis, line, offset, o) {
  const halfWidth = gridRoadHalfWidth(line, o);
  const centerlineDistance = Math.abs(offset);
  return {
    axis,
    line,
    offset,
    centerlineDistance,
    halfWidth,
    edgeDistance: centerlineDistance - halfWidth,
  };
}

/**
 * Describe the two infinite grid roads nearest to (x, z).
 * Vertical roads run along Z at x = line; horizontal roads run along X at
 * z = line. The field is deterministic and has no DOM/Three.js dependency.
 */
export function gridRoadField(x, z, options = {}) {
  const o = optionsWithDefaults(options);
  if (!Number.isFinite(x) || !Number.isFinite(z) || !(o.spacing > 0) || !(o.highwaySpacing > 0)) {
    return {
      x, z, vertical: null, horizontal: null, nearest: null,
      distance: Infinity, halfWidth: 0, halfWidthAtPoint: 0,
      edgeDistance: Infinity, onRoad: false, shoulder: false,
    };
  }

  const rx = Math.round(x / o.spacing) * o.spacing;
  const rz = Math.round(z / o.spacing) * o.spacing;
  const vertical = axisRoad('vertical', rx, x - rx, o);
  const horizontal = axisRoad('horizontal', rz, z - rz, o);
  const nearest = vertical.centerlineDistance <= horizontal.centerlineDistance ? vertical : horizontal;
  const edgeDistance = Math.min(vertical.edgeDistance, horizontal.edgeDistance);
  const onVertical = vertical.edgeDistance <= 0;
  const onHorizontal = horizontal.edgeDistance <= 0;
  const onRoad = onVertical || onHorizontal;
  const halfWidthAtPoint = onRoad
    ? Math.max(onVertical ? vertical.halfWidth : 0, onHorizontal ? horizontal.halfWidth : 0)
    : 0;

  return {
    x, z, vertical, horizontal, nearest,
    distance: nearest.centerlineDistance,
    halfWidth: nearest.halfWidth,
    halfWidthAtPoint,
    edgeDistance,
    onRoad,
    shoulder: !onRoad && edgeDistance <= o.shoulderWidth,
  };
}

/**
 * Move a point along the finite-difference gradient of edgeDistance until it
 * is at least `clearance` metres beyond every paved strip. The input is not
 * mutated. Null means the bounded iteration could not find a safe position;
 * callers should omit the prop rather than leave it on the road.
 */
export function clearOfRoad(point, clearance = 0, options = {}) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z) ||
      !Number.isFinite(clearance) || clearance < 0) return null;
  const o = optionsWithDefaults(options);
  const epsilon = Number.isFinite(o.epsilon) && o.epsilon > 0 ? o.epsilon : 2.5;
  const maxIterations = Number.isInteger(o.maxIterations) && o.maxIterations > 0 ? o.maxIterations : 16;
  const p = { x: point.x, z: point.z };

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const field = gridRoadField(p.x, p.z, o);
    if (!Number.isFinite(field.edgeDistance)) return null;
    if (field.edgeDistance >= clearance) return { ...p, iterations: iteration };

    const left = gridRoadField(p.x - epsilon, p.z, o).edgeDistance;
    const right = gridRoadField(p.x + epsilon, p.z, o).edgeDistance;
    const down = gridRoadField(p.x, p.z - epsilon, o).edgeDistance;
    const up = gridRoadField(p.x, p.z + epsilon, o).edgeDistance;
    let gx = right - left;
    let gz = up - down;
    let length = Math.hypot(gx, gz);

    // At an exact junction the min-field gradient can be zero. Move diagonally
    // away from both centrelines; elsewhere use the nearest road's axis as a
    // stable fallback for a medial-axis tie.
    if (length < 1e-6) {
      if (Math.abs(field.vertical.offset) < 1e-6 && Math.abs(field.horizontal.offset) < 1e-6) {
        gx = 1; gz = 1;
      } else if (field.nearest.axis === 'vertical') {
        gx = Math.sign(field.vertical.offset) || 1; gz = 0;
      } else {
        gx = 0; gz = Math.sign(field.horizontal.offset) || 1;
      }
      length = Math.hypot(gx, gz);
    }
    if (!(length > 1e-6) || !Number.isFinite(length)) return null;

    const step = Math.max(0.8, clearance - field.edgeDistance + 0.5);
    p.x += (gx / length) * step;
    p.z += (gz / length) * step;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
  }

  return gridRoadField(p.x, p.z, o).edgeDistance >= clearance ? { ...p, iterations: maxIterations } : null;
}

/**
 * Whether a scatter candidate keeps its complete circular footprint off the
 * road union. `minCenterlineDistance` retains the existing scatter preference;
 * `footprintRadius` is the circumscribed radius of the rendered object.
 */
export function isScatterPositionClear(x, z, minCenterlineDistance = 0, footprintRadius = 0, options = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !Number.isFinite(minCenterlineDistance) || minCenterlineDistance < 0 ||
      !Number.isFinite(footprintRadius) || footprintRadius < 0) return false;
  const field = gridRoadField(x, z, options);
  return Number.isFinite(field.distance) && Number.isFinite(field.edgeDistance) &&
    field.distance > minCenterlineDistance &&
    field.edgeDistance + 1e-9 >= footprintRadius + SCATTER_FOOTPRINT_MARGIN;
}
