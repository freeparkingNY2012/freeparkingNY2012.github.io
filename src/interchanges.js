// Highway interchange ramp geometry (task 2.2.3.1, issue #11).
// Pure module — no three.js, no DOM. The shipped world is an infinite
// 180 m grid with wider "highway" lines every 720 m (see src/rng.js and
// isHighwayLine in src/main.js). At highway x highway crossings this
// module defines four curved quarter-circle ramps (one per quadrant)
// connecting the horizontal and vertical highway centrelines — a
// cloverleaf-lite turning connector set. Ramps are at grade in v1:
// ribbons conform to terrain like the straight road strips, and the
// same arcs drive surface/driving queries so geometry, collision
// surface and placement stay consistent (MASTER §11). Grade-separated
// bridges/tunnels remain deferred (documented limitation).

export const HIGHWAY_SPACING = 720;
export const RAMP_RADIUS = 60;
export const RAMP_HALF_WIDTH = 5.6;
export const RAMP_SEGMENTS = 14;

export function isHighwayCoord(v) {
  return Math.abs(((v % HIGHWAY_SPACING) + HIGHWAY_SPACING) % HIGHWAY_SPACING) < 1;
}

// The four surrounding 720 m lattice crossings that could affect a point.
export function interchangeCentersNear(x, z) {
  const i0 = Math.floor(x / HIGHWAY_SPACING) * HIGHWAY_SPACING;
  const j0 = Math.floor(z / HIGHWAY_SPACING) * HIGHWAY_SPACING;
  const out = [];
  for (const cx of [i0, i0 + HIGHWAY_SPACING])
    for (const cz of [j0, j0 + HIGHWAY_SPACING]) out.push({ x: cx, z: cz });
  return out;
}

// Ramp arcs for one crossing centre. Each arc: quarter circle of radius
// RAMP_RADIUS around the quadrant centre (cx±R, cz±R), from the
// horizontal highway centreline to the vertical highway centreline.
export function rampArcs(cx, cz, segments = RAMP_SEGMENTS) {
  const arcs = [];
  for (const u of [1, -1]) for (const v of [1, -1]) {
    const ccx = cx + u * RAMP_RADIUS, ccz = cz + v * RAMP_RADIUS;
    const phiA = -v * Math.PI / 2;
    const sweep = -u * v * Math.PI / 2;
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const phi = phiA + sweep * (i / segments);
      points.push([ccx + RAMP_RADIUS * Math.cos(phi), ccz + RAMP_RADIUS * Math.sin(phi)]);
    }
    arcs.push({
      quadrant: [u, v],
      center: [ccx, ccz],
      points,
      centroid: points[Math.floor(points.length / 2)],
      lengthApprox: RAMP_RADIUS * Math.PI / 2,
    });
  }
  return arcs;
}

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1e-9;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + dx * t, qz = az + dz * t;
  return Math.hypot(px - qx, pz - qz);
}

// Minimum distance from (x,z) to any ramp arc of the given centres.
// Early-outs when the point is far from every candidate crossing.
export function distToRamps(x, z, centers = interchangeCentersNear(x, z)) {
  let best = Infinity;
  for (const c of centers) {
    if (Math.hypot(x - c.x, z - c.z) > RAMP_RADIUS * 2.2) continue;
    for (const arc of rampArcs(c.x, c.z)) {
      for (let i = 0; i + 1 < arc.points.length; i++) {
        const d = distToSeg(x, z, arc.points[i][0], arc.points[i][1], arc.points[i + 1][0], arc.points[i + 1][1]);
        if (d < best) best = d;
      }
      if (best === 0) return 0;
    }
  }
  return best;
}

export function isOnRamp(x, z, halfWidth = RAMP_HALF_WIDTH) {
  return distToRamps(x, z) <= halfWidth;
}
