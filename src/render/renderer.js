/*
 * Drive America — WebGL2 renderer (Task 5.1, 5.2, 5.3, 5.5).
 * Forward PBR-lite, hemisphere ambient + sun + Blinn spec, exp2 fog,
 * single 2-cascade-lite directional shadow map (PCF), MSAA resolved FBO +
 * ACES tonemap/vignette/grain post. Static world merged into one mesh.
 * Terrain tiles are cached per chunk key and built incrementally.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  var QUALITY = {
    low:    { renderScale: 0.62, fog: 0.0031, shadows: 0, shadowRes: 512,  trees: 0.45, terrainRes: 16, label: 'Low' },
    medium: { renderScale: 0.82, fog: 0.0022, shadows: 1, shadowRes: 1024, trees: 0.8,  terrainRes: 20, label: 'Medium' },
    high:   { renderScale: 1.0,  fog: 0.0016, shadows: 1, shadowRes: 2048, trees: 1.15, terrainRes: 24, label: 'High' },
    ultra:  { renderScale: 1.15, fog: 0.00125,shadows: 1, shadowRes: 2048, trees: 1.5,  terrainRes: 28, label: 'Ultra' }
  };

  var SUN_DIR = DA.Vec3.norm([-0.44, 0.74, -0.36]);
  var SUN_COLOR = [1.0, 0.93, 0.80];
  var SKY_AMB = [0.42, 0.50, 0.62];
  var GROUND_AMB = [0.30, 0.28, 0.235];

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      throw new Error('shader compile failed: ' + log);
    }
    return sh;
  }
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('program link failed: ' + gl.getProgramInfoLog(p));
    }
    return p;
  }

  function Renderer(canvas) {
    var gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: false, antialias: false, depth: true,
        powerPreference: 'high-performance', stencil: false
      });
    } catch (e) { gl = null; }
    this.canvas = canvas;
    this.gl = gl;
    if (!gl) { this.failed = true; return; }
    this.failed = false;

    this.quality = 'high';
    this.cfg = QUALITY[this.quality];
    this.terrain = DA.makeTerrain('drive-america');
    this.roads = DA.makeRoads('drive-america');
    this._staticKey = null;
    this._carSpec = null;
    this._buildCar = null;
    this.tiles = new Map();     // key -> mesh
    this.tilesBuilding = 0;
    this.maxTileBuildsPerFrame = 2;
    this.staticMesh = null;
    this.staticColliders = [];
    this.time = 0;

    // Programs
    var S = DA.SHADERS;
    this.progScene = program(gl, S.sceneVert, S.sceneFrag);
    this.progSky = program(gl, S.skyVert, S.skyFrag);
    this.progPost = program(gl, S.postVert, S.postFrag);
    this.progDepth = program(gl, S.depthVert, S.depthFrag);

    // Fullscreen triangle for sky & post
    this._triangle = this._makeTriangle(gl);

    // Shadow map
    this.shadowTex = gl.createTexture();
    this.shadowFBO = gl.createFramebuffer();
    this._shadowRes = 0;
    this._setupShadow(this.cfg.shadowRes);

    // Post FBOs (recreated on resize)
    this.sceneFBO = null; this.sceneTex = null; this.msaaFBO = null;
    this._postW = 0; this._postH = 0;

    // Uniform locations
    this.u = {
      scene: this._locs(gl, this.progScene, ['uVP', 'uModel', 'uLightVP', 'uSunDir', 'uSunColor', 'uSkyAmbient', 'uGroundAmbient', 'uFogColor', 'uFogDensity', 'uCamPos', 'uShadowMap', 'uShadowStrength', 'uShadowsEnabled']),
      sky: this._locs(gl, this.progSky, ['uSunDir', 'uCamForward', 'uCamRight', 'uCamUp', 'uTime', 'uFovY', 'uFovX']),
      post: this._locs(gl, this.progPost, ['uScene', 'uVignette', 'uTime']),
      depth: this._locs(gl, this.progDepth, ['uLightVP', 'uModel'])
    };

    this.capabilities = { webgl2: true, shadows: this.cfg.shadows > 0, maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
    this.setViewport(canvas.width, canvas.height);
  }

  Renderer.prototype._locs = function (gl, prog, names) {
    var o = {};
    for (var i = 0; i < names.length; i++) o[names[i]] = gl.getUniformLocation(prog, names[i]);
    return o;
  };

  Renderer.prototype._makeTriangle = function (gl) {
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vao: vao, layout: { aCorner: 0 } };
  };

  Renderer.prototype._setupShadow = function (res) {
    var gl = this.gl;
    if (this._shadowRes === res) return;
    this._shadowRes = res;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, res, res, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  Renderer.prototype.setQuality = function (tier) {
    if (!QUALITY[tier]) tier = 'high';
    this.quality = tier;
    this.cfg = QUALITY[tier];
    this._setupShadow(this.cfg.shadowRes);
    this.tiles.clear(); // terrain colors/res differ per tier? geometry same; keep cache but res changes need rebuild
    this._staticKey = null;
    this.setViewport(this.canvas.width, this.canvas.height);
  };

  Renderer.prototype.setWorldSeed = function (seed) {
    this.terrain = DA.makeTerrain(seed);
    this.roads = DA.makeRoads(seed);
    this.tiles.clear();
    this._staticKey = null;
  };

  Renderer.prototype.setViewport = function (w, h) {
    var gl = this.gl;
    this.canvas.width = Math.max(2, Math.floor(w * this.cfg.renderScale));
    this.canvas.height = Math.max(2, Math.floor(h * this.cfg.renderScale));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  };

  // ---------- Geometry builders ----------
  function GeoBuilder() {
    this.pos = []; this.nrm = []; this.col = []; this.road = []; this.build = []; this.idx = [];
    this.base = 0;
  }
  GeoBuilder.prototype.vertex = function (p, n, c, road, build) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2], 1);
    this.road.push(road ? road[0] : 0, road ? road[1] : 0, road ? road[2] : 0, road ? road[3] : 0);
    this.build.push(build || 0);
    return this.base++;
  };
  GeoBuilder.prototype.tri = function (a, b, c) { this.idx.push(a, b, c); };
  GeoBuilder.prototype.quad = function (a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); };

  GeoBuilder.prototype.box = function (cx, cyBottom, cz, w, h, d, color, build) {
    var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y0 = cyBottom, y1 = cyBottom + h;
    var nUp = [0, 1, 0], nDown = [0, -1, 0], nX = [1, 0, 0], nZ = [0, 0, 1];
    var self = this;
    function face(p1, p2, p3, p4, n, shade) {
      var c = [color[0] * shade, color[1] * shade, color[2] * shade];
      var v0 = self.vertex(p1, n, c, null, build);
      var v1 = self.vertex(p2, n, c, null, build);
      var v2 = self.vertex(p3, n, c, null, build);
      var v3 = self.vertex(p4, n, c, null, build);
      self.quad(v0, v1, v2, v3);
    }
    face([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], nUp, 1.0);      // top
    face([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], nDown, 0.55);   // bottom
    face([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], nX, 0.82);      // +x
    face([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], nX, 0.62);      // -x
    face([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1], nZ, 0.74);      // +z
    face([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], nZ, 0.7);       // -z
  };

  GeoBuilder.prototype.cone = function (cx, cyBase, cz, radius, height, segments, color) {
    var apex = this.vertex([cx, cyBase + height, cz], [0, 1, 0], color, null, 0);
    var ring = [];
    for (var i = 0; i < segments; i++) {
      var a = (i / segments) * Math.PI * 2;
      var nx = Math.cos(a), nz = Math.sin(a);
      ring.push(this.vertex([cx + nx * radius, cyBase, cz + nz * radius], [nx, 0.25, nz], color, null, 0));
    }
    for (var j = 0; j < segments; j++) {
      var a2 = j, b2 = (j + 1) % segments;
      this.tri(apex, ring[a2], ring[b2]);
    }
    // bottom cap
    var bc = this.vertex([cx, cyBase, cz], [0, -1, 0], color, null, 0);
    for (var k = 0; k < segments; k++) this.tri(bc, ring[(k + 1) % segments], ring[k]);
  };

  GeoBuilder.prototype.cylinder = function (cx, cy, cz, radius, length, segments, axis, color) {
    // axis: 'x' (wheel) — build along X.
    var i, ringA = [], ringB = [];
    var half = length / 2;
    for (i = 0; i < segments; i++) {
      var a = (i / segments) * Math.PI * 2;
      var sy = Math.cos(a) * radius, sz = Math.sin(a) * radius;
      var n = axis === 'x' ? [0, Math.cos(a), Math.sin(a)] : [Math.cos(a), 0, Math.sin(a)];
      if (axis === 'x') {
        ringA.push(this.vertex([cx - half, cy + sy, cz + sz], n, color, null, 0));
        ringB.push(this.vertex([cx + half, cy + sy, cz + sz], n, color, null, 0));
      } else {
        ringA.push(this.vertex([cx + sy, cy, cz + sz], n, color, null, 0));
        ringB.push(this.vertex([cx + sy, cy + length, cz + sz], n, color, null, 0));
      }
    }
    for (i = 0; i < segments; i++) {
      var j = (i + 1) % segments;
      this.quad(ringA[i], ringA[j], ringB[j], ringB[i]);
    }
    // caps (simple fans)
    var capN = axis === 'x' ? [-1, 0, 0] : [0, -1, 0];
    var cA = this.vertex(axis === 'x' ? [cx - half, cy, cz] : [cx, cy, cz], capN, color, null, 0);
    var capN2 = axis === 'x' ? [1, 0, 0] : [0, 1, 0];
    var cB = this.vertex(axis === 'x' ? [cx + half, cy, cz] : [cx, cy + length, cz], capN2, color, null, 0);
    for (i = 0; i < segments; i++) {
      var k = (i + 1) % segments;
      if (axis === 'x') { this.tri(cA, ringA[k], ringA[i]); this.tri(cB, ringB[i], ringB[k]); }
      else { this.tri(cA, ringA[i], ringA[k]); this.tri(cB, ringB[k], ringB[i]); }
    }
  };

  Renderer.prototype._uploadMesh = function (b) {
    var gl = this.gl;
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    var stride = 15;
    var data = new Float32Array(b.base * stride);
    for (var i = 0; i < b.base; i++) {
      var o = i * stride;
      data[o] = b.pos[i * 3]; data[o + 1] = b.pos[i * 3 + 1]; data[o + 2] = b.pos[i * 3 + 2];
      data[o + 3] = b.nrm[i * 3]; data[o + 4] = b.nrm[i * 3 + 1]; data[o + 5] = b.nrm[i * 3 + 2];
      data[o + 6] = b.col[i * 4]; data[o + 7] = b.col[i * 4 + 1]; data[o + 8] = b.col[i * 4 + 2]; data[o + 9] = b.col[i * 4 + 3];
      data[o + 10] = b.road[i * 4]; data[o + 11] = b.road[i * 4 + 1]; data[o + 12] = b.road[i * 4 + 2]; data[o + 13] = b.road[i * 4 + 3];
      data[o + 14] = b.build[i];
    }
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    var ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(b.idx), gl.STATIC_DRAW);
    var off = 0;
    var attrs = [3, 3, 4, 4, 1];
    var names = ['aPos', 'aNormal', 'aColor', 'aRoad', 'aBuild'];
    for (var a = 0; a < attrs.length; a++) {
      var loc = gl.getAttribLocation(this.progScene, names[a]);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, attrs[a], gl.FLOAT, false, stride * 4, off);
      }
      off += attrs[a] * 4;
    }
    // Ghost VAO for the depth-only shadow pass: compact position-only buffer so
    // attribute locations can never alias the scene program's layout.
    var ghostVao = gl.createVertexArray();
    gl.bindVertexArray(ghostVao);
    var ghostVbo = gl.createBuffer();
    var compact = new Float32Array(b.base * 3);
    for (var p = 0; p < b.base; p++) {
      compact[p * 3] = b.pos[p * 3]; compact[p * 3 + 1] = b.pos[p * 3 + 1]; compact[p * 3 + 2] = b.pos[p * 3 + 2];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, ghostVbo);
    gl.bufferData(gl.ARRAY_BUFFER, compact, gl.STATIC_DRAW);
    var depthPos = gl.getAttribLocation(this.progDepth, 'aPos');
    if (depthPos >= 0) {
      gl.enableVertexAttribArray(depthPos);
      gl.vertexAttribPointer(depthPos, 3, gl.FLOAT, false, 12, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bindVertexArray(null);
    return { vao: vao, count: b.idx.length, vbo: vbo, ebo: ebo, ghostVao: ghostVao, ghostVbo: ghostVbo };
  };

  // ---------- Terrain tiles ----------
  var TILE = 160;

  Renderer.prototype._tileKey = function (i, j) { return i + ':' + j; };

  Renderer.prototype._buildTile = function (i, j) {
    var cfg = this.cfg, res = cfg.terrainRes;
    var t = this.terrain, roads = this.roads;
    var b = new GeoBuilder();
    var x0 = i * TILE, z0 = j * TILE;
    var step = TILE / res;
    var verts = [];
    for (var gj = 0; gj <= res; gj++) {
      for (var gi = 0; gi <= res; gi++) {
        var x = x0 + gi * step, z = z0 + gj * step;
        var h = t.height(x, z);
        var n = t.normal(x, z);
        var sl = Math.acos(DA.Vec3 ? Math.min(1, Math.max(-1, n[1])) : Math.min(1, Math.max(-1, n[1])));
        var c = this._terrainColor(x, z, h, sl, roads);
        verts.push(b.vertex([x, h, z], n, c, null, 0));
      }
    }
    function vid(gi, gj) { return gj * (res + 1) + gi; }
    for (var gj2 = 0; gj2 < res; gj2++) {
      for (var gi2 = 0; gi2 < res; gi2++) {
        b.quad(vid(gi2, gj2), vid(gi2 + 1, gj2), vid(gi2 + 1, gj2 + 1), vid(gi2, gj2 + 1));
      }
    }
    return this._uploadMesh(b);
  };

  Renderer.prototype._terrainColor = function (x, z, h, slope, roads) {
    var n = DA.PRNG.fbm2D(x * 0.006, z * 0.006, 777, 3) * 0.5 + 0.5;
    var m = DA.PRNG.valueNoise2D(x * 0.045 + 9.1, z * 0.045, 555) * 0.5 + 0.5;
    // grass
    var g = [0.16 + n * 0.10 + m * 0.04, 0.30 + n * 0.115 + m * 0.05, 0.115 + n * 0.06];
    // dry patches
    if (n > 0.66) { var k = (n - 0.66) * 1.6; g[0] += 0.16 * k; g[1] += 0.10 * k; g[2] -= 0.04 * k; }
    // slope -> dirt
    var dirt = Math.min(1, Math.max(0, (slope - 0.38) / 0.30));
    if (dirt > 0) { var d = [0.33, 0.27, 0.185]; g = [g[0] + (d[0] - g[0]) * dirt, g[1] + (d[1] - g[1]) * dirt, g[2] + (d[2] - g[2]) * dirt]; }
    // altitude rock
    var rock = Math.min(1, Math.max(0, (h - 17) / 9));
    if (rock > 0) { var r = [0.36, 0.36, 0.375]; g = [g[0] + (r[0] - g[0]) * rock, g[1] + (r[1] - g[1]) * rock, g[2] + (r[2] - g[2]) * rock]; }
    // road shoulder tint
    try {
      var rd = roads.nearest(x, z);
      if (rd.dist < rd.halfWidth + 2.2) {
        var k2 = 1 - Math.min(1, Math.max(0, (rd.dist - rd.halfWidth) / 2.2));
        var s = [0.34, 0.31, 0.27];
        g = [g[0] + (s[0] - g[0]) * k2 * 0.55, g[1] + (s[1] - g[1]) * k2 * 0.55, g[2] + (s[2] - g[2]) * k2 * 0.55];
      }
    } catch (e) { /* nearest should not throw; keep terrain build resilient */ }
    return g;
  };

  Renderer.prototype._ensureTiles = function (px, pz) {
    var ci = Math.floor(px / TILE), cj = Math.floor(pz / TILE);
    var R = 4, wanted = [];
    for (var j = cj - R; j <= cj + R; j++) {
      for (var i = ci - R; i <= ci + R; i++) {
        var key = this._tileKey(i, j);
        if (!this.tiles.has(key)) wanted.push([i, j, key]);
      }
    }
    // Sort by distance (nearest first), build a couple per frame.
    wanted.sort(function (a, b) {
      var da = (a[0] + 0.5) * TILE - px, dzA = (a[1] + 0.5) * TILE - pz;
      var db = (b[0] + 0.5) * TILE - px, dzB = (b[1] + 0.5) * TILE - pz;
      return (da * da + dzA * dzA) - (db * db + dzB * dzB);
    });
    var builds = 0;
    for (var w = 0; w < wanted.length && builds < this.maxTileBuildsPerFrame; w++) {
      var wt = wanted[w];
      this.tiles.set(wt[2], this._buildTile(wt[0], wt[1]));
      builds++;
    }
    // Drop far tiles
    var dropR = (R + 2) * TILE;
    var self = this;
    this.tiles.forEach(function (mesh, key) {
      var parts = key.split(':');
      var tx = (parseInt(parts[0], 10) + 0.5) * TILE - px;
      var tz = (parseInt(parts[1], 10) + 0.5) * TILE - pz;
      if (Math.hypot(tx, tz) > dropR) {
        var gl = self.gl;
        gl.deleteBuffer(mesh.vbo); gl.deleteBuffer(mesh.ebo); gl.deleteVertexArray(mesh.vao);
        gl.deleteBuffer(mesh.ghostVbo); gl.deleteVertexArray(mesh.ghostVao);
        self.tiles.delete(key);
      }
    });
  };

  // ---------- Static mesh: roads + buildings + trees ----------
  Renderer.prototype._ensureStatic = function (px, pz) {
    var key = Math.floor(px / 40) + ':' + Math.floor(pz / 40);
    if (this._staticKey === key) return;
    this._staticKey = key;

    var b = new GeoBuilder();
    var t = this.terrain, roads = this.roads;
    var cfg = this.cfg;
    var colliders = [];

    // Roads as ribbons draped on terrain.
    var segs = roads.segmentsNear(px, pz, 260);
    var roadType = { local: 0, arterial: 1, highway: 2 };
    for (var s = 0; s < segs.length; s++) {
      var seg = segs[s];
      var ax = seg.ax, az = seg.az, bx = seg.bx, bz = seg.bz;
      var dx = bx - ax, dz = bz - az;
      var len = Math.sqrt(dx * dx + dz * dz);
      if (len < 0.01) continue;
      var ux = dx / len, uz = dz / len;
      var perpX = -uz, perpZ = ux;
      var step = 4;
      var nSeg = Math.max(1, Math.ceil(len / step));
      var typeCode = roadType[seg.type] || 0;
      var hw = seg.halfWidth;
      var along = 0;
      var base = b.base;
      for (var k = 0; k <= nSeg; k++) {
        var f = k / nSeg;
        var x = ax + dx * f, z = az + dz * f;
        var hL = t.height(x + perpX * hw, z + perpZ * hw) + 0.09;
        var hR = t.height(x - perpX * hw, z - perpZ * hw) + 0.09;
        var hC = t.height(x, z) + 0.10;
        var nrm = t.normal(x, z);
        b.vertex([x + perpX * hw, hL, z + perpZ * hw], nrm, [1, 1, 1], [1, 1, along, typeCode], 0);
        b.vertex([x - perpX * hw, hR, z - perpZ * hw], nrm, [1, 1, 1], [1, -1, along, typeCode], 0);
        along += len / nSeg;
      }
      for (var q = 0; q < nSeg; q++) {
        var v0 = base + q * 2, v1 = v0 + 1, v2 = v0 + 2, v3 = v0 + 3;
        b.quad(v0, v1, v3, v2);
      }
    }

    // Buildings near arterials (town centers) + rural scatter.
    var buildings = roads.buildingsNear(px, pz, 260);
    for (var bi = 0; bi < buildings.length; bi++) {
      var bd = buildings[bi];
      var baseY = t.height(bd.x, bd.z) - 0.6;
      var tint = 0.72 + (bd.rng || 0.5) * 0.4;
      var palette = [[0.72, 0.68, 0.62], [0.62, 0.42, 0.33], [0.68, 0.60, 0.46], [0.55, 0.55, 0.57], [0.78, 0.75, 0.70]];
      var col = palette[Math.floor(bd.rng * palette.length * 0.999)];
      b.box(bd.x, baseY, bd.z, bd.w, bd.h, bd.d, [col[0] * tint, col[1] * tint, col[2] * tint], 1);
      colliders.push({ x: bd.x, z: bd.z, r: Math.max(bd.w, bd.d) * 0.72 });
    }

    // Trees: instanced-ish merged cones.
    var trees = roads.treesNear(px, pz, 210, this.cfg.trees);
    for (var ti = 0; ti < trees.length; ti++) {
      var tr = trees[ti];
      var ty = t.height(tr.x, tr.z);
      var sc = tr.s;
      var green = 0.72 + (tr.s - 0.6) * 0.35;
      // trunk
      b.cylinder(tr.x, ty - 0.2, tr.z, 0.30 * sc, 2.3 * sc, 5, 'y', [0.24, 0.17, 0.11]);
      // cone canopy
      b.cone(tr.x, ty + 1.55 * sc, tr.z, 1.75 * sc, 3.9 * sc, 7, [0.13 * green + 0.05, 0.28 * green + 0.07, 0.10 * green + 0.03]);
      colliders.push({ x: tr.x, z: tr.z, r: 0.5 * sc });
    }

    // Upload
    if (this.staticMesh) {
      var gl = this.gl;
      gl.deleteBuffer(this.staticMesh.vbo); gl.deleteBuffer(this.staticMesh.ebo); gl.deleteVertexArray(this.staticMesh.vao);
      gl.deleteBuffer(this.staticMesh.ghostVbo); gl.deleteVertexArray(this.staticMesh.ghostVao);
    }
    this.staticMesh = this._uploadMesh(b);
    this.staticColliders = colliders;
  };

  // ---------- Car mesh ----------
  Renderer.prototype.buildVehicleMesh = function (spec) {
    var b = new GeoBuilder();
    var paint = [((spec.paint >> 16) & 255) / 255, ((spec.paint >> 8) & 255) / 255, (spec.paint & 255) / 255];
    var dark = [0.10, 0.10, 0.11];
    var glass = [0.075, 0.09, 0.115];
    var accent = [((spec.accent >> 16) & 255) / 255, ((spec.accent >> 8) & 255) / 255, (spec.accent & 255) / 255];

    // Lower body (sculpted two-box)
    b.box(0, 0.30, 0, 1.86, 0.52, spec.bodyLen || 4.55, paint, 0);            // main slab
    b.box(0, 0.74, -0.18, 1.78, 0.34, (spec.bodyLen || 4.55) * 0.62, paint, 0); // cabin base roll
    b.box(0, 0.78, -0.18, 1.66, 0.46, (spec.bodyLen || 4.55) * 0.55, glass, 0); // glasshouse
    b.box(0, 0.30, (spec.bodyLen || 4.55) * 0.5 - 0.12, 1.80, 0.22, 0.16, dark, 0); // front bumper
    b.box(0, 0.30, -(spec.bodyLen || 4.55) * 0.5 + 0.12, 1.80, 0.22, 0.16, dark, 0); // rear bumper
    b.box(0, 0.42, (spec.bodyLen || 4.55) * 0.5 - 0.10, 1.10, 0.10, 0.10, accent, 0); // grille
    // Headlights (bright slabs)
    b.box(-0.62, 0.52, (spec.bodyLen || 4.55) * 0.5 - 0.03, 0.34, 0.09, 0.06, [0.95, 0.93, 0.80], 0);
    b.box(0.62, 0.52, (spec.bodyLen || 4.55) * 0.5 - 0.03, 0.34, 0.09, 0.06, [0.95, 0.93, 0.80], 0);
    // Taillights
    b.box(-0.62, 0.52, -(spec.bodyLen || 4.55) * 0.5 + 0.03, 0.38, 0.09, 0.06, [0.72, 0.06, 0.05], 0);
    b.box(0.62, 0.52, -(spec.bodyLen || 4.55) * 0.5 + 0.03, 0.38, 0.09, 0.06, [0.72, 0.06, 0.05], 0);

    this._carMesh = this._uploadMesh(b);

    // Wheels as separate meshes
    this._wheelMeshes = [];
    for (var i = 0; i < 4; i++) {
      var wb = new GeoBuilder();
      wb.cylinder(0, 0, 0, spec.wheelRadius, 0.27, 12, 'x', [0.09, 0.09, 0.095]);
      wb.cylinder(0.005, 0, 0, spec.wheelRadius * 0.62, 0.285, 10, 'x', [0.62, 0.63, 0.65]);
      this._wheelMeshes.push(this._uploadMesh(wb));
    }
    this._carSpec = spec;
  };

  // ---------- Frame ----------
  Renderer.prototype.beginFrame = function () { this.time += 1 / 60; };

  Renderer.prototype.render = function (view) {
    // view: {eye, target, fovy, vehicle, spec, time, shadowStrength}
    var gl = this.gl, cfg = this.cfg;
    var S = DA.SHADERS;

    var vpMat = DA.Mat4.create(), viewMat = DA.Mat4.create(), proj = DA.Mat4.create();
    DA.Mat4.lookAt(viewMat, view.eye, view.target, [0, 1, 0]);
    DA.Mat4.perspective(proj, view.fovy, this.canvas.width / this.canvas.height, 0.35, 1500);
    DA.Mat4.multiply(vpMat, proj, viewMat);

    // Light (shadow) matrix
    var carPos = view.carPos || view.target;
    var lightEye = DA.Vec3.add(carPos, DA.Vec3.scale(SUN_DIR, 130));
    var lightView = DA.Mat4.create(), lightProj = DA.Mat4.create(), lightVP = DA.Mat4.create();
    DA.Mat4.lookAt(lightView, lightEye, carPos, [0, 1, 0]);
    DA.Mat4.ortho(lightProj, -58, 58, -58, 58, 12, 280);
    DA.Mat4.multiply(lightVP, lightProj, lightView);

    var identity = DA.Mat4.identity(DA.Mat4.create());

    // ---- Shadow pass ----
    if (cfg.shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
      gl.viewport(0, 0, this._shadowRes, this._shadowRes);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(this.progDepth);
      gl.uniformMatrix4fv(this.u.depth.uLightVP, false, lightVP);
      var self = this;
      var drawDepth = function (mesh, model) {
        gl.uniformMatrix4fv(self.u.depth.uModel, false, model);
        gl.bindVertexArray(mesh.ghostVao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      };
      this.tiles.forEach(function (mesh) { drawDepth(mesh, identity); });
      if (this.staticMesh) drawDepth(this.staticMesh, identity);
      if (this._carMesh) this._drawCarDepth(drawDepth, view);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // ---- Scene target (multisample if available, else single-sample scene FBO) ----
    if (this._postW !== this.canvas.width || this._postH !== this.canvas.height) {
      this._rebuildPostBuffers(this.canvas.width, this.canvas.height);
    }
    var sceneTarget = this.msaaFBO || this.sceneFBO;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.55, 0.62, 0.68, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    // Sky (no depth write)
    gl.depthMask(false);
    gl.useProgram(this.progSky);
    gl.bindVertexArray(this._triangle.vao);
    var aspect = this.canvas.width / this.canvas.height;
    var fovScaleY = Math.tan(view.fovy / 2);
    var fovScaleX = fovScaleY * aspect;
    var eye = view.eye, tgt = view.target;
    var fwd = DA.Vec3.norm(DA.Vec3.sub(tgt, eye));
    var right = DA.Vec3.norm(DA.Vec3.cross(fwd, [0, 1, 0]));
    var up = DA.Vec3.cross(right, fwd);
    gl.uniform3fv(this.u.sky.uSunDir, SUN_DIR);
    gl.uniform3fv(this.u.sky.uCamForward, fwd);
    gl.uniform3fv(this.u.sky.uCamRight, right);
    gl.uniform3fv(this.u.sky.uCamUp, up);
    gl.uniform1f(this.u.sky.uTime, this.time);
    gl.uniform1f(this.u.sky.uFovY, fovScaleY);
    gl.uniform1f(this.u.sky.uFovX, fovScaleX);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.depthMask(true);

    // Scene program
    gl.useProgram(this.progScene);
    gl.uniformMatrix4fv(this.u.scene.uVP, false, vpMat);
    gl.uniformMatrix4fv(this.u.scene.uLightVP, false, lightVP);
    gl.uniformMatrix4fv(this.u.scene.uModel, false, identity);
    gl.uniform3fv(this.u.scene.uSunDir, SUN_DIR);
    gl.uniform3fv(this.u.scene.uSunColor, SUN_COLOR);
    gl.uniform3fv(this.u.scene.uSkyAmbient, SKY_AMB);
    gl.uniform3fv(this.u.scene.uGroundAmbient, GROUND_AMB);

    // Fog color from sky horizon
    var fogCol = [0.72, 0.77, 0.80];
    gl.uniform3fv(this.u.scene.uFogColor, fogCol);
    gl.uniform1f(this.u.scene.uFogDensity, cfg.fog);
    gl.uniform3fv(this.u.scene.uCamPos, eye);
    gl.uniform1i(this.u.scene.uShadowMap, 0);
    gl.uniform1f(this.u.scene.uShadowStrength, 0.62);
    gl.uniform1i(this.u.scene.uShadowsEnabled, cfg.shadows ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

    this.tiles.forEach(function (mesh) {
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    });
    if (this.staticMesh) {
      gl.bindVertexArray(this.staticMesh.vao);
      gl.drawElements(gl.TRIANGLES, this.staticMesh.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);

    // Car (own model matrix)
    this._drawCar(view, vpMat, lightVP, eye, fogCol);

    gl.bindVertexArray(null);

    // ---- Resolve MSAA + post ----
    if (this.msaaFBO) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaFBO);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFBO);
      gl.blitFramebuffer(0, 0, this.canvas.width, this.canvas.height,
                         0, 0, this.canvas.width, this.canvas.height,
                         gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.progPost);
    gl.bindVertexArray(this._triangle.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.uniform1i(this.u.post.uScene, 0);
    gl.uniform1f(this.u.post.uVignette, 0.30);
    gl.uniform1f(this.u.post.uTime, this.time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
  };

  Renderer.prototype._drawCar = function (view, vpMat, lightVP, eye, fogCol) {
    if (!this._carMesh) return;
    var gl = this.gl, spec = this._carSpec;
    var v = view.vehicle;

    // Body matrix: translate + yaw + pitch + roll
    var m = DA.Mat4.create();
    DA.Mat4.fromYaw(m, v.x, v.y, v.z, v.yaw, 1);
    DA.Mat4.rotateX(m, m, v.bodyPitch);
    DA.Mat4.rotateZ(m, m, v.bodyRoll);

    gl.useProgram(this.progScene);
    gl.uniformMatrix4fv(this.u.scene.uVP, false, vpMat);
    gl.uniformMatrix4fv(this.u.scene.uModel, false, m);
    gl.uniform3fv(this.u.scene.uCamPos, eye);
    gl.uniform3fv(this.u.scene.uFogColor, fogCol);
    gl.uniform1f(this.u.scene.uFogDensity, this.cfg.fog);
    gl.uniformMatrix4fv(this.u.scene.uLightVP, false, lightVP);
    gl.bindVertexArray(this._carMesh.vao);
    gl.drawElements(gl.TRIANGLES, this._carMesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);

    // Wheels
    var wheelBase = spec.lf + spec.lr;
    var offsets = [
      [-spec.trackF / 2, spec.wheelRadius, spec.lf],
      [spec.trackF / 2, spec.wheelRadius, spec.lf],
      [-spec.trackR / 2, spec.wheelRadius, -spec.lr],
      [spec.trackR / 2, spec.wheelRadius, -spec.lr]
    ];
    for (var i = 0; i < 4; i++) {
      var front = i < 2;
      var wm = DA.Mat4.create();
      DA.Mat4.fromYaw(wm, v.x, v.y, v.z, v.yaw, 1);
      DA.Mat4.rotateX(wm, wm, v.bodyPitch);
      DA.Mat4.rotateZ(wm, wm, v.bodyRoll);
      DA.Mat4.translate(wm, wm, offsets[i]);
      if (front) DA.Mat4.rotateY(wm, wm, -v.steerVis);
      DA.Mat4.rotateX(wm, wm, v.wheelRot);
      gl.uniformMatrix4fv(this.u.scene.uModel, false, wm);
      gl.bindVertexArray(this._wheelMeshes[i].vao);
      gl.drawElements(gl.TRIANGLES, this._wheelMeshes[i].count, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
    }
  };

  Renderer.prototype._drawCarDepth = function (drawDepth, view) {
    var spec = this._carSpec, v = view.vehicle;
    var m = DA.Mat4.create();
    DA.Mat4.fromYaw(m, v.x, v.y, v.z, v.yaw, 1);
    DA.Mat4.rotateX(m, m, v.bodyPitch);
    DA.Mat4.rotateZ(m, m, v.bodyRoll);
    drawDepth(this._carMesh, m);
  };

  Renderer.prototype._rebuildPostBuffers = function (w, h) {
    var gl = this.gl;
    this._postW = w; this._postH = h;
    if (this.sceneFBO) {
      gl.deleteFramebuffer(this.sceneFBO); gl.deleteTexture(this.sceneTex);
      gl.deleteFramebuffer(this.msaaFBO);
    }
    // Resolve texture
    this.sceneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.sceneFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
    var sceneDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, sceneDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, sceneDepth);
    // MSAA renderbuffer
    this.msaaFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFBO);
    var colorRB = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, colorRB);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colorRB);
    var depthRB = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRB);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRB);
    var status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) this.msaaFBO = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  };

  Renderer.prototype.getStats = function () {
    return { tiles: this.tiles.size, triangles: 'n/a', quality: this.quality };
  };

  DA.Renderer = Renderer;
  DA.RENDERER_QUALITY = QUALITY;
})();
