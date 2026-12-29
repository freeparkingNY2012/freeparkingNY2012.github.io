// DRIVE AMERICA — render/sky.js
// Simple sky: a fullscreen gradient drawn in the background pass (VIS-010).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.sky = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // A gradient sky shader (vertex fullscreen quad → fragment top/bottom color blend).
  const VS = `#version 300 es
  in vec2 aPos;
  void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = `#version 300 es
  precision highp float;
  uniform vec3 uTop;
  uniform vec3 uBottom;
  out vec4 frag;
  void main(){
    float t = clamp(gl_FragCoord.y / 600.0, 0.0, 1.0);
    vec3 c = mix(uBottom, uTop, t);
    frag = vec4(c, 1.0);
  }`;

  function create(gl, renderer) {
    const prog = renderer.createProgram(gl, VS, FS);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog.program, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return {
      prog: prog, vao: vao,
      draw: function (w, h, topColor, bottomColor) {
        gl.useProgram(prog.program);
        // Default blue sky if no time-based colors are supplied.
        gl.uniform3f(prog.loc.uTop,
          (topColor ? topColor[0] : 0.30), (topColor ? topColor[1] : 0.52), (topColor ? topColor[2] : 0.82));
        gl.uniform3f(prog.loc.uBottom,
          (bottomColor ? bottomColor[0] : 0.78), (bottomColor ? bottomColor[1] : 0.86), (bottomColor ? bottomColor[2] : 0.95));
        gl.viewport(0, 0, w, h);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  return { create: create };
});
