// DRIVE AMERICA — render/meshes.js
// Mesh primitives + instancing helpers for the WebGL2 mini-engine.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.meshes = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // A flat ground plane covering a square region, subdivided into grid cells.
  // Returns {positions:[], normals:[], indices:[]} in XY (we map X→x, Y→z, Z→up).
  function groundPlane(size, cells) {
    const positions = [], normals = [], indices = [];
    const half = size / 2;
    for (let j = 0; j <= cells; j++) {
      for (let i = 0; i <= cells; i++) {
        const x = -half + (i / cells) * size;
        const z = -half + (j / cells) * size;
        positions.push(x, 0, z);
        normals.push(0, 1, 0);
      }
    }
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const a = j * (cells + 1) + i;
        const b = a + 1;
        const c = a + (cells + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    return { positions: positions, normals: normals, indices: indices };
  }

  // A road ribbon along a centerline polyline (list of [x,z]) with a given width.
  // Produces triangulated asphalt geometry following sampleSurface heights via a callback.
  function roadMesh(points, width, heightAt) {
    const positions = [], normals = [], indices = [];
    const left = [], right = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const h = heightAt ? heightAt(p[0], p[2]) : 0;
      let dir;
      if (i === points.length - 1) dir = [points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]];
      else if (i === 0) dir = [points[i + 1][0] - p[0], points[i + 1][2] - p[2]];
      else dir = [points[i + 1][0] - points[i - 1][0], points[i + 1][2] - points[i - 1][2]];
      const dlen = Math.hypot(dir[0], dir[1]) || 1;
      const nx = -dir[1] / dlen, nz = dir[0] / dlen;
      const hw = width / 2;
      left.push([p[0] + nx * hw, h, p[2] + nz * hw]);
      right.push([p[0] - nx * hw, h, p[2] - nz * hw]);
    }
    for (let i = 0; i < points.length; i++) {
      const l = left[i], r = right[i];
      positions.push(l[0], l[1], l[2], r[0], r[1], r[2]);
      normals.push(0, 1, 0, 0, 1, 0);
    }
    for (let i = 0; i < points.length - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    return { positions: positions, normals: normals, indices: indices };
  }

  // A unit box (centered at origin, size 1). Used for the vehicle body and objects.
  function unitBox() {
    const p = [
      -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5, // bottom
      -0.5, 1, -0.5, 0.5, 1, -0.5, 0.5, 1, 0.5, -0.5, 1, 0.5,  // top
      -0.5, 0, -0.5, -0.5, 1, -0.5, -0.5, 1, 0.5, -0.5, 0, 0.5, // -x
      0.5, 0, -0.5, 0.5, 1, -0.5, 0.5, 1, 0.5, 0.5, 0, 0.5,    // +x
      -0.5, 0, 0.5, -0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 0, 0.5,    // +z
      -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0.5, -0.5, 1, -0.5, // -z
    ];
    const n = [
      0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
      0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
      -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
      1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
      0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
      0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
    ];
    const idx = [
      0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7,
      8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 15,
      16, 17, 18, 16, 18, 19, 20, 21, 22, 20, 22, 23,
      24, 25, 26, 24, 26, 27,
    ];
    return { positions: p, normals: n, indices: idx };
  }

  // Upload a mesh to a WebGL buffer set and return a draw handle.
  function upload(gl, mesh) {
    const pos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.positions), gl.STATIC_DRAW);
    const nrm = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nrm);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.normals), gl.STATIC_DRAW);
    const idx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.indices), gl.STATIC_DRAW);
    return { pos: pos, nrm: nrm, idx: idx, count: mesh.indices.length };
  }

  return { groundPlane: groundPlane, roadMesh: roadMesh, unitBox: unitBox, upload: upload };
});
