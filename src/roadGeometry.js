// Pure road-strip topology helpers. Keeping winding here makes the render
// geometry testable without a WebGL context.

/**
 * Return counter-clockwise, upward-facing triangles for a road ribbon.
 * Each cross-section contributes two vertices. Vertical ribbons run along Z
 * with vertices ordered -X/+X; horizontal ribbons run along X with vertices
 * ordered -Z/+Z. The two axes need opposite winding to face +Y.
 */
export function roadStripIndices(vertical, pointCount) {
  if (!Number.isInteger(pointCount) || pointCount < 2) return [];
  const indices = [];
  for (let i = 1; i < pointCount; i++) {
    const a = (i - 1) * 2;
    if (vertical) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  return indices;
}

/** Y component of the first triangle normal; positive means visible from above. */
export function roadStripNormalY(vertical) {
  const vertices = vertical
    ? [[-1, 0, 0], [1, 0, 0], [-1, 0, 1], [1, 0, 1]]
    : [[0, 0, -1], [0, 0, 1], [1, 0, -1], [1, 0, 1]];
  const [ia, ib, ic] = roadStripIndices(vertical, 2);
  const p = [vertices[ia], vertices[ib], vertices[ic]];
  const u = p[1].map((v, i) => v - p[0][i]);
  const v = p[2].map((x, i) => x - p[0][i]);
  const cross = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  return cross[1];
}
