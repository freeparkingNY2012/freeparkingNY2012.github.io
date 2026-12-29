// Drive America — composed 3D scene renderer (chase-cam driving view).
// Wires the existing render modules into a working WebGL2 scene: sky dome,
// streamed terrain chunks with LOD, instanced road quads, and a parametric
// vehicle. All shaders are GLSL ES 3.00 (WebGL2-correct); the pure-math
// helpers (sun direction, palette, lighting constants) come from the tested
// render modules. Any GL failure throws so the caller can fall back to the
// 2D view. GL is injected for testability.
DA.renderScene = (function () {
  "use strict";

  // ---------- shaders (GLSL ES 3.00) ----------

  const WORLD_VERT = `#version 300 es
    in vec3 aPos;
    in vec3 aNormal;
    in vec4 aColor;
    in vec3 aInstPos;
    in float aInstRotY;
    in vec2 aInstScale;
    in float aInstTint;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform int uInstanced;
    out vec3 vN;
    out vec4 vColor;
    out vec3 vWorld;
    void main() {
      vec4 wp;
      if (uInstanced == 1) {
        float c = cos(aInstRotY), s = sin(aInstRotY);
        vec3 local = vec3(aPos.x * aInstScale.x, aPos.y, aPos.z * aInstScale.y);
        vec3 r = vec3(local.x * c + local.z * s, local.y, -local.x * s + local.z * c);
        wp = vec4(r + aInstPos, 1.0);
        vN = aNormal;
        vColor = vec4(aInstTint, aInstTint, aInstTint, 1.0);
      } else {
        wp = uModel * vec4(aPos, 1.0);
        vN = mat3(uModel) * aNormal;
        vColor = aColor;
      }
      vWorld = wp.xyz;
      gl_Position = uProj * uView * wp;
    }`;

  const WORLD_FRAG = `#version 300 es
    precision highp float;
    in vec3 vN;
    in vec4 vColor;
    in vec3 vWorld;
    uniform vec3 uLightDir;
    uniform vec3 uSunColor;
    uniform vec3 uAmbient;
    uniform vec3 uFogColor;
    uniform vec3 uCarPos;
    uniform float uFogNear;
    uniform float uFogFar;
    out vec4 fragColor;
    void main() {
      vec3 n = normalize(vN);
      float diff = max(dot(n, uLightDir), 0.0);
      vec3 lit = vColor.rgb * (uAmbient + uSunColor * diff);
      float d = distance(vWorld, uCarPos);
      float fog = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
      vec3 c = mix(lit, uFogColor, fog);
      c = c / (c + vec3(1.0)); // reinhard tonemap
      fragColor = vec4(c, 1.0);
    }`;

  const SKY_VERT = `#version 300 es
    in vec3 aPosition;
    uniform mat4 uViewProjection;
    out vec3 vDir;
    void main() {
      vDir = aPosition;
      gl_Position = uViewProjection * vec4(aPosition, 1.0);
    }`;

  const SKY_FRAG = `#version 300 es
    precision highp float;
    in vec3 vDir;
    uniform vec3 uSunPos;
    uniform vec3 uSunColor;
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform float uTimeOfDay;
    uniform float uHaze;
    out vec4 fragColor;
    void main() {
      vec3 dir = normalize(vDir);
      float h = dir.y;
      float t = clamp(h * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, pow(t, 0.8));
      vec3 sunDir = normalize(uSunPos);
      float cosAngle = clamp(dot(dir, sunDir), 0.0, 1.0);
      float disc = smoothstep(0.9993, 0.9996, cosAngle);
      float glow = pow(cosAngle, 256.0) * 0.8 + pow(cosAngle, 32.0) * 0.25;
      col += uSunColor * disc;
      col += uSunColor * glow * 0.5;
      float horizonHaze = exp(-abs(h) * 6.0) * uHaze;
      col = mix(col, uHorizon, horizonHaze * 0.7);
      col *= clamp(uTimeOfDay * 2.0, 0.25, 1.0) + 0.25;
      fragColor = vec4(col, 1.0);
    }`;

  // ---------- helpers ----------

  function rotX(m, rad) {
    const s = Math.sin(rad), c = Math.cos(rad);
    const out = m.slice();
    const m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7];
    const m8 = m[8], m9 = m[9], m10 = m[10], m11 = m[11];
    out[4] = m4 * c + m8 * s; out[5] = m5 * c + m9 * s; out[6] = m6 * c + m10 * s; out[7] = m7 * c + m11 * s;
    out[8] = m8 * c - m4 * s; out[9] = m9 * c - m5 * s; out[10] = m10 * c - m6 * s; out[11] = m11 * c - m7 * s;
    return out;
  }

  function terrainColor(h, heightScale) {
    const t = Math.max(0, Math.min(1, (h * heightScale - 18) / 30));
    if (t < 0.45) return [0.22, 0.38, 0.18];
    if (t < 0.75) return [0.55, 0.45, 0.28];
    return [0.45, 0.42, 0.38];
  }

  // Wheel cylinder (axis along local X), built once.
  function buildWheelMesh(radius, width, segs) {
    const r = radius, hw = width / 2, n = segs || 16;
    const positions = [], normals = [], indices = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (const sx of [-hw, hw]) {
        positions.push(sx, r * sa, r * ca);
        normals.push(0, sa, ca);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = i, b = i + 1;
      indices.push(a * 2, b * 2, b * 2 + 1, a * 2, b * 2 + 1, a * 2 + 1);
    }
    // Caps (two fans).
    for (const sx of [-hw, hw]) {
      const center = positions.length / 3;
      positions.push(sx, 0, 0);
      normals.push(sx < 0 ? -1 : 1, 0, 0);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        positions.push(sx, r * Math.sin(a), r * Math.cos(a));
        normals.push(sx < 0 ? -1 : 1, 0, 0);
      }
      for (let i = 0; i < n; i++) {
        indices.push(center, center + i + 1, center + i + 2);
      }
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint32Array(indices),
    };
  }

  // ---------- scene ----------

  function create3DScene(opts) {
    const gl = opts.gl;
    const canvas = opts.canvas;
    const world = opts.world;          // { terrain, graph }
    const heightScale = opts.heightScale === undefined ? 0.25 : opts.heightScale;
    const shaders = opts.shaderManager || new DA.renderShader.ShaderManager(gl);
    const camera = opts.camera || DA.renderCamera.create();
    // Far plane must exceed the sky dome radius (10000).
    camera.near = 0.5;
    camera.far = 20000;
    const sky = DA.renderSky.create(world.seed || 1, null);

    const CHUNK = world.terrain.chunkSize;
    const LOAD_RADIUS = 3;   // chunks loaded around the car (each side)
    const UNLOAD_RADIUS = 4; // chunks kept loaded beyond the car

    // Programs.
    const worldProg = shaders.create(WORLD_VERT, WORLD_FRAG);
    const skyProg = shaders.create(SKY_VERT, SKY_FRAG);

    // ---------- buffers: sky box (rebuilt each frame around the camera) ----------
    const skyPosBuf = gl.createBuffer();
    const skyIdxBuf = gl.createBuffer();
    const SKY_R = 10000;
    const skyVerts = [];
    const skyIdx = [];
    // Five faces (bottom never visible): +X, -X, +Y, +Z, -Z.
    const faces = [
      { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
      { n: [-1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
      { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
      { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
      { n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },
    ];
    for (const f of faces) {
      const base = skyVerts.length / 3;
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        skyVerts.push(
          f.n[0] * SKY_R + f.u[0] * su * SKY_R + f.v[0] * sv * SKY_R,
          f.n[1] * SKY_R + f.u[1] * su * SKY_R + f.v[1] * sv * SKY_R,
          f.n[2] * SKY_R + f.u[2] * su * SKY_R + f.v[2] * sv * SKY_R
        );
      }
      skyIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, skyPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(skyVerts), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, skyIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(skyIdx), gl.STATIC_DRAW);

    // ---------- roads: unit quad + index (shared by all instances) ----------
    const ROAD_QUAD = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5];
    const ROAD_QUAD_NRM = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    const ROAD_QUAD_IDX = [0, 1, 2, 0, 2, 3];
    const roadQuadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, roadQuadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ROAD_QUAD), gl.STATIC_DRAW);
    const roadQuadNrmBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, roadQuadNrmBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ROAD_QUAD_NRM), gl.STATIC_DRAW);
    const roadQuadIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, roadQuadIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ROAD_QUAD_IDX), gl.STATIC_DRAW);

    const ROAD_WIDTH = { interstate: 14, highway: 11, arterial: 8, collector: 5.5, local: 4 };

    // ---------- vehicle meshes ----------
    const bodyMesh = DA.renderVehicle.buildBody();
    const cabinMesh = DA.renderVehicle.buildCabin();
    const wheelMesh = buildWheelMesh(DA.renderVehicle.BODY.wheelRadius, 0.3, 16);

    function uploadMesh(mesh) {
      const pos = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pos);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
      const nrm = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, nrm);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
      const idx = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      return { pos, nrm, idx, count: mesh.indices.length };
    }
    const bodyBuf = uploadMesh(bodyMesh);
    const cabinBuf = uploadMesh(cabinMesh);
    const wheelBuf = uploadMesh(wheelMesh);

    // ---------- chunk state ----------
    const terrainChunks = new Map(); // key -> { pos, nrm, col, idx, count, cx, cy }
    const roadChunks = new Map();    // key -> { inst, tbuf, sbuf, tint, count }

    function terrainKey(cx, cy) { return cx + "," + cy; }

    function buildTerrainChunk(cx, cy) {
      const data = world.terrain.chunk(cx, cy);
      const lod = DA.renderTerrainMesh.lodForDistance(Math.hypot(
        (cx + 0.5) * CHUNK - camera.position[0],
        (cy + 0.5) * CHUNK - camera.position[2]
      ));
      const step = DA.renderTerrainMesh.LOD_LEVELS[lod].step;
      const mesh = DA.renderTerrainMesh.buildMesh(data, step);
      const n = mesh.positions.length / 3;
      const pos = new Float32Array(mesh.positions);
      const col = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        pos[i * 3] += cx * CHUNK;
        pos[i * 3 + 1] *= heightScale;
        pos[i * 3 + 2] += cy * CHUNK;
        const c = terrainColor(mesh.positions[i * 3 + 1], heightScale);
        col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; col[i * 4 + 3] = 1;
      }
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
      const nrmBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
      const colBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
      gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      return { pos: posBuf, nrm: nrmBuf, col: colBuf, idx: idxBuf, count: mesh.indices.length };
    }

    function buildRoadChunk(cx, cy) {
      const x0 = cx * CHUNK, x1 = x0 + CHUNK, z0 = cy * CHUNK, z1 = z0 + CHUNK;
      const segments = [];
      const edges = world.graph.edges;
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = world.graph.nodes[e.from], b = world.graph.nodes[e.to];
        const mx = (a.x + b.x) / 2, mz = (a.y + b.y) / 2;
        if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue;
        segments.push({
          from: { x: a.x, y: a.y }, to: { x: b.x, y: b.y },
          length: e.length, class: e.class,
          width: ROAD_WIDTH[e.class] || 6,
          surface: { friction: 0.85 },
          elevation: world.terrain.heightAt(mx, mz) * heightScale,
        });
      }
      const built = DA.renderRoads.buildRoadInstances(segments);
      const insts = built.instances;
      if (!insts.length) return null;
      // Pack [posX, posY, posZ, rotY, scaleX, scaleZ, tint, 0] per instance.
      const data = new Float32Array(insts.length * 8);
      for (let i = 0; i < insts.length; i++) {
        const inst = insts[i];
        data[i * 8] = inst.position[0];
        data[i * 8 + 1] = inst.position[1];
        data[i * 8 + 2] = inst.position[2];
        data[i * 8 + 3] = inst.angle - Math.PI / 2;
        data[i * 8 + 4] = inst.length;
        data[i * 8 + 5] = inst.width;
        data[i * 8 + 6] = inst.tint;
        data[i * 8 + 7] = 0;
      }
      const tbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return { inst: insts, tbuf, count: insts.length };
    }

    function dropChunk(cx, cy) {
      const tk = terrainKey(cx, cy);
      const t = terrainChunks.get(tk);
      if (t) {
        gl.deleteBuffer(t.pos); gl.deleteBuffer(t.nrm); gl.deleteBuffer(t.col); gl.deleteBuffer(t.idx);
        terrainChunks.delete(tk);
      }
      const r = roadChunks.get(tk);
      if (r) {
        gl.deleteBuffer(r.tbuf);
        roadChunks.delete(tk);
      }
    }

    // ---------- public API ----------

    function resize() {
      const w = canvas.width, h = canvas.height;
      gl.viewport(0, 0, w, h);
      camera.setAspect(w / Math.max(1, h));
    }

    function update(dt, simState) {
      // Stream terrain + road chunks around the car.
      const px = simState.position[0], pz = simState.position[2];
      const carCx = Math.floor(px / CHUNK), carCy = Math.floor(pz / CHUNK);
      const loaded = new Set();
      for (let cx = carCx - LOAD_RADIUS; cx <= carCx + LOAD_RADIUS; cx++) {
        for (let cy = carCy - LOAD_RADIUS; cy <= carCy + LOAD_RADIUS; cy++) {
          const k = terrainKey(cx, cy);
          loaded.add(k);
          if (!terrainChunks.has(k)) terrainChunks.set(k, buildTerrainChunk(cx, cy));
          if (!roadChunks.has(k)) {
            const r = buildRoadChunk(cx, cy);
            if (r) roadChunks.set(k, r);
          }
        }
      }
      // Unload chunks far outside the loaded ring.
      for (const k of Array.from(terrainChunks.keys())) {
        if (!loaded.has(k)) dropChunk(k.split(",")[0] | 0, k.split(",")[1] | 0);
      }

      // Chase camera follows the car (sitting on the terrain).
      const carY = world.terrain.heightAt(px, pz) * heightScale + 0.7;
      camera.updateChase({ position: [px, carY, pz], heading: simState.heading }, dt);
    }

    function bindWorldAttribs(posBuf, nrmBuf, colBuf) {
      const a = worldProg.attributes;
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.enableVertexAttribArray(a.aPos);
      gl.vertexAttribPointer(a.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
      gl.enableVertexAttribArray(a.aNormal);
      gl.vertexAttribPointer(a.aNormal, 3, gl.FLOAT, false, 0, 0);
      if (colBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
        gl.enableVertexAttribArray(a.aColor);
        gl.vertexAttribPointer(a.aColor, 4, gl.FLOAT, false, 0, 0);
      } else {
        gl.disableVertexAttribArray(a.aColor);
      }
    }

    function setWorldUniforms(carPos) {
      const u = worldProg.uniforms;
      const vp = camera.viewProjection();
      if (u.uProj) gl.uniformMatrix4fv(u.uProj, false, camera.projectionMatrix());
      if (u.uView) gl.uniformMatrix4fv(u.uView, false, camera.viewMatrix());
      const p = sky.params();
      const light = DA.renderLighting.directionalLight(p.sunDir, DA.renderLighting.SUN_INTENSITY);
      if (u.uLightDir) gl.uniform3fv(u.uLightDir, light.direction);
      if (u.uSunColor) gl.uniform3fv(u.uSunColor, light.color.map((v) => v * light.intensity));
      if (u.uAmbient) gl.uniform3fv(u.uAmbient, DA.renderLighting.AMBIENT_COLOR);
      if (u.uFogColor) gl.uniform3fv(u.uFogColor, p.horizon);
      if (u.uCarPos) gl.uniform3fv(u.uCarPos, carPos);
      if (u.uFogNear) gl.uniform1f(u.uFogNear, 260);
      if (u.uFogFar) gl.uniform1f(u.uFogFar, 1300);
    }

    function render(simState) {
      const p = sky.params();
      const carPos = [
        simState.position[0],
        world.terrain.heightAt(simState.position[0], simState.position[2]) * heightScale + 0.7,
        simState.position[2],
      ];

      gl.clearColor(p.horizon[0], p.horizon[1], p.horizon[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);

      // --- sky dome (depth test off, drawn first) ---
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(skyProg.program);
      const su = skyProg.uniforms;
      // Rebuild sky vertex positions around the camera each frame.
      const verts = [];
      for (let i = 0; i < skyVerts.length; i += 3) {
        verts.push(skyVerts[i] + camera.position[0], skyVerts[i + 1] + camera.position[1], skyVerts[i + 2] + camera.position[2]);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, skyPosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
      const sa = skyProg.attributes;
      gl.enableVertexAttribArray(sa.aPosition);
      gl.vertexAttribPointer(sa.aPosition, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, skyIdxBuf);
      if (su.uViewProjection) gl.uniformMatrix4fv(su.uViewProjection, false, camera.viewProjection());
      if (su.uSunPos) gl.uniform3fv(su.uSunPos, p.sunDir);
      if (su.uSunColor) gl.uniform3fv(su.uSunColor, p.sunColor);
      if (su.uZenith) gl.uniform3fv(su.uZenith, p.zenith);
      if (su.uHorizon) gl.uniform3fv(su.uHorizon, p.horizon);
      if (su.uTimeOfDay) gl.uniform1f(su.uTimeOfDay, p.timeOfDay);
      if (su.uHaze) gl.uniform1f(su.uHaze, p.haze);
      gl.drawElements(gl.TRIANGLES, skyIdx.length, gl.UNSIGNED_SHORT, 0);
      gl.disableVertexAttribArray(sa.aPosition);
      gl.enable(gl.DEPTH_TEST);

      // --- world ---
      gl.useProgram(worldProg.program);
      setWorldUniforms(carPos);
      const w = worldProg.uniforms;
      if (w.uInstanced) gl.uniform1i(w.uInstanced, 0);

      // Terrain chunks.
      for (const chunk of terrainChunks.values()) {
        bindWorldAttribs(chunk.pos, chunk.nrm, chunk.col);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, chunk.idx);
        if (w.uModel) gl.uniformMatrix4fv(w.uModel, false, DA.math.M4.identity());
        gl.drawElements(gl.TRIANGLES, chunk.count, gl.UNSIGNED_INT, 0);
      }

      // Roads: instanced quads, one draw per chunk.
      const a = worldProg.attributes;
      gl.bindBuffer(gl.ARRAY_BUFFER, roadQuadBuf);
      gl.enableVertexAttribArray(a.aPos);
      gl.vertexAttribPointer(a.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, roadQuadNrmBuf);
      gl.enableVertexAttribArray(a.aNormal);
      gl.vertexAttribPointer(a.aNormal, 3, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(a.aColor);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, roadQuadIdxBuf);
      for (const chunk of roadChunks.values()) {
        gl.bindBuffer(gl.ARRAY_BUFFER, chunk.tbuf);
        const stride = 8 * 4;
        gl.enableVertexAttribArray(a.aInstPos);
        gl.vertexAttribPointer(a.aInstPos, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribDivisor(a.aInstPos, 1);
        gl.enableVertexAttribArray(a.aInstRotY);
        gl.vertexAttribPointer(a.aInstRotY, 1, gl.FLOAT, false, stride, 3 * 4);
        gl.vertexAttribDivisor(a.aInstRotY, 1);
        gl.enableVertexAttribArray(a.aInstScale);
        gl.vertexAttribPointer(a.aInstScale, 2, gl.FLOAT, false, stride, 4 * 4);
        gl.vertexAttribDivisor(a.aInstScale, 1);
        gl.enableVertexAttribArray(a.aInstTint);
        gl.vertexAttribPointer(a.aInstTint, 1, gl.FLOAT, false, stride, 6 * 4);
        gl.vertexAttribDivisor(a.aInstTint, 1);
        if (w.uInstanced) gl.uniform1i(w.uInstanced, 1);
        gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, chunk.count);
      }
      gl.vertexAttribDivisor(a.aInstPos, 0);
      gl.vertexAttribDivisor(a.aInstRotY, 0);
      gl.vertexAttribDivisor(a.aInstScale, 0);
      gl.vertexAttribDivisor(a.aInstTint, 0);

      // Vehicle: body + cabin + wheels with per-frame transforms.
      const heading = simState.heading;
      const meshRot = heading + Math.PI / 2;
      const carM = DA.math.M4.translate(DA.math.M4.rotateY(DA.math.M4.identity(), meshRot), carPos);
      drawMeshTinted(bodyBuf, carM, [0.75, 0.2, 0.2]);
      drawMeshTinted(cabinBuf, carM, [0.45, 0.62, 0.88]);
      const wheels = DA.renderVehicle.wheelPositions();
      const spin = DA.renderVehicle.wheelAngle(simState.speed, 1);
      for (const wheel of wheels) {
        const local = DA.math.M4.translate(rotX(DA.math.M4.identity(), spin), [wheel.x, wheel.y, wheel.z]);
        const m = DA.math.M4.multiply(carM, local);
        drawMeshTinted(wheelBuf, m, [0.08, 0.08, 0.1]);
      }
    }

    // Draw a static mesh with a flat color. Uses a tiny color buffer bound
    // per draw (one 4-float buffer shared, updated per color).
    const tintBuf = gl.createBuffer();
    function drawMeshTinted(buf, model, color) {
      const a = worldProg.attributes;
      gl.bindBuffer(gl.ARRAY_BUFFER, tintBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([color[0], color[1], color[2], 1]), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(a.aColor);
      gl.vertexAttribPointer(a.aColor, 4, gl.FLOAT, false, 0, 0);
      const w = worldProg.uniforms;
      if (w.uModel) gl.uniformMatrix4fv(w.uModel, false, model);
      if (w.uInstanced) gl.uniform1i(w.uInstanced, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos);
      gl.enableVertexAttribArray(a.aPos);
      gl.vertexAttribPointer(a.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.nrm);
      gl.enableVertexAttribArray(a.aNormal);
      gl.vertexAttribPointer(a.aNormal, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx);
      gl.drawElements(gl.TRIANGLES, buf.count, gl.UNSIGNED_INT, 0);
    }

    function dispose() {
      const all = [skyPosBuf, skyIdxBuf, roadQuadBuf, roadQuadNrmBuf, roadQuadIdxBuf, tintBuf,
        bodyBuf.pos, bodyBuf.nrm, bodyBuf.idx, cabinBuf.pos, cabinBuf.nrm, cabinBuf.idx,
        wheelBuf.pos, wheelBuf.nrm, wheelBuf.idx];
      for (const chunk of terrainChunks.values()) all.push(chunk.pos, chunk.nrm, chunk.col, chunk.idx);
      for (const chunk of roadChunks.values()) all.push(chunk.tbuf);
      for (const b of all) gl.deleteBuffer(b);
      shaders.dispose();
    }

    resize();
    return { update, render, resize, dispose, camera };
  }

  return { create3DScene, WORLD_VERT, WORLD_FRAG, SKY_VERT, SKY_FRAG };
})();
