// Pure curved road-centerline geometry for ring/arterial connectors.
// No DOM or renderer dependency: the same samples feed world roads, graph
// edges, spatial surface queries, and deterministic tests.

function finitePoint(p, label) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) {
    throw new Error(`${label} must have finite x/z coordinates`);
  }
  return { x: p.x, z: p.z };
}
function unit(x, z, fallback = { x: 1, z: 0 }) {
  const length = Math.hypot(x, z);
  return length > 1e-9 ? { x: x / length, z: z / length } : { ...fallback };
}
function cubic(a, b, c, d, t) {
  const u = 1 - t;
  const aa = u * u * u, bb = 3 * u * u * t, cc = 3 * u * t * t, dd = t * t * t;
  return { x: a.x * aa + b.x * bb + c.x * cc + d.x * dd, z: a.z * aa + b.z * bb + c.z * cc + d.z * dd };
}
export function connectorLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return length;
}

/**
 * Sample a cubic connector between two road centerline endpoints. Tangents are
 * optional unit-ish directions; the caller supplies road-aligned tangents.
 * `bend` is a deterministic fraction of endpoint distance and bows both
 * controls to one side without moving either endpoint.
 */
export function makeCurvedConnector(start, end, {
  startTangent = null, endTangent = null, bend = 0, segments = null,
} = {}) {
  const a = finitePoint(start, 'start'), d = finitePoint(end, 'end');
  const dx = d.x - a.x, dz = d.z - a.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-6) throw new Error('connector endpoints must be distinct');
  if (!Number.isFinite(bend)) throw new Error('bend must be finite');
  const chord = unit(dx, dz);
  const first = unit(startTangent?.x ?? dx, startTangent?.z ?? dz, chord);
  const last = unit(endTangent?.x ?? dx, endTangent?.z ?? dz, chord);
  const handle = Math.max(18, Math.min(140, distance * 0.38));
  const perpendicular = { x: -chord.z, z: chord.x };
  const bow = bend * distance * 0.22;
  const b = { x: a.x + first.x * handle + perpendicular.x * bow, z: a.z + first.z * handle + perpendicular.z * bow };
  const c = { x: d.x - last.x * handle + perpendicular.x * bow, z: d.z - last.z * handle + perpendicular.z * bow };
  const count = segments == null ? Math.max(6, Math.min(24, Math.ceil(distance / 35))) : segments;
  if (!Number.isInteger(count) || count < 1) throw new Error('segments must be a positive integer');
  const points = [];
  for (let i = 0; i <= count; i++) points.push(cubic(a, b, c, d, i / count));
  // Preserve exact endpoint identity for graph-node and surface lookups.
  points[0] = { ...a }; points[points.length - 1] = { ...d };
  return { points, length: connectorLength(points), distance, bend };
}
