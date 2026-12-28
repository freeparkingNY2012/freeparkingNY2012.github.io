// Pure road-detail placement and geometry policies for the shipped renderer.
// No three.js or DOM: callers turn these records into geometry and meshes.

import { mulberry32, ROAD_SPACING, CHUNK_SIZE } from './rng.js';
import { distToRamps, isHighwayCoord, RAMP_HALF_WIDTH } from './interchanges.js';
import { LANE_OFFSET } from './traffic.js';

export const ROAD_SIGN_RANGES = Object.freeze({ high: 760, medium: 560, low: 360 });
export const ROAD_MARKING_RANGES = Object.freeze({ high: 900, medium: 680, low: 430 });
export const ROAD_BARRIER_RANGES = Object.freeze({ high: 760, medium: 560, low: 360 });
export const ROAD_MARKING_Y_OFFSET = 0.095; // road ribbon is +0.07; markings sit just above it
export const ROAD_MARKING_DEFAULTS = Object.freeze({
  sampleStep: 15,
  dashPeriod: 3.5,
  dashLength: 2.1,
  centerWidth: 0.18,
  edgeWidth: 0.22,
  edgeInset: 0.35,
  intersectionClearance: 1.0,
});
export const ROAD_DETAIL_DEFAULTS = Object.freeze({
  signStart: 55,
  signSpacing: 90,
  signMargin: 2.4,
  barrierStart: 6,
  barrierSpacing: 12,
  barrierOffset: 1.0,
  barrierLength: 10,
  barrierWidth: 0.35,
  barrierHeight: 0.8,
});

export function roadHalfWidthForLine(line) {
  return isHighwayCoord(line) ? 10.5 : 5.6;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function validPoints(points) {
  return Array.isArray(points) && points.length >= 2 && points.every(point =>
    Array.isArray(point) && point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1]));
}

function validChunkOptions({ ox, oz, chunkSize, roadSpacing, seed }) {
  return [ox, oz, chunkSize, roadSpacing, seed].every(Number.isFinite)
    && chunkSize > 0 && roadSpacing > 0;
}

/** Grid lines whose roadside can belong to this chunk. The margin includes
 * signs/barriers on the far side of a boundary road; ownership is applied
 * later, so candidates on the other side are not duplicated.
 */
export function roadLinesForChunk(origin, chunkSize = CHUNK_SIZE, roadSpacing = ROAD_SPACING, margin = 14) {
  if (![origin, chunkSize, roadSpacing, margin].every(Number.isFinite)
      || chunkSize <= 0 || roadSpacing <= 0 || margin < 0) return [];
  const first = Math.floor((origin - margin) / roadSpacing);
  const last = Math.ceil((origin + chunkSize + margin) / roadSpacing);
  const lines = [];
  for (let k = first; k <= last; k++) {
    const line = k * roadSpacing;
    if (line >= origin - margin && line <= origin + chunkSize + margin) lines.push(line);
  }
  return lines;
}

/** Global, evenly spaced samples. Using world coordinates rather than a
 * chunk-relative counter keeps signs and barriers continuous over seams,
 * including negative world coordinates.
 */
function detailSamples(from, to, start, spacing) {
  if (![from, to, start, spacing].every(Number.isFinite) || to <= from || spacing <= 0) return [];
  const first = Math.ceil((from - start) / spacing);
  const last = Math.ceil((to - start) / spacing) - 1;
  const out = [];
  for (let i = first; i <= last && out.length < 100000; i++) out.push(start + i * spacing);
  return out;
}

function ownedByChunk(x, z, ox, oz, chunkSize) {
  // Half-open ownership is important: a sign exactly on a far edge belongs
  // to the next chunk, never to both chunks.
  return x >= ox && x < ox + chunkSize && z >= oz && z < oz + chunkSize;
}

function ownerChunkKey(x, z, chunkSize) {
  return `${Math.floor(x / chunkSize)},${Math.floor(z / chunkSize)}`;
}

function roadChunkKey(vertical, line, x, z, chunkSize) {
  // This is the chunk that owns the road strip, not necessarily the chunk
  // containing the roadside object. The renderer uses it to avoid showing a
  // detail after its supporting road chunk has been disposed.
  return vertical
    ? `${Math.floor(line / chunkSize)},${Math.floor(z / chunkSize)}`
    : `${Math.floor(x / chunkSize)},${Math.floor(line / chunkSize)}`;
}

function nearGridIntersection(along, roadSpacing) {
  const crossing = Math.round(along / roadSpacing) * roadSpacing;
  return Math.abs(along - crossing) < roadHalfWidthForLine(crossing) + 1.5;
}

function signRandom(vertical, line, along, seed) {
  const lineKey = Math.round(line * 1000);
  const alongKey = Math.round(along * 1000);
  return mulberry32((seed
    ^ Math.imul(lineKey, 0x9e3779b9)
    ^ Math.imul(alongKey, 0x85ebca6b)
    ^ (vertical ? 0x51f15e : 0x2c1b3d)) >>> 0);
}

/** Deterministic roadside signs. Each candidate is generated from its world
 * line and along-coordinate, so two chunks examining the same boundary road
 * make the same choice. Only the chunk containing the sign centre owns it.
 * The facing vector points from the sign toward the road.
 */
export function roadSignPlacements({ ox = 0, oz = 0, chunkSize = CHUNK_SIZE, roadSpacing = ROAD_SPACING, seed = 1 } = {}) {
  const options = { ox, oz, chunkSize, roadSpacing, seed };
  if (!validChunkOptions(options)) return [];
  const placements = [];
  for (const vertical of [true, false]) {
    const lineOrigin = vertical ? ox : oz;
    const alongOrigin = vertical ? oz : ox;
    const lines = roadLinesForChunk(lineOrigin, chunkSize, roadSpacing);
    const samples = detailSamples(alongOrigin, alongOrigin + chunkSize, ROAD_DETAIL_DEFAULTS.signStart, ROAD_DETAIL_DEFAULTS.signSpacing);
    for (const line of lines) {
      const halfWidth = roadHalfWidthForLine(line);
      for (const along of samples) {
        const rng = signRandom(vertical, line, along, seed);
        const side = rng() < 0.5 ? -1 : 1;
        const kind = rng() < 0.72 ? 'speed' : 'warning';
        const offset = halfWidth + ROAD_DETAIL_DEFAULTS.signMargin;
        const x = vertical ? line + side * offset : along;
        const z = vertical ? along : line + side * offset;
        if (!ownedByChunk(x, z, ox, oz, chunkSize)) continue;
        if (nearGridIntersection(along, roadSpacing)) continue;
        if (distToRamps(x, z) < RAMP_HALF_WIDTH + 2) continue;
        const axis = vertical ? 'z' : 'x';
        const faceX = vertical ? -side : 0;
        const faceZ = vertical ? 0 : -side;
        const owner = ownerChunkKey(x, z, chunkSize);
        placements.push({
          id: `sign:${owner}:${vertical ? 'v' : 'h'}:${line}:${along}`,
          x, z, axis, roadChunkKey: roadChunkKey(vertical, line, x, z, chunkSize), ownerChunkKey: owner,
          faceX, faceZ, yaw: Math.atan2(faceX, faceZ), kind, side,
          width: kind === 'warning' ? 1.35 : 1.8,
          height: kind === 'warning' ? 1.35 : 1.1,
          poleHeight: 2.8,
        });
      }
    }
  }
  return placements;
}

/** Highway guardrails on both roadside edges. These are visual details only;
 * they do not alter the existing traffic graph, signals, or vehicle physics.
 */
export function roadBarrierPlacements({ ox = 0, oz = 0, chunkSize = CHUNK_SIZE, roadSpacing = ROAD_SPACING, seed = 1 } = {}) {
  const options = { ox, oz, chunkSize, roadSpacing, seed };
  if (!validChunkOptions(options)) return [];
  const placements = [];
  for (const vertical of [true, false]) {
    const lineOrigin = vertical ? ox : oz;
    const alongOrigin = vertical ? oz : ox;
    const lines = roadLinesForChunk(lineOrigin, chunkSize, roadSpacing).filter(isHighwayCoord);
    const samples = detailSamples(alongOrigin, alongOrigin + chunkSize, ROAD_DETAIL_DEFAULTS.barrierStart, ROAD_DETAIL_DEFAULTS.barrierSpacing);
    for (const line of lines) {
      const offset = roadHalfWidthForLine(line) + ROAD_DETAIL_DEFAULTS.barrierOffset;
      for (const side of [-1, 1]) for (const along of samples) {
        const x = vertical ? line + side * offset : along;
        const z = vertical ? along : line + side * offset;
        if (!ownedByChunk(x, z, ox, oz, chunkSize)) continue;
        if (nearGridIntersection(along, roadSpacing)) continue;
        if (distToRamps(x, z) < RAMP_HALF_WIDTH + 1.5) continue;
        const owner = ownerChunkKey(x, z, chunkSize);
        placements.push({
          id: `barrier:${owner}:${vertical ? 'v' : 'h'}:${line}:${along}:${side}`,
          x, z, axis: vertical ? 'z' : 'x', yaw: vertical ? 0 : Math.PI / 2,
          width: ROAD_DETAIL_DEFAULTS.barrierWidth,
          height: ROAD_DETAIL_DEFAULTS.barrierHeight,
          length: ROAD_DETAIL_DEFAULTS.barrierLength,
          roadChunkKey: roadChunkKey(vertical, line, x, z, chunkSize), ownerChunkKey: owner,
        });
      }
    }
  }
  return placements;
}

function polylineMetrics(points) {
  if (!validPoints(points)) return null;
  const cumulative = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    cumulative.push(total);
  }
  return Number.isFinite(total) && total > 0 ? { cumulative, total } : null;
}

function pointAtDistance(points, cumulative, total, distance) {
  const d = clamp(distance, 0, total);
  let i = 0;
  while (i < cumulative.length - 2 && cumulative[i + 1] < d) i++;
  const a = points[i], b = points[i + 1];
  const length = cumulative[i + 1] - cumulative[i];
  const t = length > 1e-9 ? (d - cumulative[i]) / length : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function slicePolyline(points, cumulative, total, start, end) {
  const a = clamp(start, 0, total), b = clamp(end, 0, total);
  if (b - a <= 1e-7) return [];
  const out = [pointAtDistance(points, cumulative, total, a)];
  for (let i = 1; i < points.length - 1; i++) {
    if (cumulative[i] > a + 1e-7 && cumulative[i] < b - 1e-7) out.push([points[i][0], points[i][1]]);
  }
  out.push(pointAtDistance(points, cumulative, total, b));
  return out;
}

/** Convert a centreline polyline into continuous edge ribbons or dashed
 * centre ribbons. `distanceOffset` is the world-distance at points[0]. Dash
 * positions are multiples of `dashPeriod` in that world-distance coordinate,
 * so adjacent chunks and intersection intervals retain the same phase.
 */
export function polylineMarkingSegments(points, {
  kind = 'center', offset = 0, width = ROAD_MARKING_DEFAULTS.centerWidth,
  dashPeriod = 0, dashLength = 0, distanceOffset = 0,
} = {}) {
  const metrics = polylineMetrics(points);
  if (!metrics || !Number.isFinite(offset) || !Number.isFinite(width) || width <= 0
      || !Number.isFinite(distanceOffset) || !['edge', 'center'].includes(kind)) return [];
  const { cumulative, total } = metrics;
  const make = (start, end) => {
    const segmentPoints = slicePolyline(points, cumulative, total, start, end);
    return segmentPoints.length >= 2 ? { kind, offset, width, points: segmentPoints, start, end } : null;
  };
  if (kind === 'edge' || dashPeriod === 0) {
    const segment = make(0, total);
    return segment ? [segment] : [];
  }
  if (!Number.isFinite(dashPeriod) || dashPeriod <= 0
      || !Number.isFinite(dashLength) || dashLength <= 0) return [];
  const period = dashPeriod, dash = Math.min(dashLength, period);
  const segments = [];
  const firstIndex = Math.floor(distanceOffset / period);
  const lastIndex = Math.floor((distanceOffset + total) / period);
  for (let index = firstIndex; index <= lastIndex && index - firstIndex < 100000; index++) {
    const globalStart = index * period;
    const start = Math.max(0, globalStart - distanceOffset);
    const end = Math.min(total, globalStart + dash - distanceOffset);
    const segment = make(start, end);
    if (segment) segments.push(segment);
  }
  return segments;
}

/** Return the two ribbon vertices for each centreline sample. The order is
 * -normal/+normal; with the renderer's index order this gives +Y normals for
 * straight roads and curved ramps alike.
 */
export function markingRibbonVertices(segment) {
  if (!segment || !validPoints(segment.points) || !Number.isFinite(segment.offset)
      || !Number.isFinite(segment.width) || segment.width <= 0) return [];
  const vertices = [];
  for (let i = 0; i < segment.points.length; i++) {
    const prev = segment.points[Math.max(0, i - 1)], next = segment.points[Math.min(segment.points.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1];
    const length = Math.hypot(dx, dz);
    if (!(length > 1e-9)) return [];
    dx /= length; dz /= length;
    const nx = -dz, nz = dx;
    const x = segment.points[i][0] + nx * segment.offset;
    const z = segment.points[i][1] + nz * segment.offset;
    const half = segment.width / 2;
    vertices.push([
      [x - nx * half, z - nz * half],
      [x + nx * half, z + nz * half],
    ]);
  }
  return vertices;
}

/** Sample distances match the shipped road ribbon's 15 m tessellation. */
export function roadSampleDistances(from, to, step = ROAD_MARKING_DEFAULTS.sampleStep) {
  if (![from, to, step].every(Number.isFinite) || to <= from || step <= 0) return [];
  const out = [];
  for (let d = from; d < to && out.length < 100000; d += step) out.push(d);
  out.push(to);
  return out;
}

/** Split a straight road at intersection boxes so markings do not cross or
 * z-fight with the perpendicular road. Coordinates remain world-based.
 */
export function roadMarkingIntervals(from, to, roadSpacing = ROAD_SPACING) {
  if (![from, to, roadSpacing].every(Number.isFinite) || to <= from || roadSpacing <= 0) return [];
  const clearance = ROAD_MARKING_DEFAULTS.intersectionClearance;
  const intervals = [];
  let cursor = from;
  const first = Math.floor((from - clearance) / roadSpacing) - 1;
  const last = Math.ceil((to + clearance) / roadSpacing) + 1;
  for (let k = first; k <= last && k - first < 100000; k++) {
    const center = k * roadSpacing;
    const crossingHalfWidth = roadHalfWidthForLine(center);
    const start = center - crossingHalfWidth - clearance;
    const end = center + crossingHalfWidth + clearance;
    if (end <= cursor || start >= to) continue;
    if (start > cursor) intervals.push([cursor, Math.min(start, to)]);
    cursor = Math.max(cursor, end);
    if (cursor >= to) break;
  }
  if (cursor < to) intervals.push([cursor, to]);
  return intervals.filter(([a, b]) => b - a > 1e-7);
}

/** Straight-road markings use the same centreline, half-width and LANE_OFFSET
 * as the shipped road ribbon and traffic follower. Edge lines are continuous;
 * the centre line is dashed and separates the two right-hand travel lanes.
 */
export function roadMarkingSegments(options = {}) {
  const { vertical, line, from, to, laneOffset = LANE_OFFSET, roadSpacing = ROAD_SPACING } = options;
  const halfWidth = options.halfWidth === undefined ? roadHalfWidthForLine(line) : options.halfWidth;
  if (typeof vertical !== 'boolean' || ![line, from, to, halfWidth, laneOffset, roadSpacing].every(Number.isFinite)
      || to <= from || halfWidth <= 0 || laneOffset < 0 || roadSpacing <= 0) return [];
  const edgeOffset = Math.max(0, halfWidth - ROAD_MARKING_DEFAULTS.edgeInset);
  const laneCenters = [-laneOffset, laneOffset];
  const centerOffset = (laneCenters[0] + laneCenters[1]) / 2;
  const samples = roadSampleDistances(from, to);
  const segments = [];
  for (const [intervalFrom, intervalTo] of roadMarkingIntervals(from, to, roadSpacing)) {
    const distances = [intervalFrom,
      ...samples.filter(d => d > intervalFrom + 1e-7 && d < intervalTo - 1e-7), intervalTo];
    const points = distances.map(d => vertical ? [line, d] : [d, line]);
    segments.push(
      ...polylineMarkingSegments(points, { kind: 'edge', offset: -edgeOffset, width: ROAD_MARKING_DEFAULTS.edgeWidth }),
      ...polylineMarkingSegments(points, { kind: 'edge', offset: edgeOffset, width: ROAD_MARKING_DEFAULTS.edgeWidth }),
      ...polylineMarkingSegments(points, {
        kind: 'center', offset: centerOffset, width: ROAD_MARKING_DEFAULTS.centerWidth,
        dashPeriod: ROAD_MARKING_DEFAULTS.dashPeriod, dashLength: ROAD_MARKING_DEFAULTS.dashLength,
        distanceOffset: intervalFrom,
      }),
    );
  }
  return segments.map(segment => ({
    ...segment, axis: vertical ? 'z' : 'x', vertical, line, halfWidth, laneOffset, laneCenters,
    roadFrom: from, roadTo: to, roadSpacing,
  }));
}

/** Ramp markings follow the actual arc polyline, including its curvature. */
export function rampMarkingSegments(arc) {
  if (!arc || !validPoints(arc.points)) return [];
  const edgeOffset = Math.max(0, RAMP_HALF_WIDTH - ROAD_MARKING_DEFAULTS.edgeInset);
  const segments = [
    ...polylineMarkingSegments(arc.points, { kind: 'edge', offset: -edgeOffset, width: ROAD_MARKING_DEFAULTS.edgeWidth }),
    ...polylineMarkingSegments(arc.points, { kind: 'edge', offset: edgeOffset, width: ROAD_MARKING_DEFAULTS.edgeWidth }),
    ...polylineMarkingSegments(arc.points, {
      kind: 'center', offset: 0, width: ROAD_MARKING_DEFAULTS.centerWidth,
      dashPeriod: ROAD_MARKING_DEFAULTS.dashPeriod, dashLength: ROAD_MARKING_DEFAULTS.dashLength,
    }),
  ];
  return segments.map(segment => ({ ...segment, axis: 'ramp', halfWidth: RAMP_HALF_WIDTH, laneOffset: LANE_OFFSET }));
}

/** Build rows shared by a road ribbon and its markings. Each row contains
 * the two actual ribbon vertices and their heights. The sampler interpolates
 * those same rows, preventing markings from floating above or sinking into
 * terrain/bridge decks between samples.
 */
export function makeRibbonSampler(points, halfWidth, sampleHeight) {
  if (!validPoints(points) || !Number.isFinite(halfWidth) || halfWidth <= 0 || typeof sampleHeight !== 'function') return null;
  const vertices = markingRibbonVertices({ points, offset: 0, width: halfWidth * 2 });
  if (!vertices.length) return null;
  const rows = [];
  for (let i = 0; i < points.length; i++) {
    const [a, b] = vertices[i];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const ay = sampleHeight(a[0], a[1]), by = sampleHeight(b[0], b[1]);
    if (!(length > 1e-9) || !Number.isFinite(ay) || !Number.isFinite(by)) return null;
    rows.push({
      center: [points[i][0], points[i][1]], normal: [dx / length, dz / length],
      a: { x: a[0], z: a[1], y: ay }, b: { x: b[0], z: b[1], y: by },
    });
  }
  function heightAt(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return NaN;
    let best = { distance: Infinity, index: 0, t: 0 };
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i].center, b = rows[i + 1].center;
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const length2 = dx * dx + dz * dz;
      if (!(length2 > 1e-12)) continue;
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / length2, 0, 1);
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const distance = (x - px) ** 2 + (z - pz) ** 2;
      if (distance < best.distance) best = { distance, index: i, t };
    }
    if (!Number.isFinite(best.distance)) return NaN;
    const r0 = rows[best.index], r1 = rows[best.index + 1], t = best.t;
    const cx = lerp(r0.center[0], r1.center[0], t), cz = lerp(r0.center[1], r1.center[1], t);
    let nx = lerp(r0.normal[0], r1.normal[0], t), nz = lerp(r0.normal[1], r1.normal[1], t);
    const normalLength = Math.hypot(nx, nz);
    if (normalLength > 1e-9) { nx /= normalLength; nz /= normalLength; }
    else { nx = r0.normal[0]; nz = r0.normal[1]; }
    const side = (x - cx) * nx + (z - cz) * nz;
    const fraction = clamp(0.5 + side / (2 * halfWidth), 0, 1);
    const y0 = lerp(r0.a.y, r0.b.y, fraction), y1 = lerp(r1.a.y, r1.b.y, fraction);
    return lerp(y0, y1, t);
  }
  return { rows, heightAt };
}

function detailLod(x, z, observer, quality, ranges) {
  const range = Object.prototype.hasOwnProperty.call(ranges, quality) ? ranges[quality] : ranges.medium;
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(observer?.x) || !Number.isFinite(observer?.z)) {
    return { distance: Infinity, visible: false, detail: 0, range };
  }
  const distance = Math.hypot(x - observer.x, z - observer.z);
  return { distance, visible: distance <= range, detail: distance <= range * 0.55 ? 1 : 0.5, range };
}

export function roadSignLod(sign, observer, quality = 'high') {
  return detailLod(sign?.x, sign?.z, observer, quality, ROAD_SIGN_RANGES);
}

export function roadBarrierLod(barrier, observer, quality = 'high') {
  return detailLod(barrier?.x, barrier?.z, observer, quality, ROAD_BARRIER_RANGES);
}

/** Retain details whose supporting road chunk is still loaded. `loadedChunks`
 * may be a Set or the renderer's Map; missing/invalid ownership fails closed.
 */
export function roadDetailLoadedEntries(entries, loadedChunks) {
  if (!Array.isArray(entries) || !loadedChunks || typeof loadedChunks.has !== 'function') return [];
  return entries.filter(entry => {
    const detail = entry?.sign || entry?.barrier || entry;
    return typeof detail?.roadChunkKey === 'string' && loadedChunks.has(detail.roadChunkKey);
  });
}

/** Select visible entries while preserving their deterministic input order. */
export function roadSignVisibleEntries(entries, observer, quality = 'high') {
  if (!Array.isArray(entries)) return [];
  return entries.filter(entry => roadSignLod(entry?.sign || entry, observer, quality).visible);
}

export function roadBarrierVisibleEntries(entries, observer, quality = 'high') {
  if (!Array.isArray(entries)) return [];
  return entries.filter(entry => roadBarrierLod(entry?.barrier || entry, observer, quality).visible);
}

export function roadMarkingLod(x, z, observer, quality = 'high') {
  return detailLod(x, z, observer, quality, ROAD_MARKING_RANGES);
}
