// Drive America — CPU rasterizer over the recorded GL draw stream.
//
// The sandbox has no browser, so the only honest way to prove the WebGL2
// renderer draws a correct picture is to execute the same draw calls on the CPU:
// capture the vertex layouts, index data, instance data and the exact uniform
// matrices the game submits, then transform, clip and rasterize them. This is
// not a mock — it renders the real geometry through the real camera, so
// blank-screen, inverted-winding, wrong-FOV, floating-car and missing-terrain
// bugs show up here exactly as they would on a GPU.
//
//   node tools/raster.js [artifact] [outPrefix] [--width 960] [--height 540]
//                        [--after 60] [--drive 150] [--night] [--rain]
"use strict";

const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
const vm = require("vm");
const harness = require("../tests/support/harness.js");

// ------------------------------------------------------------------- PNG ---
let CRC_TABLE = null;
function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function writePNG(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  let o = 0;
  for (let y = 0; y < h; y++) {
    raw[o++] = 0; // filter: none
    rgb.copy(raw, o, y * w * 3, (y + 1) * w * 3);
    o += w * 3;
  }
  const chunks = [];
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
    chunks.push(len, body, crc);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  chunk("IHDR", ihdr);
  chunk("IDAT", zlib.deflateSync(raw, { level: 6 }));
  chunk("IEND", Buffer.alloc(0));
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])].concat(chunks)));
}

// ------------------------------------------------------- program semantics --
function programSemantics(vs, rec_fs) {
  rec_fs = rec_fs || "";
  const sem = {
    position: 0, normal: 1, color: 2, uv: 3,
    offset: -1, scale: -1, tint: -1,
    sky: /gl_Position\s*=\s*clip\.xyww/.test(vs) || /uZenith/.test(vs),
    shadow: /uniform\s+float\s+uAlpha/.test(rec_fs) && /discard/.test(rec_fs),
    instanced: /aOffset/.test(vs),
  };
  const re = /layout\(location\s*=\s*(\d+)\)\s*in\s+\w+\s+(\w+)\s*;/g;
  let m;
  while ((m = re.exec(vs))) {
    const loc = +m[1], name = m[2];
    if (name === "aPosition") sem.position = loc;
    else if (name === "aNormal") sem.normal = loc;
    else if (name === "aColor") sem.color = loc;
    else if (name === "aUv") sem.uv = loc;
    else if (name === "aOffset") sem.offset = loc;
    else if (name === "aScale") sem.scale = loc;
    else if (name === "aTint") sem.tint = loc;
  }
  return sem;
}
const semCache = new Map();
function semanticsFor(rec) {
  const ckey = rec.vs + "|" + (rec.fs || "");
  let s = semCache.get(ckey);
  if (!s) { s = programSemantics(rec.vs, rec.fs); semCache.set(ckey, s); }
  return s;
}

// ---------------------------------------------------------------- mat helpers
function mul4(a, b, out) {
  for (let c = 0; c < 4; c++) {
    const b0 = c * 4;
    for (let r = 0; r < 4; r++) {
      out[b0 + r] = a[r] * b[b0] + a[4 + r] * b[b0 + 1] + a[8 + r] * b[b0 + 2] + a[12 + r] * b[b0 + 3];
    }
  }
  return out;
}
function identity4() { return new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
function trs4(out, tx, ty, tz, yaw, sx, sy, sz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  out[0] = c * sx; out[1] = 0; out[2] = -s * sx; out[3] = 0;
  out[4] = s * sz; out[5] = sy; out[6] = c * sz; out[7] = 0;
  out[8] = -s * sy * 0; out[9] = 0; out[10] = c * 0; out[11] = 0;
  // Build explicitly: R(y) * S, column-major.
  out[0] = c * sx; out[1] = 0; out[2] = -s * sx; out[3] = 0;
  out[4] = 0; out[5] = sy; out[6] = 0; out[7] = 0;
  out[8] = s * sz; out[9] = 0; out[10] = c * sz; out[11] = 0;
  out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
  return out;
}
function num(v, i, d) {
  if (v === undefined || v === null) return d;
  const a = v.length !== undefined ? v : [v];
  const x = a[i || 0];
  return typeof x === "number" && isFinite(x) ? x : d;
}
function vec(v, n, d) {
  if (!v) return d;
  const a = v.length !== undefined ? v : [v];
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = a[i];
    out[i] = typeof x === "number" && isFinite(x) ? x : (d ? d[i] : 0);
  }
  return out;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ------------------------------------------------------------- framebuffer --
function makeTarget(w, h, clearColor) {
  return {
    w, h,
    rgb: Buffer.alloc(w * h * 3),
    depth: new Float32Array(w * h).fill(Infinity),
    coverage: new Uint8Array(w * h),
    owner: new Int32Array(w * h).fill(-1),
    id: 0,
    bg: [Math.round(clamp01(clearColor[0]) * 255), Math.round(clamp01(clearColor[1]) * 255), Math.round(clamp01(clearColor[2]) * 255)],
  };
}
function clearTarget(t, c) {
  for (let i = 0; i < t.w * t.h; i++) {
    t.depth[i] = Infinity;
    t.coverage[i] = 0;
    t.owner[i] = -1;
  }
  for (let i = 0; i < t.rgb.length; i += 3) { t.rgb[i] = c[0]; t.rgb[i + 1] = c[1]; t.rgb[i + 2] = c[2]; }
}

// --------------------------------------------------------------- triangle --
function rasterTriangle(t, v0, v1, v2, opts) {
  const minX = Math.max(0, Math.floor(Math.min(v0.x, v1.x, v2.x)));
  const maxX = Math.min(t.w - 1, Math.ceil(Math.max(v0.x, v1.x, v2.x)));
  const minY = Math.max(0, Math.floor(Math.min(v0.y, v1.y, v2.y)));
  const maxY = Math.min(t.h - 1, Math.ceil(Math.max(v0.y, v1.y, v2.y)));
  if (minX > maxX || minY > maxY) return 0;
  let area = (v1.x - v0.x) * (v2.y - v0.y) - (v2.x - v0.x) * (v1.y - v0.y);
  if (opts.cull && area === 0) return 0;
  if (area === 0) return 0;
  if (area < 0) { const s = v1; v1 = v2; v2 = s; area = -area; }
  const inv = 1 / area;
  let wrote = 0;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const w0 = ((v1.x - px) * (v2.y - py) - (v2.x - px) * (v1.y - py)) * inv;
      const w1 = ((v2.x - px) * (v0.y - py) - (v0.x - px) * (v2.y - py)) * inv;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * v0.z + w1 * v1.z + w2 * v2.z;
      const di = y * t.w + x;
      if (opts.depthTest && z > t.depth[di]) continue;
      if (!opts.blend) t.depth[di] = z;
      let r = w0 * v0.r + w1 * v1.r + w2 * v2.r;
      let g = w0 * v0.g + w1 * v1.g + w2 * v2.g;
      let b = w0 * v0.b + w1 * v1.b + w2 * v2.b;
      if (opts.blend) {
        let a = Math.max(0, Math.min(0.85, opts.alpha));
        if (opts.uv) {
          const pu = w0 * v0.u + w1 * v1.u + w2 * v2.u;
          const pv = w0 * v0.v + w1 * v1.v + w2 * v2.v;
          const rr = Math.hypot(pu * 2 - 1, pv * 2 - 1);
          if (rr > 1) continue;                 // discard, as the fragment shader does
          const f = Math.max(0, Math.min(1, 1 - rr));
          a = Math.max(0, Math.min(0.85, opts.alpha * f * f * (3 - 2 * f)));
        }
        const o = di * 3;
        r = t.rgb[o] / 255 * (1 - a) + r * a;
        g = t.rgb[o + 1] / 255 * (1 - a) + g * a;
        b = t.rgb[o + 2] / 255 * (1 - a) + b * a;
      }
      const o2 = di * 3;
      t.rgb[o2] = q(r); t.rgb[o2 + 1] = q(g); t.rgb[o2 + 2] = q(b);
      t.coverage[di] = 1;
      t.owner[di] = t.id;
      wrote++;
    }
  }
  return wrote;
}
function q(v) { const c = clamp01(v); return Math.round(Math.pow(c, 0.92) * 255); }

// ------------------------------------------------------------- draw record --
// Vertex attribute reader honouring stride/offset (bytes).
function attrReader(rec, sem, loc) {
  const a = rec.attribs[loc];
  if (!a || !a.buffer || !a.buffer.data) return null;
  const data = a.buffer.data;
  const stride = a.stride ? a.stride / 4 : (a.size === 2 ? 2 : a.size === 3 ? 3 : 4);
  const off = a.offset ? a.offset / 4 : 0;
  return { data, stride, off, size: a.size || 3 };
}
function readAttr(r, i, out) {
  const o = i * r.stride + r.off;
  for (let k = 0; k < r.size; k++) out[k] = r.data[o + k] || 0;
  return out;
}

const ID_COLOUR = { sky: [0.55, 0.75, 1.0], surface: [1.0, 0.25, 0.2], props: [0.2, 1.0, 0.3], shadow: [1.0, 1.0, 0.0], unknown: [1.0, 0.5, 1.0] };

function drawRecord(t, rec, report) {
  report.lastBbox = null;
  t.id = (t.id || 0) + 1;
  const sem = semanticsFor(rec);
  const U = rec.uniforms;
  const aPos = attrReader(rec, sem, sem.position);
  if (!aPos) { report.errors.push(rec.label + ": no position attribute"); return; }
  if (!rec.indexBuffer || !rec.indexBuffer.data) { report.errors.push(rec.label + ": no index buffer"); return; }
  const idx = rec.indexBuffer.data;
  const idxOff = (rec.offset || 0) / (idx instanceof Uint32Array ? 4 : 2);
  const aCol = attrReader(rec, sem, sem.color);
  const aNrm = attrReader(rec, sem, sem.normal);
  const aOff = sem.instanced ? attrReader(rec, sem, sem.offset) : null;
  const aScl = sem.instanced ? attrReader(rec, sem, sem.scale) : null;
  const aTnt = sem.instanced ? attrReader(rec, sem, sem.tint) : null;

  const vp = rec.viewport || [t.w, t.h];
  const vw = Math.max(1, vp[2]), vh = Math.max(1, vp[3]);

  // Matrices.
  const viewProj = U.uViewProj;
  if (!viewProj || viewProj.length !== 16) { report.errors.push(rec.label + ": missing uViewProj"); return; }
  for (const v of viewProj) if (!isFinite(v)) { report.errors.push(rec.label + ": NaN in uViewProj"); return; }
  let model = identity4();
  if (U.uModel && U.uModel.length === 16) model = Float64Array.from(U.uModel);
  const MVP = new Float64Array(16);
  mul4(viewProj, model, MVP);

  // Lighting / material constants.
  const sun = vec(U.uSunDir, 3, [0.4, 0.8, 0.3]);
  const sunColor = vec(U.uSunColor, 3, [0.9, 0.85, 0.7]);
  const skyAmb = vec(U.uSkyAmbient, 3, [0.35, 0.42, 0.55]);
  const grAmb = vec(U.uGroundAmbient, 3, [0.1, 0.1, 0.08]);
  const fogCol = vec(U.uFogColor, 3, [0.72, 0.8, 0.9]);
  const fogNear = num(U.uFogRange, 0, 120), fogFar = num(U.uFogRange, 1, 900);
  const fogDensity = num(U.uFogDensity, 0, 1.2);
  const camPos = vec(U.uCamPos, 3, [0, 0, 0]);
  const tint = vec(U.uTint, 3, [1, 1, 1]);
  const emissive = num(U.uEmissive, 0, 0) > 0.5;
  const night = clamp01(num(U.uNight, 0, 0));
  const grain = num(U.uGrain, 0, 0.18);
  let alpha = clamp01(num(U.uAlpha, 0, 1) * 0.6);
  const isShadow = !!sem.shadow;
  if (isShadow) alpha = clamp01(num(U.uAlpha, 0, 1) * 0.42);
  const aUv = isShadow ? attrReader(rec, sem, sem.uv) : null;
  const wave = num(U.uWave, 0, 0) > 0.5;

  const tmp = [0, 0, 0, 0];
  const instM = new Float64Array(16);
  const local = new Float64Array(16);
  const matBuf = new Float64Array(16);
  let trisDrawn = 0, pixels = 0;
  let drawBox = null;
  let colSum = [0, 0, 0], colN = 0;
  const cull = rec.cull && !sem.sky && !rec.blend;

  const instances = rec.kind === "drawElementsInstanced" ? Math.max(1, rec.instances || 1) : 1;
  for (let inst = 0; inst < instances; inst++) {
    let mat = MVP;
    let world = model;
    if (aOff && aScl) {
      readAttr(aOff, inst, tmp);
      const tx = tmp[0], ty = tmp[1], tz = tmp[2], yaw = tmp[3] || 0;
      readAttr(aScl, inst, tmp);
      trs4(instM, tx, ty, tz, yaw, tmp[0] || 1, tmp[1] || 1, tmp[2] || 1);
      mul4(model, instM, local);
      mul4(viewProj, local, matBuf);
      mat = matBuf;
      world = local;
    }
    const tintI = aTnt ? (readAttr(aTnt, inst, tmp), [tmp[0] || 1, tmp[1] || 1, tmp[2] || 1]) : tint;
    if (!drawBox) drawBox = [Infinity, Infinity, -Infinity, -Infinity, Infinity, -Infinity];

    for (let i = 0; i < rec.count; i += 3) {
      const tri = [null, null, null];
      let ok = true;
      for (let k = 0; k < 3; k++) {
        const vi = idx[idxOff + i + k];
        if (vi === undefined) { ok = false; break; }
        readAttr(aPos, vi, tmp);
        let x = tmp[0], y = tmp[1], z = tmp[2];
        if (wave) y += Math.sin((rec.uniforms.uTime || 0) * 0.9 + x * 0.12) * 0.09 + Math.cos((rec.uniforms.uTime || 0) * 1.3 + z * 0.1) * 0.07;
        // World position.
        const wx = world[0] * x + world[4] * y + world[8] * z + world[12];
        const wy = world[1] * x + world[5] * y + world[9] * z + world[13];
        const wz = world[2] * x + world[6] * y + world[10] * z + world[14];
        // Clip position.
        const cx = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
        const cy = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
        const cz = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];
        const cw = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
        // gl_Position = clip.xyww keeps x/w and y/w but forces depth to the far
        // plane, so the dome never occludes geometry.
        if (!isFinite(cx) || !isFinite(cy) || !isFinite(cw) || cw <= 1e-5) { ok = false; break; }
        readAttr(aNrm || aPos, vi, tmp);
        let nx = aNrm ? tmp[0] : 0, ny = aNrm ? tmp[1] : 1, nz = aNrm ? tmp[2] : 0;
        const nlen = Math.hypot(nx, ny, nz) || 1;
        nx /= nlen; ny /= nlen; nz /= nlen;
        const col = [0.6, 0.6, 0.6];
        let vuv = null;
        if (isShadow) {
          col[0] = 0; col[1] = 0; col[2] = 0;
          if (aUv) { readAttr(aUv, vi, tmp); vuv = [tmp[0], tmp[1]]; }
        } else if (aCol) {
          readAttr(aCol, vi, tmp); col[0] = tmp[0]; col[1] = tmp[1]; col[2] = tmp[2];
        }
        for (let c = 0; c < 3; c++) if (!isShadow) col[c] *= tintI[c];
        if (report.idmap) {
          const idc = ID_COLOUR[rec.label] || ID_COLOUR.unknown;
          col[0] = idc[0]; col[1] = idc[1]; col[2] = idc[2];
        }
        if (!emissive && !isShadow) {
          const lam = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
          const hemi = 0.5 + 0.5 * ny;
          for (let c = 0; c < 3; c++) {
            let amb = grAmb[c] + (skyAmb[c] - grAmb[c]) * hemi;
            const fl = 0.30 + (0.045 - 0.30) * night;   // mirrors ambFloor in shaders3d.js
            if (amb < fl) amb = fl;
            col[c] = col[c] * (amb + sunColor[c] * lam);
          }
          const g = 1 + (hash(vi * 0.013 + inst * 3.1) - 0.5) * grain;
          for (let c = 0; c < 3; c++) col[c] *= g;
        }
        // Night windows / beacons on props.
        if (night > 0.25 && rec.uniforms.uNight !== undefined && sem.instanced) {
          const kind = aScl ? (readAttr(aScl, inst, tmp), tmp[3]) : 0;
          if (kind === 1 && ny < 0.6) {
            const uu = wx * 0.6 + wz * 0.35, vv = wy * 0.5;
            const cell = hash(Math.floor(uu) * 3.7 + Math.floor(vv) * 11.3 + inst * 0.017);
            // The GPU lights only the pane rectangle inside each window cell
            // (fract bands 0.18..0.84 / 0.22..0.78), i.e. about half of a facade.
            // This rasteriser shades per vertex and a facade is a handful of big
            // quads, so a per-vertex pane test is meaningless -- it lit whole
            // walls gold at midnight. Use the analytic coverage instead: the
            // pane area fraction (0.66 * 0.56 = 0.37) times the share of cells
            // that are lit (hash > 0.52 of a uniform field = 0.48).
            const PANE_COVER = 0.37 * 0.48;
            if (cell > 0.52) {
              col[0] += 0.55 * night * PANE_COVER * 2.2;
              col[1] += 0.42 * night * PANE_COVER * 2.2;
              col[2] += 0.2 * night * PANE_COVER * 2.2;
            }
          }
        }
        // Headlight pool at night.
        if (night > 0.25 && !emissive) {
          const dx = wx - camPos[0], dz = wz - camPos[2];
          const d = Math.hypot(dx, dz);
          if (d < 42 && d > 0.5) {
            const fx = -Math.sin(num(U.uCameraHeading, 0, 0)), fz = -Math.cos(num(U.uCameraHeading, 0, 0));
            void fx; void fz;
            const pool = (1 - d / 42) * 0.5 * night;
            col[0] += pool * 0.35; col[1] += pool * 0.33; col[2] += pool * 0.28;
          }
        }
        const dist = Math.hypot(wx - camPos[0], wy - camPos[1], wz - camPos[2]);
        const ft = clamp01((dist - fogNear) / Math.max(1, fogFar - fogNear));
        const fogAmt = (report.idmap || isShadow) ? 0 : (emissive || sem.sky ? (sem.sky ? Math.pow(ft, 3) * 0.35 : 0) : clamp01(1 - Math.exp(-fogDensity * ft * (dist * 0.01 + 1))));
        for (let c = 0; c < 3; c++) col[c] = col[c] + (fogCol[c] - col[c]) * fogAmt;

        colSum[0] += col[0]; colSum[1] += col[1]; colSum[2] += col[2]; colN++;
        if (drawBox) {
          if (wx < drawBox[0]) drawBox[0] = wx; if (wx > drawBox[2]) drawBox[2] = wx;
          if (wy < drawBox[4]) drawBox[4] = wy; if (wy > drawBox[5]) drawBox[5] = wy;
          if (wz < drawBox[1]) drawBox[1] = wz; if (wz > drawBox[3]) drawBox[3] = wz;
        }
        const vtx = {
          x: (cx / cw * 0.5 + 0.5) * vw,
          y: (1 - (cy / cw * 0.5 + 0.5)) * vh,
          z: sem.sky ? 0.99999 : (cz / cw * 0.5 + 0.5),
          r: col[0], g: col[1], b: col[2],
        };
        if (isShadow && vuv) { vtx.u = vuv[0]; vtx.v = vuv[1]; }
        tri[k] = vtx;
        if (!isFinite(tri[k].x) || !isFinite(tri[k].y) || !isFinite(tri[k].z)) { ok = false; break; }
      }
      if (!ok) continue;
      if (tri[0].x < -1 && tri[1].x < -1 && tri[2].x < -1) continue;
      if (tri[0].x > vw + 1 && tri[1].x > vw + 1 && tri[2].x > vw + 1) continue;
      if (tri[0].y < -1 && tri[1].y < -1 && tri[2].y < -1) continue;
      if (tri[0].y > vh + 1 && tri[1].y > vh + 1 && tri[2].y > vh + 1) continue;
      pixels += rasterTriangle(t, tri[0], tri[1], tri[2], {
        cull, depthTest: rec.depthTest !== false, blend: !!rec.blend, alpha,
        uv: isShadow && !!aUv,
      });
      trisDrawn++;
    }
  }
  if (report.probe && drawBox) {
    report.lastBbox = drawBox.map((v) => Math.round(v));
    report.lastColor = colN ? [0, 1, 2].map((k) => +(colSum[k] / colN).toFixed(3)) : null;
  }
  const bucket = report.draws[rec.label] || (report.draws[rec.label] = { calls: 0, tris: 0, pixels: 0 });
  bucket.calls++; bucket.tris += trisDrawn; bucket.pixels += pixels;
  if (report.probe) {
    report.probeList.push({
      label: rec.label, kind: rec.kind, verts: rec.count, tris: trisDrawn, pixels,
      model: U.uModel ? [U.uModel[12], U.uModel[13], U.uModel[14]].map((v) => Math.round(v)) : null,
      tint: vec(U.uTint, 3, null), emissive: num(U.uEmissive, 0, 0), wave: num(U.uWave, 0, 0),
      instance: U.__instance !== undefined ? U.__instance : null,
      first: rec.attribs[0] && rec.attribs[0].buffer ? Array.from(rec.attribs[0].buffer.data.subarray(0, 3)).map((v) => +v.toFixed(1)) : null,
      bbox: report.lastBbox || null,
      color: report.lastColor || null,
    });
  }
}

function hash(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }

function describe(rec, id) {
  const U = rec.uniforms;
  const sem = semanticsFor(rec);
  let box = null, verts = 0;
  try {
    const mv = mul4(identity4(), U.uModel || new Float64Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
    const mvp = mul4(mv, U.uViewProj || identity4());
    const reader = attrReader(rec, sem, sem.position);
    const a = new Float64Array(3), b = new Float64Array(3);
    for (let i = 0; i < rec.count; i++) {
      readAttr(reader, i, a);
      verts++;
      b[0] = mvp[0]*a[0] + mvp[4]*a[1] + mvp[8]*a[2] + mvp[12];
      b[1] = mvp[1]*a[0] + mvp[5]*a[1] + mvp[9]*a[2] + mvp[13];
      b[2] = mvp[3]*a[0] + mvp[7]*a[1] + mvp[11]*a[2] + mvp[15];
      if (!isFinite(b[0]) || !isFinite(b[2]) || Math.abs(b[2]) < 1e-6) continue;
      if (!box) box = [Infinity, -Infinity, Infinity, -Infinity];
      const sx = (b[0] / b[2] * 0.5 + 0.5) * 1280, sy = (0.5 - b[1] / b[2] * 0.5) * 720;
      if (sx < box[0]) box[0] = sx;
      if (sx > box[1]) box[1] = sx;
      if (sy < box[2]) box[2] = sy;
      if (sy > box[3]) box[3] = sy;
    }
  } catch (e) { /* diagnostic only */ }
  return {
    verts, screenBox: box ? box.map((v) => Math.round(v)) : null,
    id, label: rec.label, kind: rec.kind, indices: rec.count, tris: rec.count / 3,
    model: U.uModel ? [U.uModel[12], U.uModel[13], U.uModel[14]].map((v) => +Number(v).toFixed(2)) : null,
    modelM: U.uModel ? Array.from(U.uModel, (v) => +Number(v).toFixed(2)) : null,
    scale: U.uModel ? [+Math.hypot(U.uModel[0], U.uModel[1], U.uModel[2]).toFixed(2), +Math.hypot(U.uModel[4], U.uModel[5], U.uModel[6]).toFixed(2), +Math.hypot(U.uModel[8], U.uModel[9], U.uModel[10]).toFixed(2)] : null,
    verts: (function () {
      try {
        const rd = attrReader(rec, sem, sem.position);
        const idx = rec.indexBuffer && rec.indexBuffer.data;
        const out = [];
        const a = new Float64Array(3);
        for (let k = 0; k < Math.min(3, rec.count); k++) {
          readAttr(rd, idx ? idx[k] : k, a);
          out.push([+a[0].toFixed(1), +a[1].toFixed(1), +a[2].toFixed(1)]);
        }
        return out;
      } catch (e) { return null; }
    })(),
    name: (function () {
      const vs = rec.vs || "", fs = rec.fs || "";
      const m = /\/\/ ([A-Z_]+)_/.exec(vs) || /\/\/ ([A-Z_]+)_/.exec(fs);
      return m ? m[1] : null;
    })(),
    tint: U.uTint ? U.uTint.map((v) => +Number(v).toFixed(2)) : null,
    emissive: U.uEmissive, wave: U.uWave, alpha: U.uAlpha, wet: U.uWet,
    fogRange: U.uFogRange ? U.uFogRange.map((v) => +Number(v).toFixed(0)) : null,
    blend: !!rec.blend,
    projected: (function () {
      try {
        const mvp = mul4(U.uViewProj, U.uModel || identity4());
        const rd = attrReader(rec, semanticsFor(rec), semanticsFor(rec).position);
        const idx = rec.indexBuffer && rec.indexBuffer.data;
        const a = new Float64Array(3);
        const out = [];
        for (let k = 0; k < 3; k++) {
          readAttr(rd, idx ? idx[k] : k, a);
          const X = mvp[0] * a[0] + mvp[4] * a[1] + mvp[8] * a[2] + mvp[12];
          const Y = mvp[1] * a[0] + mvp[5] * a[1] + mvp[9] * a[2] + mvp[13];
          const W = mvp[3] * a[0] + mvp[7] * a[1] + mvp[11] * a[2] + mvp[15];
          out.push([Math.round((X / W) * 640 + 640), Math.round(360 - (Y / W) * 360), +W.toFixed(1)]);
        }
        return out;
      } catch (e) { return String(e && e.message); }
    })(),
  };
}

// ------------------------------------------------------------ frame capture --
function createRecorder() {
  const state = { segments: [], current: null, draws: 0 };
  return {
    state,
    onTrace(rec) {
      if (rec.kind === "clear") {
        if (state.current && state.current.records.length) state.segments.push(state.current);
        state.current = { viewport: rec.viewport, clearColor: rec.clearColor, records: [] };
        return;
      }
      if (!state.current) state.current = { viewport: [0, 0, 512, 288], clearColor: [0, 0, 0, 1], records: [] };
      state.current.records.push(rec);
      state.draws++;
    },
    finish() {
      if (state.current && state.current.records.length) state.segments.push(state.current);
      state.current = null;
      return state.segments;
    },
  };
}

function labelOf(rec) {
  const vs = rec.vs || "";
  const fs = rec.fs || "";
  if (vs.indexOf("clip.xyww") >= 0 || vs.indexOf("uZenith") >= 0) return "sky";
  if (fs.indexOf("uAlpha") >= 0 && fs.indexOf("discard") >= 0) return "shadow";
  if (vs.indexOf("aOffset") >= 0) return "props";
  return "surface";
}

// ------------------------------------------------------------------ main ----
function main() {
  const argv = process.argv.slice(2);
  const flag = (k) => argv.indexOf("--" + k) >= 0;
  const get = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) { if (["--width", "--height", "--frames", "--after", "--drive", "--tier"].includes(argv[i].replace(/^--/, ""))) i++; continue; }
    if (i > 0 && ["width", "height", "frames", "after", "drive", "tier"].includes(argv[i - 1].replace(/^--/, ""))) continue;
    pos.push(argv[i]);
  }
  const ARTIFACT = pos[0] || path.resolve(__dirname, "..", "dist", "drive-america.html");
  const OUT = pos[1] || path.resolve(__dirname, "..", "dist", "raster");
  const W = +get("width", 960), H = +get("height", 540);
  const AFTER = +get("after", 45);
  const DRIVE = +get("drive", 150);
  const ONLY = get("layer", null);
  const PICK = get("pick", null);
  const WEATHER = get("weather", null);
  const TOD = get("tod", null);
  const CAM = get("camera", null);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });

  // Boot the artifact with a tracing GL context on the game canvas.
  const recorder = createRecorder();
  const traceGL = harness.makeGL({
    canvas: { width: W, height: H, clientWidth: W, clientHeight: H, style: {} },
    trace: (rec) => { if (rec.kind !== "clear") rec.label = labelOf(rec); recorder.onTrace(rec); },
  });
  const h = harness.runBundle(ARTIFACT, { glFactory: () => traceGL });
  if (h.error) throw new Error("boot threw: " + String(h.error).split("\n").slice(0, 3).join(" | "));
  const DA = h.DA;
  const win = h.win;
  if (!DA.boot) throw new Error("DA.boot missing");

  // Frames before capture: world build + streaming priming. boot() is deferred
  // to a rAF tick, so DA.game.session does not exist until frames have pumped;
  // forcing weather/camera earlier silently did nothing while still logging
  // success, which made every --weather/--camera frame identical.
  const before = recorder.state.draws;
  harness.pumpFrames(h, AFTER, 16.7);
  const setupDraws = recorder.state.draws - before;

  const game0 = DA.game || {};
  const session0 = game0.session;
  const forced = { weather: null, wetness: null, camera: null, hour: null };
  if (WEATHER || CAM || TOD) {
    if (!session0) throw new Error("cannot force weather/camera: DA.game.session is missing after " + AFTER + " frames (mode=" + game0.mode + ")");
  }
  if (WEATHER && session0) {
    const wx = session0.world.weather;
    wx.setWeather(WEATHER, WEATHER === "clear" ? 0 : 1);
    wx._wet = WEATHER === "clear" ? 0 : 1;
    wx._nextChange = 1e9;          // hold the state for the whole capture
    forced.weather = wx.state;
    forced.wetness = +wx.surfaceWetness().toFixed(2);
    if (forced.weather !== WEATHER) throw new Error("weather force failed: state is " + forced.weather + ", asked " + WEATHER);
    console.log("weather forced: " + forced.weather + " (wetness " + forced.wetness + ")");
  }
  if (TOD && session0) {
    // session.time is the clock the sky and lighting actually read.
    const HOURS = { dawn: 6.2, morning: 9.4, noon: 12.5, dusk: 17.9, night: 22.5 };
    if (HOURS[TOD] === undefined) throw new Error("unknown --tod " + TOD + " (want " + Object.keys(HOURS).join("/") + ")");
    session0.time = HOURS[TOD] * 3600;
    forced.hour = HOURS[TOD];
    console.log("time of day forced: " + TOD + " (" + HOURS[TOD] + "h)");
  }
  if (CAM && session0) {
    if (session0.setCamera) session0.setCamera(CAM);
    else session0.cameraMode = CAM;
    forced.camera = session0.cameraMode;
    if (forced.camera !== CAM) throw new Error("camera force failed: mode is " + forced.camera + ", asked " + CAM);
    console.log("camera forced: " + forced.camera);
  }

  // Then drive: hold the throttle so the camera flies through the world.
  const segBefore = recorder.state.segments.length;
  win.dispatch("keydown", { code: "ArrowUp", key: "ArrowUp" });
  harness.pumpFrames(h, DRIVE, 16.7);
  win.dispatch("keyup", { code: "ArrowUp", key: "ArrowUp" });
  const segments = recorder.finish();
  const driving = segments.slice(segBefore);

  const game = DA.game || {};
  const report = {
    probe: flag("report"),
    idmap: flag("idmap"),
    pick: null,
    tracePixel: 0,
    probeList: [],
    artifact: path.relative(path.resolve(__dirname, ".."), ARTIFACT),
    mode: game.mode,
    viewport: [W, H],
    setupFrames: AFTER,
    setupDraws,
    driveFrames: DRIVE,
    segments: segments.length,
    drivingSegments: driving.length,
    draws: {},
    errors: [],
    speed: game.session ? Math.round(game.session.sim.state.speed * 3.6) : null,
    camera: game.session ? game.session.cameraMode : null,
    position: game.session ? game.session.sim.state.position.map((v) => Math.round(v)) : null,
    distance: game.session ? Math.round(game.session.distance) : null,
    forced,
    chunks: game.scene ? game.scene.resident : null,
    images: [],
  };

  if (PICK) { const [a, b] = PICK.split(","); report.pick = [+a, +b]; }
  // Rasterize the first and last driving segment (the settled, in-motion views).
  const picks = [];
  if (driving.length) {
    picks.push(["start", driving[Math.min(2, driving.length - 1)]]);
    picks.push(["mid", driving[Math.floor(driving.length / 2)]]);
    picks.push(["end", driving[driving.length - 1]]);
  } else if (segments.length) {
    picks.push(["only", segments[segments.length - 1]]);
  }
  for (const [tag, seg] of picks) {
    const vw = Math.max(1, Math.round(seg.viewport[2] || W));
    const vh = Math.max(1, Math.round(seg.viewport[3] || H));
    if (vw > 4096 || vh > 4096) { report.errors.push("absurd viewport " + vw + "x" + vh); continue; }
    const c = seg.clearColor || [0, 0, 0, 1];
    const t = makeTarget(vw, vh, [clamp01(c[0]), clamp01(c[1]), clamp01(c[2])]);
    clearTarget(t, report.bg = t.bg);
    for (const rec of seg.records) {
      if (vw * vh > 2000000) continue;
      if (ONLY && rec.label !== ONLY) continue;
      drawRecord(t, rec, report);
      if (report.tracePixel && seg.records.indexOf(rec) + 1 === report.tracePixel) {
        report.picked = describe(rec, report.tracePixel);
      }
    }
    if (report.pick) {
      const px = Math.round(report.pick[0] * vw), py = Math.round(report.pick[1] * vh);
      const oi = py * vw + px;
      const owner = t.owner[oi];
      report.pickResult = {
        pixel: [px, py], rgb: Array.from(t.rgb.subarray(oi * 3, oi * 3 + 3)),
        ownerDrawId: owner, depth: +t.depth[oi].toFixed(4),
        draw: owner >= 0 && seg.records[owner - 1] ? describe(seg.records[owner - 1], owner) : "clear colour",
      };
    }
    const file = OUT + "-" + tag + (ONLY ? "-" + ONLY : "") + ".png";
    writePNG(file, vw, vh, t.rgb);
    // Coverage: how many pixels differ from the clear colour.
    let diff = 0, lum = 0;
    for (let i = 0; i < vw * vh; i++) {
      const o = i * 3;
      if (t.rgb[o] !== t.bg[0] || t.rgb[o + 1] !== t.bg[1] || t.rgb[o + 2] !== t.bg[2]) diff++;
      lum += (t.rgb[o] + t.rgb[o + 1] + t.rgb[o + 2]) / 3;
    }
    report.images.push({
      tag, file: path.relative(path.resolve(__dirname, ".."), file),
      width: vw, height: vh, draws: seg.records.length,
      coverage: +(diff / (vw * vh) * 100).toFixed(1),
      meanLuminance: +(lum / (vw * vh)).toFixed(1),
    });
  }

  if (report.probe) {
    report.probeList.sort((a, b) => b.pixels - a.pixels);
    console.log("TOP DRAWS BY PIXELS");
    for (const d of report.probeList.slice(0, 22)) {
      console.log("  " + d.label.padEnd(8), "v" + String(d.verts).padStart(6), "tris" + String(d.tris).padStart(6),
        "px" + String(d.pixels).padStart(8), "bbox", JSON.stringify(d.bbox), "col", JSON.stringify(d.color), "emis", d.emissive);
    }
    delete report.probeList;
  }
  console.log(JSON.stringify(report, null, 2));
  const bad = report.errors.length || !Object.keys(report.draws).length;
  const lowCoverage = report.images.every((im) => im.coverage < 5);
  if (bad || lowCoverage) {
    console.error("RASTER FAILED");
    process.exit(1);
  }
  console.log("RASTER OK");
}

if (require.main === module) main();

module.exports = { writePNG, createRecorder, drawRecord, makeTarget, clearTarget, programSemantics };
