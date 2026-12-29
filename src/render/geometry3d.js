// Drive America — procedural geometry builders and 3x3/4x4 transform helpers
// (tasks 3.3.x, 3.4.x, 5.x geometry inventory). Produces interleaved meshes for
// the WebGL2 renderer: terrain patches, road ribbons with crown, buildings,
// trees, poles, signage, and vehicles. DOM-free and pure: the headless harness
// can build and validate every mesh without a GPU.
DA.renderGeo3D = (function () {
  "use strict";

  const B = () => DA.renderBuffer;

  // ---------- materials (vertex colours, linear-ish 0..1) ------------------
  const COLORS = {
    asphalt: [0.185, 0.19, 0.205],
    asphaltWet: [0.085, 0.09, 0.108],
    shoulder: [0.3, 0.285, 0.255],
    paintWhite: [0.94, 0.95, 0.92],
    paintYellow: [0.82, 0.67, 0.18],
    grass: [0.185, 0.30, 0.145],
    grassDry: [0.4, 0.37, 0.2],
    forest: [0.09, 0.20, 0.10],
    dirt: [0.30, 0.24, 0.16],
    sand: [0.6, 0.54, 0.37],
    rock: [0.45, 0.44, 0.43],
    snow: [0.86, 0.88, 0.92],
    water: [0.05, 0.13, 0.20],
    concrete: [0.42, 0.42, 0.40],
    trunk: [0.22, 0.15, 0.09],
    pine: [0.07, 0.18, 0.10],
    leaf: [0.22, 0.34, 0.12],
    metal: [0.35, 0.37, 0.42],
    glass: [0.25, 0.34, 0.42],
    signGreen: [0.05, 0.28, 0.14],
    signBlue: [0.06, 0.16, 0.38],
    signWhite: [0.88, 0.88, 0.86],
    lightRed: [0.75, 0.05, 0.05],
    lightAmber: [0.85, 0.5, 0.08],
    lightWhite: [0.95, 0.95, 0.92],
    tire: [0.06, 0.06, 0.07],
    curb: [0.55, 0.55, 0.53],
  };

  const BUILDING_TONES = [
    [0.44, 0.44, 0.46], [0.50, 0.46, 0.42], [0.36, 0.38, 0.42],
    [0.42, 0.36, 0.34], [0.30, 0.32, 0.34], [0.55, 0.52, 0.48],
  ];

  // ---------- transforms ---------------------------------------------------
  // Post-multiply rotation about the local X axis: mixes columns 1 and 2.
  // (It previously mixed columns 2 and 3, which rotated the translation column
  // and the w row instead of the basis, so every pitched/spun mesh - vehicle
  // wheels above all - was blown up to hundreds of metres and flung across the
  // sky.)
  function rotX(m, rad) {
    const s = Math.sin(rad), c = Math.cos(rad), out = m.slice();
    for (let i = 0; i < 4; i++) {
      const a = m[4 + i], b = m[8 + i];
      out[4 + i] = a * c + b * s;
      out[8 + i] = b * c - a * s;
    }
    return out;
  }

  function rotZ(m, rad) {
    const s = Math.sin(rad), c = Math.cos(rad), out = m.slice();
    for (let i = 0; i < 4; i++) {
      const a = m[i], b = m[4 + i];
      out[i] = a * c + b * s;
      out[4 + i] = b * c - a * s;
    }
    return out;
  }

  // Column-major TRS with yaw (Y), then pitch (X), then roll (Z).
  function compose(trs) {
    const M = DA.math.M4;
    let m = M.identity();
    m = M.translate(m, [trs.x || 0, trs.y || 0, trs.z || 0]);
    m = M.rotateY(m, trs.yaw || 0);
    if (trs.pitch) m = rotX(m, trs.pitch);
    if (trs.roll) m = rotZ(m, trs.roll);
    const s = trs.scale;
    if (s) m = M.scale(m, Array.isArray(s) ? s : [s, s, s]);
    return m;
  }

  function applyTRS(v, trs, opts) {
    const o = opts || {};
    // scale -> roll -> pitch -> yaw -> translate (matches compose order)
    let [x, y, z] = v;
    const s = o.noScale ? null : trs.scale;
    if (s) {
      const sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
      x *= sx; y *= sy; z *= sz;
    }
    if (trs.roll) {
      const c = Math.cos(trs.roll), si = Math.sin(trs.roll);
      const nx = x * c - y * si, ny = x * si + y * c;
      x = nx; y = ny;
    }
    if (trs.pitch) {
      const c = Math.cos(trs.pitch), si = Math.sin(trs.pitch);
      const ny = y * c + z * si, nz = z * c - y * si;
      y = ny; z = nz;
    }
    if (trs.yaw) {
      const c = Math.cos(trs.yaw), si = Math.sin(trs.yaw);
      const nx = x * c + z * si, nz = z * c - x * si;
      x = nx; z = nz;
    }
    return [x + (o.noTranslate ? 0 : (trs.x || 0)), y + (o.noTranslate ? 0 : (trs.y || 0)), z + (o.noTranslate ? 0 : (trs.z || 0))];
  }

  // Append `src` geometry transformed by `trs` into `dst`.
  function append(dst, src, trs) {
    const nv = B().FLOATS_PER_VERTEX;
    const base = dst.vertices.length / nv;
    const t = trs || {};
    for (let i = 0; i < src.vertices.length; i += nv) {
      const p = applyTRS([src.vertices[i], src.vertices[i + 1], src.vertices[i + 2]], t);
      const n = applyTRS([src.vertices[i + 3], src.vertices[i + 4], src.vertices[i + 5]], t, { noScale: true, noTranslate: true });
      dst.vertices.push(
        p[0], p[1], p[2],
        n[0], n[1], n[2],
        src.vertices[i + 6], src.vertices[i + 7], src.vertices[i + 8],
        src.vertices[i + 9], src.vertices[i + 10]
      );
      B().growBounds(dst, p[0], p[1], p[2]);
    }
    for (let i = 0; i < src.indices.length; i++) dst.indices.push(base + src.indices[i]);
    return dst;
  }

  function appendColored(dst, src, trs, colorOverride) {
    const nv = B().FLOATS_PER_VERTEX;
    const base = dst.vertices.length / nv;
    for (let i = 0; i < src.vertices.length; i += nv) {
      const p = trs ? applyTRS([src.vertices[i], src.vertices[i + 1], src.vertices[i + 2]], trs)
        : [src.vertices[i], src.vertices[i + 1], src.vertices[i + 2]];
      const c = colorOverride || [src.vertices[i + 6], src.vertices[i + 7], src.vertices[i + 8]];
      dst.vertices.push(p[0], p[1], p[2], src.vertices[i + 3], src.vertices[i + 4], src.vertices[i + 5], c[0], c[1], c[2], src.vertices[i + 9], src.vertices[i + 10]);
      B().growBounds(dst, p[0], p[1], p[2]);
    }
    for (let i = 0; i < src.indices.length; i++) dst.indices.push(base + src.indices[i]);
    return dst;
  }

  // ---------- primitives ---------------------------------------------------
  function quadXZ(cx, cz, halfX, halfZ, y, color, name) {
    const geo = B().emptyGeo(name || "quad");
    const nv = B().pushVertex;
    nv(geo, cx - halfX, y, cz - halfZ, 0, 1, 0, color[0], color[1], color[2], 0, 0);
    nv(geo, cx + halfX, y, cz - halfZ, 0, 1, 0, color[0], color[1], color[2], 1, 0);
    nv(geo, cx + halfX, y, cz + halfZ, 0, 1, 0, color[0], color[1], color[2], 1, 1);
    nv(geo, cx - halfX, y, cz + halfZ, 0, 1, 0, color[0], color[1], color[2], 0, 1);
    geo.indices.push(0, 2, 1, 0, 3, 2);
    for (let i = 0; i < 4; i++) B().growBounds(geo, geo.vertices[i * 11], y, geo.vertices[i * 11 + 2]);
    return geo;
  }

  // Axis-aligned box centred on (cx,cy,cz) with per-face shading baked in.
  function box(w, h, d, color, opts) {
    const o = opts || {};
    const geo = B().emptyGeo(o.name || "box");
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    const faces = [
      // +Y (roof)
      { n: [0, 1, 0], k: 1.0, v: [[-hw, hh, -hd], [hw, hh, -hd], [hw, hh, hd], [-hw, hh, hd]] },
      // -Y (bottom)
      { n: [0, -1, 0], k: 0.42, v: [[-hw, -hh, hd], [hw, -hh, hd], [hw, -hh, -hd], [-hw, -hh, -hd]] },
      // +Z front
      { n: [0, 0, 1], k: 0.84, v: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
      // -Z back
      { n: [0, 0, -1], k: 0.70, v: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
      // +X right
      { n: [1, 0, 0], k: 0.76, v: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
      // -X left
      { n: [-1, 0, 0], k: 0.64, v: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] },
    ];
    for (const f of faces) {
      const c = o.faceColors ? o.faceColors(f.n) : shade(color, f.k);
      const base = geo.vertices.length / 11;
      for (let i = 0; i < 4; i++) {
        const v = f.v[i];
        B().pushVertex(geo, v[0], v[1], v[2], f.n[0], f.n[1], f.n[2], c[0], c[1], c[2], i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0);
        B().growBounds(geo, v[0], v[1], v[2]);
      }
      geo.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    return geo;
  }

  // A pyramid roof (4 tris) sitting on a box footprint.
  function roof(w, d, height, color) {
    const geo = B().emptyGeo("roof");
    const hw = w / 2, hd = d / 2;
    const ring = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]];
    const apex = [0, height, 0];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      const n = DA.math.V3.normalize(DA.math.V3.cross(DA.math.V3.sub(b, a), DA.math.V3.sub(apex, a)));
      const k = 0.6 + 0.4 * n[1];
      const base = geo.vertices.length / 11;
      const pts = [a, b, apex];
      for (const p of pts) {
        B().pushVertex(geo, p[0], p[1], p[2], n[0], n[1], n[2], color[0] * k, color[1] * k, color[2] * k, 0, 0);
        B().growBounds(geo, p[0], p[1], p[2]);
      }
      geo.indices.push(base, base + 1, base + 2);
    }
    return geo;
  }

  // Low-poly cylinder along +Y (wheels, poles, pylons).
  function cylinder(radius, height, segments, color, opts) {
    const o = opts || {};
    const seg = Math.max(3, segments || 8);
    const geo = B().emptyGeo(o.name || "cylinder");
    const hh = height / 2;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
      const nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
      const k = 0.55 + 0.45 * Math.max(0, nx * 0.6 + 0.4);
      const base = geo.vertices.length / 11;
      B().pushVertex(geo, x0, -hh, z0, nx, 0, nz, color[0] * k, color[1] * k, color[2] * k, i / seg, 0);
      B().pushVertex(geo, x1, -hh, z1, nx, 0, nz, color[0] * k, color[1] * k, color[2] * k, (i + 1) / seg, 0);
      B().pushVertex(geo, x1, hh, z1, nx, 0, nz, color[0] * k, color[1] * k, color[2] * k, (i + 1) / seg, 1);
      B().pushVertex(geo, x0, hh, z0, nx, 0, nz, color[0] * k, color[1] * k, color[2] * k, i / seg, 1);
      for (const p of [[x0, -hh, z0], [x1, -hh, z1], [x1, hh, z1], [x0, hh, z0]]) B().growBounds(geo, p[0], p[1], p[2]);
      geo.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
      if (o.caps !== false) {
        // top + bottom caps (fan around the axis)
        const cTop = geo.vertices.length / 11;
        B().pushVertex(geo, 0, hh, 0, 0, 1, 0, color[0], color[1], color[2], 0.5, 0.5);
        B().pushVertex(geo, x0, hh, z0, 0, 1, 0, color[0], color[1], color[2], 0, 0);
        B().pushVertex(geo, x1, hh, z1, 0, 1, 0, color[0], color[1], color[2], 1, 0);
        geo.indices.push(cTop, cTop + 1, cTop + 2);
        const cBot = geo.vertices.length / 11;
        B().pushVertex(geo, 0, -hh, 0, 0, -1, 0, color[0] * 0.5, color[1] * 0.5, color[2] * 0.5, 0.5, 0.5);
        B().pushVertex(geo, x1, -hh, z1, 0, -1, 0, color[0] * 0.5, color[1] * 0.5, color[2] * 0.5, 1, 0);
        B().pushVertex(geo, x0, -hh, z0, 0, -1, 0, color[0] * 0.5, color[1] * 0.5, color[2] * 0.5, 0, 0);
        geo.indices.push(cBot, cBot + 1, cBot + 2);
      }
    }
    return geo;
  }

  // Stacked cones: a conifer.
  function pineTree(height, color) {
    const geo = B().emptyGeo("pine");
    const trunkH = height * 0.28;
    append(geo, cylinder(height * 0.05, trunkH, 5, COLORS.trunk), { y: trunkH / 2 });
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const coneH = height * (0.42 - 0.08 * i);
      const coneR = height * (0.30 - 0.07 * i);
      const cone = B().emptyGeo("cone");
      const seg = 7;
      const apexY = coneH;
      for (let s = 0; s < seg; s++) {
        const a0 = (s / seg) * Math.PI * 2, a1 = ((s + 1) / seg) * Math.PI * 2;
        const x0 = Math.cos(a0) * coneR, z0 = Math.sin(a0) * coneR;
        const x1 = Math.cos(a1) * coneR, z1 = Math.sin(a1) * coneR;
        const n = DA.math.V3.normalize(DA.math.V3.cross([x1 - x0, 0, z1 - z0], [-x0, apexY, -z0]));
        const k = 0.65 + 0.5 * Math.max(0, n[1]);
        const base = cone.vertices.length / 11;
        B().pushVertex(cone, x0, 0, z0, n[0], n[1], n[2], color[0] * k, color[1] * k, color[2] * k, 0, 0);
        B().pushVertex(cone, x1, 0, z1, n[0], n[1], n[2], color[0] * k, color[1] * k, color[2] * k, 1, 0);
        B().pushVertex(cone, 0, apexY, 0, n[0], n[1], n[2], color[0], color[1], color[2], 0.5, 1);
        cone.indices.push(base, base + 1, base + 2);
        for (const p of [[x0, 0, z0], [x1, 0, z1], [0, apexY, 0]]) B().growBounds(cone, p[0], p[1], p[2]);
      }
      append(geo, cone, { y: trunkH + t * height * 0.3 });
    }
    return geo;
  }

  // Rounded-canopy broadleaf tree.
  function roundTree(height, color) {
    const geo = B().emptyGeo("tree");
    const trunkH = height * 0.45;
    append(geo, cylinder(height * 0.06, trunkH, 5, COLORS.trunk), { y: trunkH / 2 });
    const r = height * 0.34;
    const canopy = box(r * 1.9, r * 1.7, r * 1.9, color, { name: "canopy" });
    append(geo, canopy, { y: trunkH + r * 0.75 });
    return geo;
  }

  // ---------- terrain patch ------------------------------------------------
  // Grid heightfield patch with per-vertex biome colouring.
  function terrainPatch(sampleHeight, sampleColor, x0, z0, size, cells) {
    const geo = B().emptyGeo("terrain");
    const n = Math.max(2, cells);
    const step = size / n;
    const heights = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        heights[j * (n + 1) + i] = sampleHeight(x0 + i * step, z0 + j * step);
      }
    }
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = x0 + i * step, z = z0 + j * step;
        const y = heights[j * (n + 1) + i];
        const hl = heights[j * (n + 1) + Math.max(0, i - 1)];
        const hr = heights[j * (n + 1) + Math.min(n, i + 1)];
        const hd = heights[Math.max(0, j - 1) * (n + 1) + i];
        const hu = heights[Math.min(n, j + 1) * (n + 1) + i];
        const nrm = DA.math.V3.normalize([hl - hr, 2 * step, hd - hu]);
        const c = sampleColor(x, y, z, nrm);
        B().pushVertex(geo, x, y, z, nrm[0], nrm[1], nrm[2], c[0], c[1], c[2], i / n, j / n);
        B().growBounds(geo, x, y, z);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, b = a + 1, c = a + (n + 1), d = c + 1;
        geo.indices.push(a, c, b, b, c, d);
      }
    }
    return geo;
  }

  // ---------- road ribbon --------------------------------------------------
  // Paved band along a straight segment with crown + banked shoulder taper.
  // Local frame: forward = (sin a, 0, cos a); right = (cos a, 0, -sin a).
  function roadRibbon(from, to, halfWidth, elevFrom, elevTo, color, opts) {
    const o = opts || {};
    const geo = B().emptyGeo("road");
    const dx = to.x - from.x, dz = to.y - from.y;
    const len = Math.hypot(dx, dz) || 1e-6;
    const fx = dx / len, fz = dz / len;
    const rx = -fz, rz = fx; // left-hand perpendicular
    const crown = o.crown === undefined ? 0.12 : o.crown;
    const taper = o.taper || 0; // extra outer band (gravel shoulder)
    const nSub = Math.max(1, Math.round(len / 24));
    const push = (px, py, pz, c, u, v) => {
      B().pushVertex(geo, px, py, pz, 0, 1, 0, c[0], c[1], c[2], u, v);
      B().growBounds(geo, px, py, pz);
    };
    let prevBase = 0;
    // opts.elevAt(x, z) samples the finished ground exactly. Without it the
    // ribbon lerps linearly between two endpoints, which on a long segment
    // spanning a valley leaves the road floating in mid air.
    const elevAt = o.elevAt;
    for (let i = 0; i <= nSub; i++) {
      const t = i / nSub;
      const cx = from.x + dx * t, cz = from.y + dz * t;
      const elev = elevAt ? elevAt(cx, cz) : elevFrom + (elevTo - elevFrom) * t;
      const hw = halfWidth;
      const outer = hw + taper;
      const base = geo.vertices.length / 11;
      if (i === 0) prevBase = base;
      // vertex ring: [-outer, -hw, 0, +hw, +outer]
      const shoulderC = o.shoulderColor || COLORS.shoulder;
      push(cx - rx * outer - fx * 0, elev - 0.08, cz - rz * outer - fz * 0, shoulderC, 0, t);
      push(cx - rx * hw, elev + crown * 0.35, cz - rz * hw, color, 0.08, t);
      push(cx, elev + crown, cz, color, 0.5, t);
      push(cx + rx * hw, elev + crown * 0.35, cz + rz * hw, color, 0.92, t);
      push(cx + rx * outer, elev - 0.08, cz + rz * outer, shoulderC, 1, t);
      const prev = i === 0 ? base : prevBase;
      for (let q = 0; q < 4; q++) {
        geo.indices.push(prev + q, prev + q + 1, base + q + 1);
        geo.indices.push(prev + q, base + q + 1, base + q);
      }
      prevBase = base;
    }
    return geo;
  }

  // Flat lane-marking strip (dashed centre lines, solid edge lines).
  function markingStrip(from, to, offset, width, y, color, dash, gap, opts) {
    const o = opts || {};
    const geo = B().emptyGeo("marking");
    const dx = to.x - from.x, dz = to.y - from.y;
    const len = Math.hypot(dx, dz) || 1e-6;
    const fx = dx / len, fz = dz / len;
    const rx = -fz, rz = fx;
    const px = from.x + rx * offset, pz = from.y + rz * offset;
    const qx = to.x + rx * offset, qz = to.y + rz * offset;
    const hw = width / 2;
    const stepLen = dash + gap;
    const elevAt = o.elevAt;
    // o.inset trims both ends so edge lines and dashes stop short of the
    // intersection instead of scribbling across the crossing road.
    const d0 = Math.min(len * 0.45, Math.max(0, o.inset || 0));
    const usable = Math.max(0.5, len - 2 * d0);
    // Solid lines (gap 0) still get segmented when a height function is given,
    // otherwise an edge line across a hill is one flat plank.
    const count = gap > 0 ? Math.max(1, Math.floor(usable / stepLen))
      : (elevAt ? Math.max(1, Math.round(usable / 20)) : 1);
    const pieceLen = gap > 0 ? stepLen : usable / count;
    for (let i = 0; i < count; i++) {
      const u0 = gap > 0 ? (i * stepLen) / usable : (i * pieceLen) / usable;
      const u1 = gap > 0 ? Math.min(usable, i * stepLen + dash) / usable : Math.min(usable, (i + 1) * pieceLen) / usable;
      const t0 = (d0 + u0 * usable) / len;
      const t1 = (d0 + u1 * usable) / len;
      const ax = px + (qx - px) * t0, az = pz + (qz - pz) * t0;
      const bx = px + (qx - px) * t1, bz = pz + (qz - pz) * t1;
      const base = geo.vertices.length / 11;
      const pts = [
        [ax - rx * hw, az - rz * hw], [ax + rx * hw, az + rz * hw],
        [bx + rx * hw, bz + rz * hw], [bx - rx * hw, bz - rz * hw],
      ];
      for (const p of pts) {
        const py = elevAt ? elevAt(p[0], p[1]) : y;
        B().pushVertex(geo, p[0], py, p[1], 0, 1, 0, color[0], color[1], color[2], 0, 0);
        B().growBounds(geo, p[0], py, p[1]);
      }
      geo.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    return geo;
  }

  // ---------- vehicles -----------------------------------------------------
  // A stylised car: body, cabin, four wheels, glass, lights. Origin at the
  // ground contact centre, forward along -Z (world convention).
  function carMesh(spec, paint) {
    const len = spec.length || 4.6, wid = spec.width || 1.85, hei = spec.height || 1.42;
    const geo = B().emptyGeo("car");
    const body = box(wid, hei * 0.52, len, paint, { name: "body" });
    append(geo, body, { y: hei * 0.42 });
    const cabinLen = len * (spec.cabin === undefined ? 0.46 : spec.cabin);
    const cabin = box(wid * 0.88, hei * 0.42, cabinLen, COLORS.glass, {
      name: "cabin",
      faceColors: (n) => (n[1] > 0.5 ? [paint[0] * 0.7, paint[1] * 0.7, paint[2] * 0.7] : [0.16, 0.22, 0.28]),
    });
    append(geo, cabin, { y: hei * 0.68, z: len * 0.04 });
    // bumpers / splitter
    append(geo, box(wid * 0.96, hei * 0.14, len * 0.1, [paint[0] * 0.55, paint[1] * 0.55, paint[2] * 0.55]), { y: hei * 0.16, z: -len * 0.46 });
    append(geo, box(wid * 0.96, hei * 0.14, len * 0.1, [paint[0] * 0.55, paint[1] * 0.55, paint[2] * 0.55]), { y: hei * 0.16, z: len * 0.46 });
    return geo;
  }

  function wheelMesh(radius, width) {
    return cylinder(radius, width, 10, COLORS.tire, { name: "wheel" });
  }

  // ---------- props --------------------------------------------------------
  function streetPole(height) {
    const geo = B().emptyGeo("pole");
    append(geo, cylinder(0.12, height, 6, COLORS.metal), { y: height / 2 });
    append(geo, box(1.6, 0.16, 0.3, COLORS.metal), { x: 0.7, y: height - 0.1, z: 0 });
    append(geo, box(0.7, 0.18, 0.42, COLORS.lightAmber), { x: 1.4, y: height - 0.24, z: 0 });
    return geo;
  }

  function signBoard(kind, width, height, textTone) {
    const geo = B().emptyGeo("sign");
    const face = kind === "guide" ? COLORS.signGreen : kind === "service" ? COLORS.signBlue : COLORS.signWhite;
    append(geo, box(width, height, 0.14, face), { y: height / 2 + 2.2 });
    append(geo, box(width * 0.94, height * 0.86, 0.06, textTone || COLORS.signWhite), { y: height / 2 + 2.2, z: -0.09 });
    append(geo, cylinder(0.09, 2.2, 5, COLORS.metal), { y: 1.1 });
    return geo;
  }

  function guardrailPost() {
    const geo = B().emptyGeo("guardrail");
    append(geo, box(0.12, 0.85, 0.12, COLORS.metal), { y: 0.42 });
    append(geo, box(0.1, 0.24, 3.2, COLORS.curb), { y: 0.7 });
    return geo;
  }

  function house(width, depth, height, tone) {
    const geo = B().emptyGeo("house");
    append(geo, box(width, height, depth, tone), { y: height / 2 });
    append(geo, roof(width * 1.1, depth * 1.1, height * 0.5, [tone[0] * 0.6, tone[1] * 0.6, tone[2] * 0.62]), { y: height });
    append(geo, box(width * 0.22, height * 0.55, 0.12, [0.16, 0.12, 0.1]), { x: -width * 0.2, y: height * 0.28, z: -depth / 2 - 0.02 });
    return geo;
  }

  function tower(width, depth, height, tone, floors) {
    const geo = B().emptyGeo("tower");
    const f = Math.max(2, floors || Math.round(height / 3.4));
    const bandH = height / f;
    for (let i = 0; i < f; i++) {
      const lit = (i * 7 + Math.round(width * 3)) % 3;
      const glass = lit === 0 ? [0.12, 0.14, 0.18] : lit === 1 ? [0.3, 0.32, 0.34] : [0.2, 0.19, 0.16];
      append(geo, box(width, bandH * 0.82, depth, tone, {
        name: "floor",
        faceColors: (n) => (n[1] > 0.5 ? [tone[0] * 0.8, tone[1] * 0.8, tone[2] * 0.8] : glass),
      }), { y: bandH * (i + 0.5) });
    }
    append(geo, box(width * 0.3, height * 0.08, depth * 0.3, COLORS.metal), { y: height + bandH * 0.04 });
    return geo;
  }

  // Latitude/longitude sphere for the sky dome (inward-facing not required:
  // back-face culling is disabled for the dome draw).
  function uvSphere(radius, stacks, slices) {
    const geo = B().emptyGeo("sphere");
    const st = Math.max(4, stacks || 12), sl = Math.max(6, slices || 18);
    for (let i = 0; i <= st; i++) {
      const phi = (i / st) * Math.PI;
      const y = Math.cos(phi), r = Math.sin(phi);
      for (let j = 0; j <= sl; j++) {
        const th = (j / sl) * Math.PI * 2;
        const x = Math.cos(th) * r, z = Math.sin(th) * r;
        B().pushVertex(geo, x * radius, y * radius, z * radius, x, y, z, 1, 1, 1, j / sl, i / st);
        B().growBounds(geo, x * radius, y * radius, z * radius);
      }
    }
    for (let i = 0; i < st; i++) {
      for (let j = 0; j < sl; j++) {
        const a = i * (sl + 1) + j, b = a + 1, c = a + (sl + 1), d = c + 1;
        geo.indices.push(a, c, b, b, c, d);
      }
    }
    return geo;
  }

  return {
    COLORS, BUILDING_TONES, compose, applyTRS, rotX, rotZ, append, appendColored,
    quadXZ, box, roof, cylinder, pineTree, roundTree, terrainPatch, roadRibbon,
    markingStrip, carMesh, wheelMesh, streetPole, signBoard, guardrailPost, house, tower,
    uvSphere,
  };
})();
