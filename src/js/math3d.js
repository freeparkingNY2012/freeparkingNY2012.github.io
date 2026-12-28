// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
// Minimal 3D math for the WebGL2 renderer (column-major Mat4, plain arrays). Task 2.2.1.1.

export function mat4Identity() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function mat4Multiply(a, b) {
  // returns a*b
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  }
  return o;
}

export function mat4Perspective(fovYRad, aspect, near, far) {
  const f = 1 / Math.tan(fovYRad / 2);
  const o = new Float32Array(16);
  o[0] = f / aspect;
  o[5] = f;
  o[10] = (far + near) / (near - far);
  o[11] = -1;
  o[14] = (2 * far * near) / (near - far);
  return o;
}

export function mat4LookAt(eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz);
  if (l < 1e-6) { xx = 1; xy = 0; xz = 0; } else { xx /= l; xy /= l; xz /= l; }
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  const o = mat4Identity();
  o[0] = xx; o[1] = yx; o[2] = zx;
  o[4] = xy; o[5] = yy; o[6] = zy;
  o[8] = xz; o[9] = yz; o[10] = zz;
  o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  o[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  return o;
}

// Compose T * Ry(yaw) * Rx(pitch) * Rz(roll) * S — heading convention matches physics:
// forward = (sin yaw, 0, cos yaw). pitch>0 nose up, roll>0 right side down-ish (visual only).
export function mat4Compose(px, py, pz, yaw, pitch, roll, sx = 1, sy = 1, sz = 1) {
  const cy = Math.cos(yaw), syaw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry*Rx*Rz (rotation parts), computed explicitly
  const r00 = cy * cr + syaw * sp * sr, r01 = -cy * sr + syaw * sp * cr, r02 = syaw * cp;
  const r10 = cp * sr, r11 = cp * cr, r12 = -sp;
  const r20 = -syaw * cr + cy * sp * sr, r21 = syaw * sr + cy * sp * cr, r22 = cy * cp;
  const o = new Float32Array(16);
  o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx;
  o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy;
  o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz;
  o[12] = px; o[13] = py; o[14] = pz; o[15] = 1;
  return o;
}

export function mat4Transpose(m) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[r * 4 + c] = m[c * 4 + r];
  return o;
}

// Normal matrix = transpose(inverse(rotation 3x3)) approximated via cofactor transpose
// (valid direction transform for affine without shear when we pass upper 3x3 of model).
export function mat4Normal(m) {
  const a = m[0], b = m[4], c = m[8];
  const d = m[1], e = m[5], f = m[9];
  const g = m[2], h = m[6], i = m[10];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) return mat4Identity();
  const inv = 1 / det;
  const o = mat4Identity();
  // inverse = adjugate/det; normal matrix = transpose(inverse) => cofactor matrix / det
  o[0] = A * inv; o[1] = B * inv; o[2] = C * inv;
  o[4] = -(b * i - c * h) * inv; o[5] = (a * i - c * g) * inv; o[6] = -(a * h - b * g) * inv;
  o[8] = (b * f - c * e) * inv; o[9] = -(a * f - c * d) * inv; o[10] = (a * e - b * d) * inv;
  return o;
}

export function transformPoint(m, x, y, z) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
  ];
}
