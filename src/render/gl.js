/*
 * render/gl.js — WebGL plumbing: context creation with fallbacks,
 * shader programs, buffers, and a minimal mat4 library.
 *
 * Portability strategy (SPEC 7 / 15): shaders are written in GLSL ES 1.00,
 * which compiles under both WebGL2 and WebGL1. We try contexts in order:
 * webgl2 -> webgl -> experimental-webgl. If all fail, the game reports a
 * platform-limited capability and does not lie about rendering.
 *
 * No instancing/VAOs (WebGL1-safe). MSAA via context antialias attribute.
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});

  // ---------------- mat4 (column-major, like WebGL) ----------------
  function m4identity() {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
  function m4multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }
  function m4perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f;
    o[10] = (far + near) / (near - far);
    o[11] = -1;
    o[14] = (2 * far * near) / (near - far);
    return o;
  }
  function m4translate(m, x, y, z) {
    const o = m4identity();
    o[12] = x; o[13] = y; o[14] = z;
    return m4multiply(m, o);
  }
  function m4scale(m, x, y, z) {
    const o = m4identity();
    o[0] = x; o[5] = y; o[10] = z;
    return m4multiply(m, o);
  }
  function m4rotateX(m, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const o = new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
    return m4multiply(m, o);
  }
  function m4rotateY(m, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const o = new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
    return m4multiply(m, o);
  }
  function m4rotateZ(m, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const o = new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
    return m4multiply(m, o);
  }
  function m4lookAt(eye, center, up) {
    let zx = eye[0]-center[0], zy = eye[1]-center[1], zz = eye[2]-center[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx/=l; zy/=l; zz/=l;
    let xx = up[1]*zz - up[2]*zy, xy = up[2]*zx - up[0]*zz, xz = up[0]*zy - up[1]*zx;
    l = Math.hypot(xx, xy, xz);
    if (l < 1e-6) { xx = 1; xy = 0; xz = 0; } else { xx/=l; xy/=l; xz/=l; }
    const yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
    const o = new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx*eye[0]+xy*eye[1]+xz*eye[2]),
      -(yx*eye[0]+yy*eye[1]+yz*eye[2]),
      -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1]);
    return o;
  }
  // normal matrix (transpose of inverse of upper 3x3) — approximate with mat3 of model
  function m3fromMat4(m) {
    return new Float32Array([m[0],m[1],m[2], m[4],m[5],m[6], m[8],m[9],m[10]]);
  }

  // ---------------- context ----------------
  function createContext(canvas, opts) {
    opts = opts || {};
    const names = ['webgl2', 'webgl', 'experimental-webgl'];
    const attrs = {
      antialias: opts.antialias !== false,
      depth: true,
      stencil: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    };
    let gl = null, api = null;
    for (const n of names) {
      try {
        gl = canvas.getContext(n, attrs);
      } catch (e) { gl = null; }
      if (gl) { api = n; break; }
    }
    if (!gl) return null;
    return { gl, api, isWebGL2: api === 'webgl2' };
  }

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile failed: ' + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('Program link failed: ' + gl.getProgramInfoLog(p));
    }
    gl.deleteShader(vs); gl.deleteShader(fs);
    p._locs = {};
    p._u = {};
    return p;
  }

  function loc(prog, gl, name) {
    if (prog._locs[name] === undefined) {
      prog._locs[name] = gl.getAttribLocation(prog, name);
    }
    return prog._locs[name];
  }
  function uni(prog, gl, name) {
    if (!(name in prog._u)) prog._u[name] = gl.getUniformLocation(prog, name);
    return prog._u[name];
  }

  function makeBuffer(gl, target, data, usage) {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage || gl.STATIC_DRAW);
    return b;
  }

  // mesh: {pos, nor, col, uv, idx} Float32Arrays / Uint16|32Array
  function createMesh(gl, data) {
    const idxType = data.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    const ext32 = idxType === gl.UNSIGNED_INT ? gl.getExtension('OES_element_index_uint') : null;
    const mesh = {
      posBuf: makeBuffer(gl, gl.ARRAY_BUFFER, data.pos),
      norBuf: makeBuffer(gl, gl.ARRAY_BUFFER, data.nor),
      colBuf: data.col ? makeBuffer(gl, gl.ARRAY_BUFFER, data.col) : null,
      uvBuf: data.uv ? makeBuffer(gl, gl.ARRAY_BUFFER, data.uv) : null,
      idxBuf: makeBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, data.idx),
      count: data.idx.length,
      idxType,
      ext32: !!ext32,
    };
    return mesh;
  }

  function deleteMesh(gl, mesh) {
    if (!mesh) return;
    gl.deleteBuffer(mesh.posBuf);
    gl.deleteBuffer(mesh.norBuf);
    if (mesh.colBuf) gl.deleteBuffer(mesh.colBuf);
    if (mesh.uvBuf) gl.deleteBuffer(mesh.uvBuf);
    gl.deleteBuffer(mesh.idxBuf);
  }

  function bindAttr(gl, prog, buf, size, stride, offset) {
    const l = loc(prog, gl, bindAttr._name);
    if (l < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride || 0, offset || 0);
  }

  function drawMesh(gl, prog, mesh, model) {
    gl.uniformMatrix4fv(uni(prog, gl, 'uModel'), false, model);
    gl.uniformMatrix3fv(uni(prog, gl, 'uNormalMat'), false, m3fromMat4(model));
    bindAttr._name = 'aPos'; bindAttr(gl, prog, mesh.posBuf, 3);
    bindAttr._name = 'aNormal'; bindAttr(gl, prog, mesh.norBuf, 3);
    if (mesh.colBuf) { bindAttr._name = 'aColor'; bindAttr(gl, prog, mesh.colBuf, 3); }
    if (mesh.uvBuf) { bindAttr._name = 'aUV'; bindAttr(gl, prog, mesh.uvBuf, 2); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.idxType, 0);
  }

  const api = {
    m4identity, m4multiply, m4perspective, m4translate, m4scale,
    m4rotateX, m4rotateY, m4rotateZ, m4lookAt, m3fromMat4,
    createContext, createProgram, createMesh, deleteMesh, drawMesh, uni,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.gl = api;
})(typeof window !== 'undefined' ? window : globalThis);
