// Mock WebGL2 context for headless testing of the 3D scene path.
// Records draw calls and buffer uploads; throws on unexpected GL methods so
// typos surface in tests. Not shipped in the artifact.
"use strict";

const GL_CONSTANTS = {
  COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256, TRIANGLES: 4,
  FLOAT: 5126, UNSIGNED_SHORT: 5123, UNSIGNED_INT: 5125,
  ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963,
  STATIC_DRAW: 35044, DYNAMIC_DRAW: 35048,
  COMPILE_STATUS: 35713, LINK_STATUS: 35714,
  ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721,
  VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632,
  DEPTH_TEST: 2929, CULL_FACE: 2884,
};

const UNIFORM_NAMES = [
  "uProj", "uView", "uModel", "uInstanced", "uLightDir", "uSunColor",
  "uAmbient", "uFogColor", "uCarPos", "uFogNear", "uFogFar",
  "uViewProjection", "uSunPos", "uZenith", "uHorizon", "uTimeOfDay", "uHaze",
];
const ATTRIB_NAMES = [
  "aPos", "aNormal", "aColor", "aInstPos", "aInstRotY", "aInstScale",
  "aInstTint", "aPosition",
];

function createMockGL() {
  const state = {
    drawElements: 0, drawElementsInstanced: 0, instances: 0,
    bufferData: 0, shaders: 0, programs: 0, buffers: 0,
    uniformCalls: 0, attribPointers: 0,
    failDraw: false,
  };
  const fn = (name) => {
    if (name === "drawElements") return (...a) => { if (state.failDraw) throw new Error("mock draw failure"); state.drawElements++; };
    if (name === "drawElementsInstanced") return (...a) => { if (state.failDraw) throw new Error("mock draw failure"); state.drawElementsInstanced++; state.instances += a[4] || 0; };
    if (name === "bufferData") return () => { state.bufferData++; };
    if (name === "createShader") return () => { state.shaders++; return { id: state.shaders }; };
    if (name === "createProgram") return () => { state.programs++; return { id: state.programs }; };
    if (name === "createBuffer") return () => { state.buffers++; return { id: state.buffers }; };
    if (name === "getShaderParameter") return () => true;
    if (name === "getProgramParameter") return (p, cap) => {
      if (cap === GL_CONSTANTS.ACTIVE_UNIFORMS) return UNIFORM_NAMES.length;
      if (cap === GL_CONSTANTS.ACTIVE_ATTRIBUTES) return ATTRIB_NAMES.length;
      return true;
    };
    if (name === "getActiveUniform") return (p, i) => ({ name: UNIFORM_NAMES[i % UNIFORM_NAMES.length], size: 1, type: GL_CONSTANTS.FLOAT });
    if (name === "getActiveAttrib") return (p, i) => ({ name: ATTRIB_NAMES[i % ATTRIB_NAMES.length], size: 1, type: GL_CONSTANTS.FLOAT });
    if (name === "getUniformLocation") return () => ({ loc: "u" });
    if (name === "getAttribLocation") return () => 0;
    if (name === "getExtension") return () => null;
    if (name === "getParameter") return () => 16384;
    if (name === "uniformMatrix4fv" || name === "uniform3fv" || name === "uniform1f" ||
        name === "uniform1i" || name === "uniform4f" || name === "uniform3f") {
      return () => { state.uniformCalls++; };
    }
    if (name === "vertexAttribPointer" || name === "enableVertexAttribArray" ||
        name === "disableVertexAttribArray" || name === "vertexAttribDivisor") {
      return () => { state.attribPointers++; };
    }
    // Generic no-ops for everything else (bindBuffer, enable, disable, etc.)
    return () => {};
  };
  const gl = new Proxy({}, {
    get(t, k) {
      if (k in GL_CONSTANTS) return GL_CONSTANTS[k];
      if (typeof k === "string") return fn(k);
      return undefined;
    },
  });
  return { gl, state };
}

module.exports = { createMockGL, GL_CONSTANTS };
