// Drive America — WebGL2 context and capability detection (task 3.1.1.1).
// Creates the WebGL2 context and probes capabilities with documented
// fallbacks (COMPATIBILITY_MATRIX.md). Context creation requires a browser;
// the capability-interpretation logic is pure and unit-testable.
DA.renderGL = (function () {
  "use strict";

  const EXT_NAMES = [
    "EXT_color_buffer_float",
    "EXT_color_buffer_half_float",
    "OES_texture_float_linear",
    "EXT_texture_filter_anisotropic",
    "WEBGL_compressed_texture_s3tc",
    "WEBGL_compressed_texture_etc",
    "WEBGL_compressed_texture_astc",
    "EXT_frag_depth",
    "OES_texture_half_float_linear",
    "WEBGL_debug_renderer_info",
  ];

  // Interpret a live WebGL2 context into a capability record. Pure given gl.
  function detectCapabilities(gl) {
    const extensions = {};
    for (const name of EXT_NAMES) {
      extensions[name] = !!gl.getExtension(name);
    }
    const get = (p) => {
      try { return gl.getParameter(p); } catch (e) { return null; }
    };
    return {
      version: get(gl.VERSION),
      renderer: get(gl.RENDERER),
      vendor: get(gl.VENDOR),
      maxTextureSize: get(gl.MAX_TEXTURE_SIZE),
      maxVertexUniforms: get(gl.MAX_VERTEX_UNIFORM_VECTORS),
      maxFragmentUniforms: get(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
      maxVaryings: get(gl.MAX_VARYING_VECTORS),
      maxRenderbufferSize: get(gl.MAX_RENDERBUFFER_SIZE),
      extensions,
      features: {
        instancing: true, // core in WebGL2
        vaos: true, // core in WebGL2
        ubos: true, // core in WebGL2
        floatRenderTargets: !!extensions.EXT_color_buffer_float,
        halfFloatRenderTargets: !!extensions.EXT_color_buffer_half_float,
        anisotropicFiltering: !!extensions.EXT_texture_filter_anisotropic,
        fragDepth: !!extensions.EXT_frag_depth,
        s3tcCompression: !!extensions.WEBGL_compressed_texture_s3tc,
        etcCompression: !!extensions.WEBGL_compressed_texture_etc,
        astcCompression: !!extensions.WEBGL_compressed_texture_astc,
      },
    };
  }

  function createContext(target) {
    if (typeof document === "undefined") {
      return { ok: false, reason: "no document (headless environment)" };
    }
    let canvas = target;
    if (typeof target === "string") {
      canvas = document.querySelector(target);
    }
    if (!canvas) {
      return { ok: false, reason: "canvas not found" };
    }
    let gl = null;
    try {
      gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: true, stencil: false });
    } catch (e) {
      return { ok: false, reason: "context creation threw: " + e.message };
    }
    if (!gl) {
      return { ok: false, reason: "WebGL2 is not available in this browser" };
    }
    const capabilities = detectCapabilities(gl);
    return { ok: true, gl, canvas, capabilities };
  }

  return { createContext, detectCapabilities, EXT_NAMES };
})();
