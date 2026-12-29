// Drive America — GPU buffer and vertex-array helpers (task 3.1.4.1).
// Owns the WebGL2 plumbing: interleaved static/dynamic meshes, VAOs, index
// types, uniform setters, per-frame draw statistics and explicit disposal, so
// the scene modules never touch raw GL state. GL is injected, which lets the
// headless smoke harness verify the full call sequence.
DA.renderBuffer = (function () {
  "use strict";

  // Interleaved vertex layout: position(3) normal(3) color(3) uv(2) = 11 floats
  const FLOATS_PER_VERTEX = 11;
  const STRIDE_BYTES = FLOATS_PER_VERTEX * 4;

  // Append a vertex to a growing mesh description.
  function pushVertex(geo, x, y, z, nx, ny, nz, r, g, b, u, v) {
    geo.vertices.push(x, y, z, nx, ny, nz, r, g, b, u === undefined ? 0 : u, v === undefined ? 0 : v);
    return (geo.vertices.length / FLOATS_PER_VERTEX) - 1;
  }

  function emptyGeo(name) {
    return { name: name || "mesh", vertices: [], indices: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  }

  function growBounds(geo, x, y, z) {
    if (x < geo.min[0]) geo.min[0] = x;
    if (y < geo.min[1]) geo.min[1] = y;
    if (z < geo.min[2]) geo.min[2] = z;
    if (x > geo.max[0]) geo.max[0] = x;
    if (y > geo.max[1]) geo.max[1] = y;
    if (z > geo.max[2]) geo.max[2] = z;
  }

  // Convert a plain {vertices, indices} description into typed arrays.
  function pack(geo) {
    const verts = new Float32Array(geo.vertices);
    const count = geo.vertices.length / FLOATS_PER_VERTEX;
    const use32 = count > 65535;
    const idx = use32 ? new Uint32Array(geo.indices) : new Uint16Array(geo.indices);
    const empty = [Infinity, Infinity, Infinity];
    const bbox = {
      min: geo.min[0] === Infinity ? empty.slice() : geo.min.slice(),
      max: geo.max[0] === -Infinity ? empty.slice() : geo.max.slice(),
    };
    bbox.center = [
      (bbox.min[0] + bbox.max[0]) / 2, (bbox.min[1] + bbox.max[1]) / 2, (bbox.min[2] + bbox.max[2]) / 2,
    ];
    bbox.radius = 0.5 * Math.hypot(bbox.max[0] - bbox.min[0], bbox.max[1] - bbox.min[1], bbox.max[2] - bbox.min[2]);
    return {
      vertices: verts,
      indices: idx,
      vertexCount: count,
      triangleCount: geo.indices.length / 3,
      indexType: use32 ? "uint32" : "uint16",
      bbox,
    };
  }

  class MeshGPU {
    constructor(gl, packed, opts) {
      const o = opts || {};
      const glConst = o.glConst || gl;
      this.gl = gl;
      this.usage = o.usage || "static";
      this.packed = packed;
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, packed.vertices, this.usage === "dynamic" ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      const aPos = o.aPos !== undefined ? o.aPos : 0;
      const aNor = o.aNor !== undefined ? o.aNor : 1;
      const aCol = o.aCol !== undefined ? o.aCol : 2;
      const aUv = o.aUv !== undefined ? o.aUv : 3;
      if (aPos >= 0) { gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, STRIDE_BYTES, 0); }
      if (aNor >= 0) { gl.enableVertexAttribArray(aNor); gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, STRIDE_BYTES, 12); }
      if (aCol >= 0) { gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, STRIDE_BYTES, 24); }
      if (aUv >= 0) { gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, STRIDE_BYTES, 36); }
      this.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, packed.indices, this.usage === "dynamic" ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.indexType = packed.indexType === "uint32" ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      this.count = packed.indices.length;
      this.triangles = packed.triangleCount;
      this.disposed = false;
      void glConst;
    }

    // Replace the vertex data of a dynamic mesh (used for vehicle/prop streams).
    update(packed) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, packed.vertices);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, packed.indices, gl.DYNAMIC_DRAW);
      this.indexType = packed.indexType === "uint32" ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      this.count = packed.indices.length;
      this.triangles = packed.triangleCount;
      this.packed = packed;
    }

    draw(stats) {
      const gl = this.gl;
      if (this.count === 0) return false;
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.count, this.indexType, 0);
      gl.bindVertexArray(null);
      if (stats) { stats.drawCalls++; stats.triangles += this.triangles; }
      return true;
    }

    dispose() {
      const gl = this.gl;
      if (this.disposed) return;
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.ibo) gl.deleteBuffer(this.ibo);
      this.disposed = true;
    }
  }

  function upload(gl, geo, opts) {
    return new MeshGPU(gl, geo.indices ? geo : pack(geo), opts);
  }

  // Instanced mesh: base geometry drawn N times with per-instance attributes.
  // Instance layout (11 floats): offset(x,y,z) yaw scale(x,y,z) tint(r,g,b).
  const INSTANCE_FLOATS = 11;
  const INSTANCE_STRIDE = INSTANCE_FLOATS * 4;
  class InstancedMeshGPU extends MeshGPU {
  constructor(gl, packed, instances, opts) {
    const o = opts || {};
    super(gl, packed, o);
    this.count0 = this.count;
    this.aOffset = o.aOffset === undefined ? 4 : o.aOffset;
    this.aScale = o.aScale === undefined ? 5 : o.aScale;   // xyz + yaw packed as (yaw in w)
    this.aTint = o.aTint === undefined ? 6 : o.aTint;
    gl.bindVertexArray(this.vao);
    this.ibo2 = gl.createBuffer();
    this.instanceData = instances instanceof Float32Array ? instances : new Float32Array(instances || []);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo2);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData, o.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    // aOffset: vec4 (x, y, z, yaw)
    gl.enableVertexAttribArray(this.aOffset);
    gl.vertexAttribPointer(this.aOffset, 4, gl.FLOAT, false, INSTANCE_STRIDE, 0);
    gl.vertexAttribDivisor(this.aOffset, 1);
    // aScale: vec4 (sx, sy, sz, kind)
    gl.enableVertexAttribArray(this.aScale);
    gl.vertexAttribPointer(this.aScale, 4, gl.FLOAT, false, INSTANCE_STRIDE, 16);
    gl.vertexAttribDivisor(this.aScale, 1);
    // aTint: vec3
    gl.enableVertexAttribArray(this.aTint);
    gl.vertexAttribPointer(this.aTint, 3, gl.FLOAT, false, INSTANCE_STRIDE, 32);
    gl.vertexAttribDivisor(this.aTint, 1);
    gl.bindVertexArray(null);
    this.instances = this.instanceData.length / INSTANCE_FLOATS;
    gl.__stats = gl.__stats || { instances: 0 };
    gl.__stats.instances += this.instances;
  }
  drawInstanced(stats) {
    const gl = this.gl;
    if (!this.instances || !this.count0) return false;
    gl.bindVertexArray(this.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.count0, this.indexType, 0, this.instances);
    gl.bindVertexArray(null);
    if (stats) { stats.drawCalls++; stats.triangles += this.triangles * this.instances; stats.instances = (stats.instances || 0) + this.instances; }
    return true;
  };
  dispose() {
    if (this.ibo2) this.gl.deleteBuffer(this.ibo2);
    super.dispose();
  }
  }

  // Collect instances into the packed layout. push(x,y,z,yaw,sx,sy,sz,kind,r,g,b)
  function instanceWriter() {
    const out = [];
    return {
      push(x, y, z, yaw, sx, sy, sz, kind, r, g, b) {
        out.push(x, y, z, yaw || 0, sx, sy, sz, kind || 0, r, g, b);
      },
      get length() { return out.length / INSTANCE_FLOATS; },
      array() { return new Float32Array(out); },
    };
  }

  // --- uniform helpers -----------------------------------------------------
  function makeUniformSetter(gl, program) {
    const cache = Object.create(null);
    const loc = (name) => {
      if (!(name in cache)) cache[name] = gl.getUniformLocation(program, name);
      return cache[name];
    };
    return {
      loc,
      mat4(name, m) { const l = loc(name); if (l) gl.uniformMatrix4fv(l, false, m instanceof Float32Array ? m : new Float32Array(m)); },
      vec3(name, v) { const l = loc(name); if (l) gl.uniform3f(l, v[0], v[1], v[2]); },
      vec2(name, v) { const l = loc(name); if (l) gl.uniform2f(l, v[0], v[1]); },
      f(name, v) { const l = loc(name); if (l) gl.uniform1f(l, v); },
      i(name, v) { const l = loc(name); if (l) gl.uniform1i(l, v); },
    };
  }

  // Gribb-Hartmann frustum plane extraction from a column-major VP matrix.
  function frustumPlanes(vp) {
    const m = vp;
    const rows = [
      [m[0], m[4], m[8], m[12]],
      [m[1], m[5], m[9], m[13]],
      [m[2], m[6], m[10], m[14]],
      [m[3], m[7], m[11], m[15]],
    ];
    const mk = (a, b, sign) => {
      const p = [a[0] + sign * b[0], a[1] + sign * b[1], a[2] + sign * b[2], a[3] + sign * b[3]];
      const len = Math.hypot(p[0], p[1], p[2]) || 1;
      return [p[0] / len, p[1] / len, p[2] / len, p[3] / len];
    };
    return [
      mk(rows[3], rows[0], 1),  // left
      mk(rows[3], rows[0], -1), // right
      mk(rows[3], rows[1], 1),  // bottom
      mk(rows[3], rows[1], -1), // top
      mk(rows[3], rows[2], 1),  // near
      mk(rows[3], rows[2], -1), // far
    ];
  }

  function sphereVisible(planes, center, radius) {
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i];
      if (p[0] * center[0] + p[1] * center[1] + p[2] * center[2] + p[3] < -radius) return false;
    }
    return true;
  }

  function newStats() { return { drawCalls: 0, triangles: 0, culled: 0, uploads: 0, instances: 0, batches: {} }; }

  return {
    FLOATS_PER_VERTEX, STRIDE_BYTES, INSTANCE_FLOATS, INSTANCE_STRIDE,
    emptyGeo, pushVertex, growBounds, pack, InstancedMeshGPU, instanceWriter,
    MeshGPU, upload, makeUniformSetter, frustumPlanes, sphereVisible, newStats,
    uploadInstanced(gl, geo, instances, opts) {
      return new InstancedMeshGPU(gl, geo.indices ? geo : pack(geo), instances, opts);
    },
  };
})();
