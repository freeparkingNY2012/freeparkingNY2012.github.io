// Drive America — shader program management (task 3.1.2.1).
// Compilation with readable error reporting, uniform/attribute lookup, and
// program caching by source key. GL is injected so the logic is testable.
DA.renderShader = (function () {
  "use strict";

  class ShaderManager {
    constructor(gl) {
      this.gl = gl;
      this._cache = new Map();
    }

    _compile(type, source) {
      const gl = this.gl;
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) || "unknown shader error";
        gl.deleteShader(shader);
        throw new Error("Shader compile error: " + log);
      }
      return shader;
    }

    // Create (or fetch from cache) a program. Returns a handle with
    // { program, uniforms, attributes } maps resolved by name.
    create(vsSource, fsSource) {
      const key = vsSource + "\n/*\*/\n" + fsSource;
      const cached = this._cache.get(key);
      if (cached) return cached;

      const gl = this.gl;
      const vs = this._compile(gl.VERTEX_SHADER, vsSource);
      const fs = this._compile(gl.FRAGMENT_SHADER, fsSource);
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program) || "unknown link error";
        gl.deleteProgram(program);
        throw new Error("Program link error: " + log);
      }

      const uniforms = {};
      const attributes = {};
      const nu = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < nu; i++) {
        const info = gl.getActiveUniform(program, i);
        if (!info) continue;
        const name = info.name.replace(/\[0\]$/, "");
        uniforms[name] = gl.getUniformLocation(program, info.name);
      }
      const na = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
      for (let i = 0; i < na; i++) {
        const info = gl.getActiveAttrib(program, i);
        if (!info) continue;
        attributes[info.name] = gl.getAttribLocation(program, info.name);
      }

      const handle = { program, uniforms, attributes, vsSource, fsSource };
      this._cache.set(key, handle);
      return handle;
    }

    // Release all cached programs (context loss path).
    dispose() {
      for (const handle of this._cache.values()) {
        this.gl.deleteProgram(handle.program);
      }
      this._cache.clear();
    }
  }

  return { ShaderManager };
})();
