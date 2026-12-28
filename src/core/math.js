// Drive America — core math library. Pure functions on plain arrays; DOM-free.
DA.math = (function () {
  "use strict";

  const V3 = {
    create(x, y, z) { return [x || 0, y || 0, z || 0]; },
    add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross(a, b) {
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
      ];
    },
    length(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    lengthSq(a) { return a[0] * a[0] + a[1] * a[1] + a[2] * a[2]; },
    normalize(a) {
      const len = V3.length(a);
      if (len < 1e-12) return [0, 0, 0];
      const inv = 1 / len;
      return [a[0] * inv, a[1] * inv, a[2] * inv];
    },
    distance(a, b) {
      const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    },
    lerp(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    },
    copy(a) { return [a[0], a[1], a[2]]; },
  };

  const V2 = {
    create(x, y) { return [x || 0, y || 0]; },
    length(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1]); },
    normalize(a) {
      const len = V2.length(a);
      if (len < 1e-12) return [0, 0];
      return [a[0] / len, a[1] / len];
    },
  };

  // Column-major 4x4 matrices (WebGL convention).
  const M4 = {
    identity() {
      return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    },
    multiply(a, b) {
      const out = new Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          out[c * 4 + r] =
            a[0 * 4 + r] * b[c * 4 + 0] +
            a[1 * 4 + r] * b[c * 4 + 1] +
            a[2 * 4 + r] * b[c * 4 + 2] +
            a[3 * 4 + r] * b[c * 4 + 3];
        }
      }
      return out;
    },
    perspective(fovyRad, aspect, near, far) {
      const f = 1 / Math.tan(fovyRad / 2);
      const nf = 1 / (near - far);
      return [
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0,
      ];
    },
    lookAt(eye, center, up) {
      const z = V3.normalize(V3.sub(eye, center));
      const x = V3.normalize(V3.cross(up, z));
      const y = V3.cross(z, x);
      return [
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -V3.dot(x, eye), -V3.dot(y, eye), -V3.dot(z, eye), 1,
      ];
    },
    translate(m, v) {
      const out = m.slice();
      out[12] = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12];
      out[13] = m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13];
      out[14] = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14];
      return out;
    },
    rotateY(m, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const out = m.slice();
      const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3];
      const m8 = m[8], m9 = m[9], m10 = m[10], m11 = m[11];
      out[0] = m0 * c - m8 * s; out[1] = m1 * c - m9 * s; out[2] = m2 * c - m10 * s; out[3] = m3 * c - m11 * s;
      out[8] = m0 * s + m8 * c; out[9] = m1 * s + m9 * c; out[10] = m2 * s + m10 * c; out[11] = m3 * s + m11 * c;
      return out;
    },
    scale(m, v) {
      const out = m.slice();
      out[0] *= v[0]; out[1] *= v[0]; out[2] *= v[0]; out[3] *= v[0];
      out[4] *= v[1]; out[5] *= v[1]; out[6] *= v[1]; out[7] *= v[1];
      out[8] *= v[2]; out[9] *= v[2]; out[10] *= v[2]; out[11] *= v[2];
      return out;
    },
    transformPoint(m, p) {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      const iw = w !== 0 ? 1 / w : 1;
      return [
        (m[0] * x + m[4] * y + m[8] * z + m[12]) * iw,
        (m[1] * x + m[5] * y + m[9] * z + m[13]) * iw,
        (m[2] * x + m[6] * y + m[10] * z + m[14]) * iw,
      ];
    },
  };

  const Q = {
    identity() { return [0, 0, 0, 1]; },
    fromAxisAngle(axis, rad) {
      const a = V3.normalize(axis);
      const s = Math.sin(rad / 2), c = Math.cos(rad / 2);
      return [a[0] * s, a[1] * s, a[2] * s, c];
    },
    multiply(a, b) {
      const x = a[0], y = a[1], z = a[2], w = a[3];
      const x2 = b[0], y2 = b[1], z2 = b[2], w2 = b[3];
      return [
        w * x2 + x * w2 + y * z2 - z * y2,
        w * y2 - x * z2 + y * w2 + z * x2,
        w * z2 + x * y2 - y * x2 + z * w2,
        w * w2 - x * x2 - y * y2 - z * z2,
      ];
    },
    normalize(q) {
      const len = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
      if (len < 1e-12) return [0, 0, 0, 1];
      const inv = 1 / len;
      return [q[0] * inv, q[1] * inv, q[2] * inv, q[3] * inv];
    },
  };

  const util = {
    clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    smoothstep(e0, e1, x) {
      const t = util.clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    },
    easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    approxEqual(a, b, eps) { return Math.abs(a - b) <= (eps === undefined ? 1e-9 : eps); },
    degToRad(d) { return d * Math.PI / 180; },
    radToDeg(r) { return r * 180 / Math.PI; },
  };

  return { V2, V3, M4, Q, util };
})();
