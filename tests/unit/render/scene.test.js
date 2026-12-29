"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const { createMockGL } = require("../../../tools/mock_webgl.js");

// Load the render pipeline + scene module into a vm sandbox with an injected
// mock WebGL2 context, mirroring the repo's headless test convention.
function loadScene() {
  const DA = {};
  const { gl } = createMockGL();
  const sandbox = {
    DA, Math, console, Float32Array, Uint32Array, Uint16Array,
    Map, Set, Object, Array, JSON, Number, isNaN, gl,
  };
  vm.createContext(sandbox);
  const files = [
    "src/core/math.js",
    "src/core/rng.js",
    "src/world/terrain_noise.js",
    "src/world/terrain.js",
    "src/world/road_graph.js",
    "src/render/gl.js",
    "src/render/shader.js",
    "src/render/camera.js",
    "src/render/sky.js",
    "src/render/terrain_mesh.js",
    "src/render/roads.js",
    "src/render/vehicle.js",
    "src/render/lighting.js",
    "src/render/scene.js",
  ];
  for (const f of files) {
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return { DA, gl };
}

function buildWorld(DA) {
  const seed = 12345;
  const terrain = DA.terrain.create(seed, 64, 17);
  const graph = DA.roadGraph.create(seed, 400).generate();
  return { seed, terrain, graph };
}

function makeSimState(x, z, heading, speed) {
  return { position: [x, 0, z], heading, speed: speed || 0 };
}

test("scene: creates a 3D scene over the render modules", () => {
  const { DA, gl } = loadScene();
  const world = buildWorld(DA);
  const scene = DA.renderScene.create3DScene({
    gl, canvas: { width: 800, height: 600 }, world,
    shaderManager: new DA.renderShader.ShaderManager(gl),
    camera: DA.renderCamera.create(),
  });
  assert.strictEqual(typeof scene.update, "function");
  assert.strictEqual(typeof scene.render, "function");
  assert.strictEqual(typeof scene.resize, "function");
  assert.strictEqual(typeof scene.dispose, "function");
  scene.dispose();
});

test("scene: update + render streams chunks and issues draws", () => {
  const { DA, gl } = loadScene();
  const world = buildWorld(DA);
  const scene = DA.renderScene.create3DScene({
    gl, canvas: { width: 800, height: 600 }, world,
    shaderManager: new DA.renderShader.ShaderManager(gl),
  });
  const state = makeSimState(0, 0, 0, 10);
  scene.update(1 / 60, state);
  scene.render(state);
  // Terrain chunks stream in around the car.
  scene.update(1 / 60, state);
  scene.render(state);
  scene.dispose();
});

test("scene: render draws sky, terrain, instanced roads, and the vehicle", () => {
  const { DA, gl } = loadScene();
  const mock = createMockGL();
  // Rebind the scene's gl to a counting mock.
  const world = buildWorld(DA);
  const scene = DA.renderScene.create3DScene({
    gl: mock.gl, canvas: { width: 800, height: 600 }, world,
    shaderManager: new DA.renderShader.ShaderManager(mock.gl),
  });
  const state = makeSimState(0, 0, 0.5, 12);
  scene.update(1 / 60, state);
  scene.render(state);
  assert.ok(mock.state.drawElements > 0, "static draws (sky/terrain/vehicle)");
  assert.ok(mock.state.drawElementsInstanced > 0, "instanced road draws");
  assert.ok(mock.state.instances > 0, "road instances drawn");
  assert.ok(mock.state.bufferData > 0, "buffers uploaded");
  assert.ok(mock.state.uniformCalls > 0, "uniforms set");
  scene.dispose();
});

test("scene: camera chases the vehicle heading", () => {
  const { DA, gl } = loadScene();
  const world = buildWorld(DA);
  const scene = DA.renderScene.create3DScene({
    gl, canvas: { width: 800, height: 600 }, world,
    shaderManager: new DA.renderShader.ShaderManager(gl),
  });
  const state = makeSimState(100, -50, 0, 5);
  // Chase camera converges over time; step it toward the vehicle.
  for (let i = 0; i < 90; i++) scene.update(1 / 60, state);
  const cam = scene.camera;
  // Camera sits behind the car along its heading (forward is -z at heading 0).
  assert.ok(Math.abs(cam.position[0] - 100) < 1, "camera converged near the car in x");
  assert.ok(cam.position[2] > -50, "camera behind the car in z");
  assert.ok(cam.position[1] > 0.5, "camera above the terrain");
  scene.dispose();
});

test("scene: throws on shader failure so the caller can fall back", () => {
  const { DA } = loadScene();
  // GL whose shaders never compile.
  const brokenGL = new Proxy({}, {
    get(t, k) {
      if (k === "VERTEX_SHADER" || k === "FRAGMENT_SHADER") return 35633;
      if (k === "COMPILE_STATUS") return 35713;
      if (k === "getShaderParameter") return () => false;
      if (k === "createShader") return () => ({});
      if (k === "shaderSource" || k === "compileShader") return () => {};
      if (k === "getShaderInfoLog") return () => "mock compile error";
      if (k === "deleteShader") return () => {};
      return () => {};
    },
  });
  const world = buildWorld(DA);
  assert.throws(() => {
    DA.renderScene.create3DScene({
      gl: brokenGL, canvas: { width: 800, height: 600 }, world,
      shaderManager: new DA.renderShader.ShaderManager(brokenGL),
    });
  }, /Shader compile error/);
});

test("scene: shaders are GLSL ES 3.00 (WebGL2-valid)", () => {
  const { DA } = loadScene();
  for (const src of [DA.renderScene.WORLD_VERT, DA.renderScene.WORLD_FRAG,
    DA.renderScene.SKY_VERT, DA.renderScene.SKY_FRAG]) {
    assert.ok(src.startsWith("#version 300 es"), "has ES3 version directive");
    assert.ok(!/\bgl_FragColor\b/.test(src), "no ES2 gl_FragColor");
    assert.ok(!/\battribute\b/.test(src), "no ES2 attribute keyword");
  }
});
