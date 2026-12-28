/*
 * render/meshes.js — procedural geometry builders.
 *
 * Everything is generated from code (no external assets — asset-provenance
 * requirement). Flat-shaded low-poly with vertex colors; materials are
 * distinguished in the shader by draw mode (lit / road / emissive / shadow).
 *
 * Car local space: forward +X, up +Y, left +Z, origin at ground center.
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});
  const { clamp, lerp } = DA.math;

  function xf(m, x, y, z) {
    if (!m) return [x, y, z];
    return [
      m[0]*x + m[4]*y + m[8]*z + m[12],
      m[1]*x + m[5]*y + m[9]*z + m[13],
      m[2]*x + m[6]*y + m[10]*z + m[14]];
  }

  function sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
  function cross(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
  function normv(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; }

  function MeshBuilder() {
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = [];
    this.vcount = 0;
  }
  MeshBuilder.prototype.vert = function (p, n, c, u, v) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
    this.uv.push(u || 0, v || 0);
    return this.vcount++;
  };
  // quad a,b,c,d CCW viewed from outside; optional mat4 transform and uv rect
  MeshBuilder.prototype.quad = function (a, b, c, d, color, mat, uvRect) {
    const A = xf(mat, a[0], a[1], a[2]), B = xf(mat, b[0], b[1], b[2]);
    const C = xf(mat, c[0], c[1], c[2]), D = xf(mat, d[0], d[1], d[2]);
    const n = normv(cross(sub(C, A), sub(B, A)));
    const u0 = uvRect ? uvRect[0] : 0, v0 = uvRect ? uvRect[1] : 0;
    const u1 = uvRect ? uvRect[2] : 1, v1 = uvRect ? uvRect[3] : 1;
    const i0 = this.vert(A, n, color, u0, v0);
    const i1 = this.vert(B, n, color, u1, v0);
    const i2 = this.vert(C, n, color, u1, v1);
    const i3 = this.vert(D, n, color, u0, v1);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  };
  MeshBuilder.prototype.tri = function (a, b, c, color, mat) {
    const A = xf(mat, a[0], a[1], a[2]), B = xf(mat, b[0], b[1], b[2]), C = xf(mat, c[0], c[1], c[2]);
    const n = normv(cross(sub(C, A), sub(B, A)));
    const i0 = this.vert(A, n, color), i1 = this.vert(B, n, color), i2 = this.vert(C, n, color);
    this.idx.push(i0, i1, i2);
  };
  // axis box centered at (cx,cy,cz) with optional transform matrix (applied last)
  MeshBuilder.prototype.box = function (cx, cy, cz, sx, sy, sz, color, mat) {
    const x0 = cx - sx/2, x1 = cx + sx/2, y0 = cy - sy/2, y1 = cy + sy/2, z0 = cz - sz/2, z1 = cz + sz/2;
    // +X
    this.quad([x1,y0,z1],[x1,y1,z1],[x1,y1,z0],[x1,y0,z0], color, mat);
    // -X
    this.quad([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1], color, mat);
    // +Y
    this.quad([x0,y1,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1], color, mat);
    // -Y
    this.quad([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0], color, mat);
    // +Z
    this.quad([x1,y0,z1],[x0,y0,z1],[x0,y1,z1],[x1,y1,z1], color, mat);
    // -Z
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0], color, mat);
  };
  // prism from 8 corners [x0,y0,z0,x1,y1,z1].. use explicit min/max with top inset for slopes
  MeshBuilder.prototype.prism = function (x0, x1, y0, y1, z0, z1, tx0, tx1, color, mat) {
    // top face spans tx0..tx1 (allows sloped front/back)
    const c = [
      [x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],
      [tx0,y1,z0],[tx0,y1,z1],[tx1,y1,z1],[tx1,y1,z0]];
    this.quad(c[3], c[2], c[6], c[7], color, mat);       // front (+X slope)
    this.quad(c[1], c[0], c[4], c[5], color, mat);       // back (-X slope)
    this.quad(c[4], c[7], c[6], c[5], color, mat);       // top
    this.quad(c[0], c[1], c[2], c[3], color, mat);       // bottom
    this.quad(c[2], c[1], c[5], c[6], color, mat);       // +Z side
    this.quad(c[0], c[3], c[7], c[4], color, mat);       // -Z side
  };
  MeshBuilder.prototype.cylinder = function (cx, cy, cz, r, h, seg, color, mat, axis) {
    axis = axis || 'y';
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (a) => axis === 'y'
        ? [cx + Math.cos(a) * r, cy - h/2, cz + Math.sin(a) * r]
        : [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz - h/2];
      const q = (a, dy) => axis === 'y'
        ? [cx + Math.cos(a) * r, cy + dy, cz + Math.sin(a) * r]
        : [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + dy];
      if (axis === 'y') {
        this.quad(q(a0, -h/2), q(a1, -h/2), q(a1, h/2), q(a0, h/2), color, mat);
      } else {
        this.quad(p(a0), q(a0, h/2), q(a1, h/2), p(a1), color, mat);
      }
    }
  };
  MeshBuilder.prototype.cone = function (cx, cy, cz, r, h, seg, color, mat) {
    const apex = [cx, cy + h, cz];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      this.tri([cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r],
               [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r],
               apex, color, mat);
    }
  };
  MeshBuilder.prototype.sphere = function (cx, cy, cz, r, color, segLon, segLat, squashY, mat) {
    squashY = squashY || 1;
    const P = (lon, lat) => {
      const th = (lon / segLon) * Math.PI * 2;
      const ph = (lat / segLat) * Math.PI;
      return [cx + r * Math.sin(ph) * Math.cos(th),
              cy + r * Math.cos(ph) * squashY,
              cz + r * Math.sin(ph) * Math.sin(th)];
    };
    for (let la = 0; la < segLat; la++) for (let lo = 0; lo < segLon; lo++) {
      this.quad(P(lo, la), P(lo, la + 1), P(lo + 1, la + 1), P(lo + 1, la), color, mat);
    }
  };
  MeshBuilder.prototype.build = function () {
    const idxArr = this.vcount > 65535
      ? new Uint32Array(this.idx) : new Uint16Array(this.idx);
    return {
      pos: new Float32Array(this.pos),
      nor: new Float32Array(this.nor),
      col: new Float32Array(this.col),
      uv: new Float32Array(this.uv),
      idx: idxArr,
    };
  };

  // Model matrix builder: translation * rotY * rotZ * rotX * scale
  function modelMatrix(x, y, z, yaw, pitch, roll, sx, sy, sz) {
    let m = DA.gl.m4identity();
    m = DA.gl.m4translate(m, x, y, z);
    if (yaw) m = DA.gl.m4rotateY(m, yaw);
    if (pitch) m = DA.gl.m4rotateZ(m, pitch);
    if (roll) m = DA.gl.m4rotateX(m, roll);
    if (sx !== undefined) m = DA.gl.m4scale(m, sx, sy || 1, sz || 1);
    return m;
  }

  // ---------------- cars ----------------
  const GLASS = [0.08, 0.12, 0.16];
  const TIRE = [0.05, 0.05, 0.05];
  const RIM = [0.55, 0.56, 0.58];
  const CHROME = [0.6, 0.62, 0.65];
  const BLACK = [0.06, 0.06, 0.07];

  function buildWheel(spec) {
    const mb = new MeshBuilder();
    const r = spec.wheelRadius;
    // tire tread band: axis along Z, width 0.24
    mb.cylinder(0, r, 0, r, 0.24, 14, TIRE, null, 'z');
    // sidewall discs + rim fans on both faces (closed wheel)
    function disc(zs, radius, color, flip) {
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
        const p0 = [Math.cos(a0) * radius, r + Math.sin(a0) * radius, zs];
        const p1 = [Math.cos(a1) * radius, r + Math.sin(a1) * radius, zs];
        if (flip) mb.tri([0, r, zs], p1, p0, color);
        else mb.tri([0, r, zs], p0, p1, color);
      }
    }
    // +Z face (outward +Z): fan reversed; -Z face: fan forward
    disc(0.12, r * 0.99, TIRE, true);
    disc(0.135, r * 0.55, RIM, true);
    disc(-0.12, r * 0.99, TIRE, false);
    disc(-0.135, r * 0.55, RIM, false);
    return mb.build();
  }

  // Parametric car. spec: vehicle catalog entry (or traffic-like subset).
  // color: [r,g,b] for body paint.
  function buildCar(spec, color, opts) {
    opts = opts || {};
    const cls = spec.cls || '';
    const L = spec.a + spec.b;
    const len = opts.length || (L + 1.7);
    const wid = opts.width || (spec.track + 0.18);
    const wr = spec.wheelRadius;
    const isTruck = /[Tt]ruck/.test(cls);
    const isSuper = /Supercar|performance/.test(cls);
    const bodyH = isTruck ? 0.95 : isSuper ? 0.42 : 0.55;
    const cabH = isTruck ? 0.85 : isSuper ? 0.38 : 0.5;
    const xF = len / 2, xB = -len / 2;

    const body = new MeshBuilder();
    const emis = new MeshBuilder();

    // main hull with sloped hood (front top inset toward rear)
    const hoodInset = isSuper ? 0.5 : 0.9;
    body.prism(xB, xF, wr - 0.05, wr + bodyH, -wid/2, wid/2,
               xB + 0.05, xF - hoodInset, color);
    // lower skirt (darker)
    body.prism(xB + 0.05, xF - 0.05, 0.16, wr + 0.12, -wid/2 + 0.02, wid/2 - 0.02,
               xB + 0.05, xF - 0.4, BLACK);
    // cabin: glass band + roof
    const cabLen = len * (isTruck ? 0.34 : 0.42);
    const cabCx = xF - (isSuper ? len * 0.52 : len * 0.30) - cabLen / 2 + (isSuper ? len * 0.18 : 0);
    const cabY0 = wr + bodyH - 0.05;
    // windshield slope via prism top inset
    body.prism(cabCx - cabLen/2, cabCx + cabLen/2, cabY0, cabY0 + cabH,
               -wid/2 + 0.12, wid/2 - 0.12,
               cabCx - cabLen/2 + 0.55, cabCx + cabLen/2 - 0.45, GLASS);
    // roof panel
    body.box(cabCx - 0.05, cabY0 + cabH + 0.02, 0, cabLen - 0.9, 0.07, wid - 0.4, color);
    // B-pillar hint
    body.box(cabCx, cabY0 + cabH / 2, 0, 0.1, cabH, wid - 0.22, GLASS);

    if (isTruck) {
      // bed walls behind cab
      const bedX0 = xB + 0.1, bedX1 = cabCx - cabLen/2 - 0.1;
      body.box((bedX0 + bedX1) / 2, cabY0 + 0.25, 0, bedX1 - bedX0, 0.5, wid - 0.1, color);
      body.box((bedX0 + bedX1) / 2, cabY0 - 0.05, 0, bedX1 - bedX0, 0.12, wid - 0.02, BLACK);
    }
    if (isSuper || /muscle/.test(cls)) {
      // rear spoiler
      body.box(xB + 0.25, cabY0 + bodyH + 0.35, 0, 0.35, 0.06, wid - 0.3, BLACK);
      body.box(xB + 0.25, cabY0 + 0.18, wid/2 - 0.35, 0.12, 0.35, 0.08, BLACK);
      body.box(xB + 0.25, cabY0 + 0.18, -wid/2 + 0.35, 0.12, 0.35, 0.08, BLACK);
    }
    // bumpers + grille
    body.box(xF - 0.05, wr + 0.12, 0, 0.18, 0.3, wid - 0.1, BLACK);
    body.box(xB + 0.05, wr + 0.12, 0, 0.18, 0.3, wid - 0.1, BLACK);
    body.box(xF - 0.12, wr + 0.32, 0, 0.06, 0.22, wid * 0.55, CHROME);
    // side trim line
    body.box(0, wr + bodyH - 0.12, wid/2 + 0.005, len * 0.8, 0.05, 0.02, CHROME);
    body.box(0, wr + bodyH - 0.12, -wid/2 - 0.005, len * 0.8, 0.05, 0.02, CHROME);
    // mirrors
    body.box(cabCx + cabLen/2 - 0.3, cabY0 + cabH - 0.15, wid/2 + 0.1, 0.1, 0.12, 0.16, color);
    body.box(cabCx + cabLen/2 - 0.3, cabY0 + cabH - 0.15, -wid/2 - 0.1, 0.1, 0.12, 0.16, color);
    // exhaust tips
    body.box(xB - 0.08, 0.28, wid/2 - 0.35, 0.22, 0.09, 0.09, CHROME);
    body.box(xB - 0.08, 0.28, -wid/2 + 0.35, 0.22, 0.09, 0.09, CHROME);

    // headlights (emissive) + taillights
    const hlY = wr + bodyH - 0.12;
    for (const zs of [1, -1]) {
      emis.box(xF - 0.02, hlY, zs * (wid/2 - 0.28), 0.05, 0.14, 0.42, [1.0, 0.95, 0.75]);
      emis.box(xB + 0.02, hlY, zs * (wid/2 - 0.3), 0.05, 0.13, 0.45, [0.85, 0.1, 0.1]);
    }
    // plate
    emis.box(xB - 0.02, wr + 0.3, 0, 0.03, 0.18, 0.5, [0.85, 0.85, 0.8]);
    emis.box(xF + 0.02, wr + 0.05, 0, 0.03, 0.16, 0.5, [0.8, 0.8, 0.75]);

    const wheelData = buildWheel(spec);
    const wheelPos = {
      FL: [spec.a, wr, wid/2 - 0.05], FR: [spec.a, wr, -wid/2 + 0.05],
      RL: [-spec.b, wr, wid/2 - 0.05], RR: [-spec.b, wr, -wid/2 + 0.05],
    };
    return {
      body: body.build(), emissive: emis.build(),
      wheel: wheelData, wheelPos,
      length: len, width: wid,
    };
  }

  function buildPoliceOverlay(spec) {
    // light bar + push bumper; drawn with emissive mode and animated tint.
    const mb = new MeshBuilder();
    const L = spec.a + spec.b;
    const cabCx = spec.a - 0.6; // approx cabin front area
    mb.box(cabCx, 2.05, 0, 0.5, 0.14, 1.3, [0.9, 0.9, 0.9]);
    return mb.build();
  }

  // ---------------- roadside objects ----------------
  function objectMatrix(o) {
    return modelMatrix(o.x, o.y, o.z, o.rot || 0, 0, 0, o.scale || 1, o.scaleY || o.scale || 1, o.scale || 1);
  }

  function addTree(mb, o, mat) {
    const trunk = [0.32, 0.22, 0.14];
    mb.cylinder(0, 1.6, 0, 0.14, 3.2, 6, trunk, mat, 'y');
    const greens = [[0.16, 0.38, 0.14], [0.2, 0.44, 0.16], [0.13, 0.33, 0.12]];
    const g = greens[Math.floor((o.shade || 0.5) * 3) % 3];
    mb.cone(0, 2.4, 0, 1.9, 4.2, 8, g, mat);
    mb.cone(0, 4.6, 0, 1.35, 3.4, 8, g, mat);
    mb.cone(0, 6.4, 0, 0.8, 2.6, 8, g, mat);
  }
  function addRock(mb, o, mat) {
    mb.sphere(0, 0.5, 0, 1, [0.45, 0.44, 0.42], 7, 5, 0.7, mat);
  }
  function addBush(mb, o, mat) {
    mb.sphere(0, 0.6, 0, 0.9, [0.2, 0.4, 0.15], 8, 5, 0.75, mat);
    mb.sphere(0.5, 0.45, 0.3, 0.6, [0.17, 0.36, 0.13], 7, 5, 0.7, mat);
  }
  function addBuilding(mb, o, mat) {
    const w = 8, d = 7, h = o.height || 10;
    const wall = [0.62, 0.58, 0.52];
    mb.box(0, h / 2, 0, w, h, d, wall, mat);
    // roof cap
    mb.box(0, h + 0.15, 0, w + 0.3, 0.3, d + 0.3, [0.3, 0.28, 0.26], mat);
    // window bands (dark inset boxes slightly proud of walls)
    const rows = Math.max(1, Math.floor(h / 3));
    for (let r = 0; r < rows; r++) {
      const y = 1.8 + r * 3;
      mb.box(0, y, d/2 + 0.03, w - 1.2, 1.2, 0.06, [0.15, 0.2, 0.26], mat);
      mb.box(0, y, -d/2 - 0.03, w - 1.2, 1.2, 0.06, [0.15, 0.2, 0.26], mat);
      mb.box(w/2 + 0.03, y, 0, 0.06, 1.2, d - 1.2, [0.15, 0.2, 0.26], mat);
      mb.box(-w/2 - 0.03, y, 0, 0.06, 1.2, d - 1.2, [0.15, 0.2, 0.26], mat);
    }
    // door
    mb.box(0, 1.1, d/2 + 0.04, 1.2, 2.2, 0.08, [0.25, 0.18, 0.12], mat);
  }
  function addSign(mb, o, mat) {
    mb.cylinder(0, 1.5, 0, 0.05, 3, 6, [0.4, 0.4, 0.42], mat, 'y');
    mb.box(0, 3.1, 0, 0.08, 1.1, 1.5, [0.1, 0.35, 0.15], mat);
    mb.box(0, 3.1, 0.05, 0.09, 0.85, 1.25, [0.85, 0.85, 0.82], mat);
  }
  function addLamp(mb, o, mat) {
    mb.cylinder(0, 3.3, 0, 0.09, 6.6, 6, [0.3, 0.32, 0.34], mat, 'y');
    mb.box(0.9, 6.6, 0, 1.8, 0.12, 0.14, [0.3, 0.32, 0.34], mat);
  }

  // Build one merged static mesh for all roadside objects of a world.
  function buildObjectsData(world) {
    const mb = new MeshBuilder();
    for (const o of world.objects) {
      const mat = objectMatrix(o);
      switch (o.type) {
        case 'tree': addTree(mb, o, mat); break;
        case 'rock': addRock(mb, o, mat); break;
        case 'bush': addBush(mb, o, mat); break;
        case 'building': addBuilding(mb, o, mat); break;
        case 'sign': addSign(mb, o, mat); break;
        case 'lamp': addLamp(mb, o, mat); break;
        default: addBush(mb, o, mat);
      }
    }
    return mb.build();
  }

  // ---------------- road ribbon ----------------
  function buildRoadData(world) {
    const mb = new MeshBuilder();
    const pts = world.points;
    const hw = world.halfWidth;
    // profile across: [offsetFactor, u] — shoulder, edge, center, edge, shoulder
    const prof = [[1.22, 1.0], [1.0, 0.90], [0, 0.5], [-1.0, 0.10], [-1.22, 0]];
    const asph = [0.23, 0.23, 0.24];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      for (let k = 0; k < prof.length - 1; k++) {
        const f0 = prof[k][0], f1 = prof[k + 1][0];
        const a = [p0.x + p0.nx * hw * f0, p0.y + 0.07, p0.z + p0.nz * hw * f0];
        const b = [p0.x + p0.nx * hw * f1, p0.y + 0.07, p0.z + p0.nz * hw * f1];
        const c = [p1.x + p1.nx * hw * f1, p1.y + 0.07, p1.z + p1.nz * hw * f1];
        const d = [p1.x + p1.nx * hw * f0, p1.y + 0.07, p1.z + p1.nz * hw * f0];
        mb.quad(a, b, c, d, asph, null, [prof[k][1], p0.s, prof[k + 1][1], p1.s]);
      }
    }
    // crossroads: simple quads
    for (const cr of world.crossRoads) {
      const hwC = cr.halfWidth, hl = cr.halfLen;
      const corners = [];
      for (const [al, ac] of [[-hl, -hwC], [hl, -hwC], [hl, hwC], [-hl, hwC]]) {
        corners.push([cr.cx + cr.tx * al + cr.nx * ac, cr.cy + 0.06, cr.cz + cr.tz * al + cr.nz * ac]);
      }
      mb.quad(corners[0], corners[1], corners[2], corners[3], asph, null, [0.1, 0, 0.9, hl * 2]);
    }
    return mb.build();
  }

  // ---------------- sky dome ----------------
  function buildSkyData() {
    const mb = new MeshBuilder();
    // inverted sphere (flip winding by reversing quad order)
    const r = 1500, segLon = 16, segLat = 10;
    const P = (lon, lat) => {
      const th = (lon / segLon) * Math.PI * 2;
      const ph = (lat / segLat) * Math.PI;
      return [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)];
    };
    for (let la = 0; la < segLat; la++) for (let lo = 0; lo < segLon; lo++) {
      // reversed winding so faces point inward; uv.y encodes height fraction
      const u0 = lo / segLon, u1 = (lo + 1) / segLon;
      const v0 = 1 - la / segLat, v1 = 1 - (la + 1) / segLat;
      const A = P(lo, la), B = P(lo + 1, la), C = P(lo + 1, la + 1), D = P(lo, la + 1);
      const i0 = mb.vert(A, [0, 1, 0], [1, 1, 1], u0, v0);
      const i1 = mb.vert(B, [0, 1, 0], [1, 1, 1], u1, v0);
      const i2 = mb.vert(C, [0, 1, 0], [1, 1, 1], u1, v1);
      const i3 = mb.vert(D, [0, 1, 0], [1, 1, 1], u0, v1);
      mb.idx.push(i0, i2, i1, i0, i3, i2);
    }
    return mb.build();
  }

  // blob shadow quad (unit, scaled per car)
  function buildShadowData() {
    const mb = new MeshBuilder();
    mb.quad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [0, 0, 0], null, [0, 0, 1, 1]);
    return mb.build();
  }

  // ---------------- spatial grid over road points ----------------
  function buildRoadGrid(world, cell) {
    cell = cell || 16;
    const map = new Map();
    const pts = world.points;
    for (let i = 0; i < pts.length; i++) {
      const key = Math.floor(pts[i].x / cell) + ',' + Math.floor(pts[i].z / cell);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(i);
    }
    return { map, cell, points: pts };
  }
  function nearestRoadPoint(grid, x, z, maxRing) {
    maxRing = maxRing || 3;
    const { map, cell, points } = grid;
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    let best = -1, bestD = Infinity;
    for (let r = 0; r <= maxRing; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const arr = map.get((cx + dx) + ',' + (cz + dz));
        if (!arr) continue;
        for (const i of arr) {
          const ddx = points[i].x - x, ddz = points[i].z - z;
          const d = ddx * ddx + ddz * ddz;
          if (d < bestD) { bestD = d; best = i; }
        }
      }
      if (bestD < (r * cell) * (r * cell)) break;
    }
    if (best < 0) return null;
    return { index: best, point: points[best], dist: Math.sqrt(bestD) };
  }

  const api = {
    MeshBuilder, modelMatrix, xf,
    buildCar, buildPoliceOverlay, buildWheel,
    buildObjectsData, buildRoadData, buildSkyData, buildShadowData,
    buildRoadGrid, nearestRoadPoint,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.meshes = api;
})(typeof window !== 'undefined' ? window : globalThis);
