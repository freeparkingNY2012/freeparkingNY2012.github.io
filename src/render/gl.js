// DRIVE AMERICA — render/gl.js
// Minimal WebGL2 renderer: context, shader/program compilation, buffer management.
// First-party, no external deps, no WASM (DEC-001, SPEC §5.12).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.gl = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createContext(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return { ok: false, reason: 'webgl2-unsupported' };
    return { ok: true, gl: gl, capabilities: detect(gl) };
  }

  function detect(gl) {
    const ext = gl.getExtension('EXT_color_buffer_float');
    return {
      instanced: !!gl.getExtension('ANGLE_instanced_arrays') || true, // WebGL2 core
      anisotropic: !!gl.getExtension('EXT_texture_filter_anisotropic'),
      floatRT: !!ext,
    };
  }

  function createProgram(gl, vsSource, fsSource) {
    const vs = compile(gl, gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSource);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      throw new Error('Program link failed: ' + log);
    }
    return { program: prog, loc: collectUniforms(gl, prog) };
  }

  function compile(gl, type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      throw new Error('Shader compile failed: ' + log);
    }
    return sh;
  }

  function collectUniforms(gl, prog) {
    const loc = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      const name = info.name.replace(/\[0\]$/, '');
      loc[name] = gl.getUniformLocation(prog, info.name);
    }
    return loc;
  }

  return { createContext: createContext, createProgram: createProgram };
});
