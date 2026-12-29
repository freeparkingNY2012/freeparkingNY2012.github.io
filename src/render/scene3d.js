// Drive America — 3D scene pipeline (tasks 3.1.4.1, 3.2.x, 3.5.x, 7.3).
// Owns the WebGL2 frame: viewport and clear, sky dome, streamed world, water,
// vehicles (player, AI traffic, police) with wheels and lamps, contact shadows,
// and the optional cockpit interior for the hood camera. Every transform comes
// from the simulation; nothing here is decorative.
DA.renderScene3D = (function () {
  "use strict";

  const DEFAULTS = {
    dprCap: 2,
    wetness: 0,
    renderScale: 1,
    fovDeg: 62,
    near: 0.25,
    far: 2600,
    viewDistance: 1200,
    shadows: true,
    wheelDetail: 10,
    chunkRadius: 4,
    chunkSize: 256,
    precipStreaks: 520,
  };

  const G = () => DA.renderGeo3D;
  const B = () => DA.renderBuffer;

  function create(gl, world, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const geo = G();
    const buf = B();
    const shaders = new DA.renderShader.ShaderManager(gl);
    const S = DA.renderShaders3D;

    const surfaceP = shaders.create(S.VS, S.FS);
    const propP = shaders.create(S.PROP_VERT, S.PROP_FRAG);
    const skyP = shaders.create(S.SKY_VERT, S.SKY_FRAG);
    const shadowP = shaders.create(S.SHADOW_VERT, S.SHADOW_FRAG);
    const uProp = buf.makeUniformSetter(gl, propP.program);
    const uSurface = buf.makeUniformSetter(gl, surfaceP.program);
    const uSky = buf.makeUniformSetter(gl, skyP.program);
    const uShadow = buf.makeUniformSetter(gl, shadowP.program);

    const skyMesh = buf.upload(gl, buf.pack(geo.uvSphere(1, 10, 16)));
    const shadowMesh = buf.upload(gl, buf.pack(geo.quadXZ(0, 0, 1, 1, 0, [1, 1, 1], { name: "shadow" })));
    const world3d = DA.renderWorld3D.create(gl, world, {
      chunkSize: o.chunkSize, radius: o.chunkRadius,
      vegetationDensity: o.vegetationDensity,
      propProgram: propP, uProp: uProp,
    });

    const camera = DA.renderCamera.create();
    camera.far = o.far;
    camera.fov = o.fovDeg * Math.PI / 180;

    // Per-vehicle-spec meshes, built once and reused by every instance.
    const carCache = new Map();
    function carParts(spec) {
      const key = spec.id || (spec.length + "/" + spec.width + "/" + spec.height);
      let parts = carCache.get(key);
      if (parts) return parts;
      const white = [1, 1, 1];
      const bodyGeo = geo.box(spec.width, (spec.height || 1.4) * 0.52, spec.length, white, { name: "body" });
      const cabinLen = spec.length * 0.46;
      const cabinGeo = geo.box(spec.width * 0.86, (spec.height || 1.4) * 0.4, cabinLen, [0.16, 0.21, 0.26], {
        name: "cabin",
        faceColors: (n) => (n[1] > 0.5 ? [0.75, 0.78, 0.82] : [0.14, 0.19, 0.24]),
      });
      const wheelR = (spec.wheelRadius || 0.33);
      const wheelGeo = geo.cylinder(wheelR, spec.width * 0.16, o.wheelDetail, [0.05, 0.05, 0.06], { name: "wheel" });
      const lampGeo = geo.box(0.28, 0.12, 0.08, [1, 1, 1], { name: "lamp" });
      const barGeo = geo.box(spec.width * 0.55, 0.16, 0.22, [1, 1, 1], { name: "lightbar" });
      parts = {
        body: buf.upload(gl, buf.pack(bodyGeo)),
        cabin: buf.upload(gl, buf.pack(cabinGeo)),
        wheel: buf.upload(gl, buf.pack(wheelGeo)),
        lamp: buf.upload(gl, buf.pack(lampGeo)),
        bar: buf.upload(gl, buf.pack(barGeo)),
        spec: {
          width: spec.width, length: spec.length, height: spec.height || 1.4,
          wheelRadius: wheelR, wheelbase: spec.wheelbase || spec.length * 0.6,
          cabinY: (spec.height || 1.4) * 0.66, bodyY: (spec.height || 1.4) * 0.42,
        },
      };
      carCache.set(key, parts);
      return parts;
    }

    // Cockpit interior (hood camera only): dash, cowl, gauge faces, needles.
    let cockpitMeshes = null;
    function ensureCockpit() {
      if (cockpitMeshes) return cockpitMeshes;
      const dash = buf.emptyGeo("dash");
      const c = geo.COLORS;
      // Depth of 0.55 m and 0.275 m of body above its centre: the dash top
      // lands just under the seated eye line instead of filling the frame.
      geo.append(dash, geo.box(1.55, 0.55, 0.5, [0.09, 0.1, 0.12]), { y: 0.0, z: 0.0 });
      geo.append(dash, geo.box(1.62, 0.06, 0.56, [0.16, 0.17, 0.2]), { y: 0.28, z: -0.02 });
      // gauge binnacle
      geo.append(dash, geo.box(0.62, 0.16, 0.1, [0.05, 0.06, 0.08]), { y: 0.06, z: -0.26 });
      // steering wheel rim
      const rim = geo.cylinder(0.19, 0.045, 14, [0.12, 0.12, 0.14], { caps: false, name: "rim" });
      geo.append(dash, rim, { y: -0.1, z: 0.42, roll: Math.PI / 2.6 });
      cockpitMeshes = {
        shell: buf.upload(gl, buf.pack(dash)),
        face: buf.upload(gl, buf.pack(geo.quadXZ(0, 0, 0.055, 0.055, 0, [0.04, 0.05, 0.07]))),
        needle: buf.upload(gl, buf.pack(geo.box(0.008, 0.05, 0.006, [0.95, 0.25, 0.2]))),
      };
      return cockpitMeshes;
    }

    // --- precipitation -----------------------------------------------------
    // Rain and snow are drawn as a box of thin emissive slivers that is
    // re-centred on the camera every frame, so the effect costs one mesh and
    // one draw call regardless of how far the player has driven. Slivers are
    // opaque rather than blended: no sorting, no double-blend seams, and the
    // far side of the box fades naturally with the scene fog.
    let precipMeshes = null;
    function ensurePrecipitation() {
      if (precipMeshes) return precipMeshes;
      const rand = DA.rng && DA.rng.stream ? DA.rng.stream(0x9e37, "curtain") : null;
      const next = rand ? () => rand.nextFloat() : (() => Math.random());
      const box = { x: 26, y: 16, z: 46 };      // metres around the camera
      const rain = buf.emptyGeo("rain");
      const snow = buf.emptyGeo("snow");
      const streaks = Math.max(60, Math.round(o.precipStreaks || 520));
      for (let i = 0; i < streaks; i++) {
        const x = (next() - 0.5) * box.x * 2;
        const y = next() * box.y;
        const z = (next() - 0.5) * box.z * 2 - 6;
        const len = 0.5 + next() * 0.9;
        const w = 0.014 + next() * 0.02;
        // rain: long thin sliver falling; snow: short wide flake
        geo.append(rain, geo.box(w, len, w, [0.78, 0.85, 0.95]), { x, y, z });
        if (i % 2 === 0) geo.append(snow, geo.box(0.11, 0.11, 0.11, [0.92, 0.94, 0.98]), { x, y, z });
      }
      precipMeshes = {
        rain: buf.upload(gl, buf.pack(rain)),
        snow: buf.upload(gl, buf.pack(snow)),
      };
      return precipMeshes;
    }

    function drawPrecipitation(view, cam) {
      const state = view.weather;
      if (state !== "rain" && state !== "snow") return;
      const meshes = ensurePrecipitation();
      gl.useProgram(surfaceP.program);
      uSurface.mat4("uViewProj", view.viewProj);
      uSurface.f("uGrain", 0);
      const fall = state === "rain" ? 26 : 2.4;
      const spin = (view.time || 0) * (state === "rain" ? 0 : 0.7);
      // Wrap the box vertically so the curtain is continuous as it falls.
      for (let pass = 0; pass < 2; pass++) {
        const off = -((view.time || 0) * fall) % 16;
        let m = DA.math.M4.identity();
        const drift = state === "snow" ? Math.sin((view.time || 0) * 0.6) * 2.5 : 0;
        m = DA.math.M4.translate(m, [cam.position[0] + drift, cam.position[1] + off + pass * 16 - 8, cam.position[2] - 8]);
        if (state === "snow") m = DA.math.M4.rotateY(m, spin);
        uSurface.mat4("uModel", new Float32Array(m));
        setSurfaceUniforms(view, 0.95, state === "rain" ? [0.72, 0.8, 0.9] : [0.95, 0.96, 1], 0);
        (state === "rain" ? meshes.rain : meshes.snow).draw(view.stats);
      }
    }

    // Environment uniforms shared by the surface and prop programs.
    function applyEnvironment(U, view) {
      U.mat4("uViewProj", view.viewProj);
      U.vec3("uCamPos", view.camPos);
      U.vec3("uSunDir", view.light.sunDir);
      U.vec3("uSunColor", view.light.sunColor);
      U.vec3("uSkyAmbient", view.light.skyAmbient);
      U.vec3("uGroundAmbient", view.light.groundAmbient);
      U.vec3("uFogColor", view.fog.color);
      U.vec2("uFogRange", [view.fog.near, view.fog.far]);
      U.f("uFogDensity", view.fog.density);
      U.f("uWet", view.wetness || 0);
      U.f("uNight", view.light.night);
      U.f("uTime", view.time || 0);
    }

    const stats = buf.newStats();
    let viewport = { w: 1280, h: 720, dpr: 1 };

    function resize(cssW, cssH, dpr) {
      const d = Math.min(o.dprCap, dpr || 1) * (o.renderScale || 1);
      viewport.w = Math.max(1, Math.round(cssW));
      viewport.h = Math.max(1, Math.round(cssH));
      viewport.dpr = Math.max(0.5, d);
      gl.canvas.width = Math.max(1, Math.round(viewport.w * viewport.dpr));
      gl.canvas.height = Math.max(1, Math.round(viewport.h * viewport.dpr));
      camera.setAspect(viewport.w / Math.max(1, viewport.h));
      return viewport;
    }

    // --- shared uniform block for the surface program ---
    function setSurfaceUniforms(view, emissive, tint, wave) {
      uSurface.f("uEmissive", emissive || 0);
      uSurface.vec3("uTint", tint || [1, 1, 1]);
      uSurface.f("uWave", wave || 0);
      uSurface.f("uFacade", 0);
      uSurface.f("uGrain", view.grain === undefined ? 0.18 : view.grain);
    }

    function identityMatrix() { return new Float32Array(DA.math.M4.identity()); }

    // --- vehicle draw ---
    // v: { position, heading (sim convention), speed, steerAngle, pitch, roll,
    //      gear, brake, throttle, spec, color, police, sirenPhase }
    function drawVehicle(v, view, isPlayer, statsOut, opts) {
      const o = opts || {};
      const parts = carParts(v.spec || { width: 1.85, length: 4.6, height: 1.42 });
      const s = parts.spec;
      const yaw = v.renderYaw === undefined ? v.heading : v.renderYaw;
      const base = DA.math.M4.identity();
      const m = DA.math.M4.translate(base, [v.position[0], (v.position[1] || 0) + 0.02, v.position[2]]);
      const m2 = DA.math.M4.rotateY(m, yaw || 0);
      const m3 = v.pitch ? geo.rotX(m2, v.pitch) : m2;
      const m4 = v.roll ? geo.rotZ(m3, v.roll) : m3;
      const mat = new Float32Array(m4);
      const paint = v.color || [0.72, 0.74, 0.78];

      uSurface.mat4("uModel", mat);
      setSurfaceUniforms(view, 0, paint, 0);
      parts.body.draw(statsOut);

      // cabin/glass keeps its own baked colours: tint it white. Skipped for the
      // player under the hood camera, whose eye sits inside this box - drawing
      // it fills the frame with the dark interior of the windshield.
      if (!o.skipCabin) {
        setSurfaceUniforms(view, 0, [1, 1, 1], 0);
        const cabinM = new Float32Array(DA.math.M4.translate(m4, [0, s.cabinY, 0]));
        uSurface.mat4("uModel", cabinM);
        parts.cabin.draw(statsOut);
      }

      // wheels: steered front axle, spinning with road speed
      const spin = (v.wheelAngle || 0);
      const steer = Math.max(-0.6, Math.min(0.6, v.steerAngle || 0));
      const hx = s.width * 0.44, hz = s.wheelbase * 0.5, wy = s.wheelRadius;
      const positions = [
        [-hx, wy, -hz, steer], [hx, wy, -hz, steer],
        [-hx, wy, hz, 0], [hx, wy, hz, 0],
      ];
      setSurfaceUniforms(view, 0, [1, 1, 1], 0);
      for (const p of positions) {
        let wm = DA.math.M4.translate(m4, [p[0], p[1], p[2]]);
        if (p[3]) wm = DA.math.M4.rotateY(wm, p[3]);
        wm = geo.rotZ(wm, Math.PI / 2);
        wm = geo.rotX(wm, spin);
        uSurface.mat4("uModel", new Float32Array(wm));
        parts.wheel.draw(statsOut);
      }

      // lamps: white headlights (front = -z), red tail lights, brake boost
      const night = view.light ? view.light.night : 0;
      const lampOn = night > 0.2 || view.weather === "fog" || view.weather === "rain";
      const brake = Math.max(0, Math.min(1, v.brake || 0));
      const reverser = v.reverse ? 1 : 0;
      const front = -s.length * 0.5, rear = s.length * 0.5;
      const lampY = s.height * 0.42;
      const pairs = [
        { p: [-s.width * 0.32, lampY, front], c: [1, 0.97, 0.85], on: lampOn ? 1 : 0.12, e: lampOn ? 0.85 : 0 },
        { p: [s.width * 0.32, lampY, front], c: [1, 0.97, 0.85], on: lampOn ? 1 : 0.12, e: lampOn ? 0.85 : 0 },
        { p: [-s.width * 0.32, lampY, rear], c: [0.85, 0.08, 0.08], on: brake > 0.05 ? 1 : 0.35, e: Math.max(brake, night * 0.5) * 0.9 },
        { p: [s.width * 0.32, lampY, rear], c: [0.85, 0.08, 0.08], on: brake > 0.05 ? 1 : 0.35, e: Math.max(brake, night * 0.5) * 0.9 },
      ];
      for (const L of pairs) {
        if (!L.on) continue;
        let lm = DA.math.M4.translate(m4, L.p);
        lm = DA.math.M4.scale(lm, [1, 1, 1]);
        uSurface.mat4("uModel", new Float32Array(lm));
        setSurfaceUniforms(view, L.e, L.c, 0);
        uSurface.f("uGrain", 0);
        parts.lamp.draw(statsOut);
      }
      setSurfaceUniforms(view, 0, [1, 1, 1], 0);
      uSurface.f("uGrain", view.grain === undefined ? 0.18 : view.grain);

      // police lightbar: alternating red/blue emissive
      if (v.police) {
        const phase = (view.time || 0) * 7;
        const redOn = (Math.sin(phase) > 0 ? 1 : 0.08);
        const blueOn = (Math.sin(phase) > 0 ? 0.08 : 1);
        for (let i = 0; i < 2; i++) {
          let bm = DA.math.M4.translate(m4, [(i ? 0.22 : -0.22), s.height * 0.92, -s.length * 0.02]);
          uSurface.mat4("uModel", new Float32Array(bm));
          setSurfaceUniforms(view, 0.9, i ? [0.2, 0.35, 1.0 * blueOn + 0.1] : [1.0 * redOn + 0.1, 0.12, 0.14], 0);
          uSurface.f("uGrain", 0);
          parts.bar.draw(statsOut);
        }
        setSurfaceUniforms(view, 0, [1, 1, 1], 0);
        uSurface.f("uGrain", 0.18);
      }

      // contact shadow blob (skipped for distant AI to save fill rate)
      if (o.shadows && (v.shadowStrength === undefined || v.shadowStrength > 0)) {
        const dist = Math.hypot(v.position[0] - view.camPos[0], v.position[2] - view.camPos[2]);
        if (dist < 140) drawShadow(v, view, s, Math.max(0.15, 1 - dist / 140) * (v.shadowStrength === undefined ? 1 : v.shadowStrength));
      }
      return parts;
    }

    function drawShadow(v, view, s, strength) {
      const yaw = v.renderYaw === undefined ? v.heading : v.renderYaw;
      // Offset the blob along the sun azimuth so it reads as a cast shadow
      // rather than an ink stain welded to the car.
      const L = view.light || {};
      const sd = L.sunDir || [0.4, 0.8, 0.2];
      const h = (s.height || 1.42);
      const sunLen = Math.max(1e-3, Math.hypot(sd[0], sd[1], sd[2]));
      const lift = Math.max(0.12, sd[1] / sunLen);
      const cast = (h * 0.9) / lift * 0.55;
      const offX = -(sd[0] / sunLen) * cast, offZ = -(sd[2] / sunLen) * cast;
      let m = DA.math.M4.identity();
      m = DA.math.M4.translate(m, [v.position[0] + offX, (v.groundY === undefined ? (v.position[1] || 0) : v.groundY) + 0.03, v.position[2] + offZ]);
      m = DA.math.M4.rotateY(m, yaw || 0);
      // The disc mesh has unit radius, so the scale IS the shadow's half-size:
      // a footprint that tracks the car's real width and length.
      m = DA.math.M4.scale(m, [s.width * 0.58, 1, s.length * 0.5]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(shadowP.program);
      uShadow.mat4("uViewProj", view.viewProj);
      uShadow.mat4("uModel", new Float32Array(m));
      uShadow.f("uAlpha", strength);
      shadowMesh.draw(view.stats);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
    }

    function drawCockpit(view, cockpitState) {
      const meshes = ensureCockpit();
      const v = view.player;
      const yaw = v.renderYaw === undefined ? v.heading : v.renderYaw;
      let m = DA.math.M4.identity();
      m = DA.math.M4.translate(m, [v.position[0], (v.position[1] || 0), v.position[2]]);
      m = DA.math.M4.rotateY(m, yaw || 0);
      if (v.pitch) m = geo.rotX(m, v.pitch);
      if (v.roll) m = geo.rotZ(m, v.roll);
      gl.useProgram(surfaceP.program);
      uSurface.mat4("uViewProj", view.viewProj);
      uSurface.f("uGrain", 0.06);
      setSurfaceUniforms(view, 0, [0.16, 0.17, 0.2], 0);
      uSurface.mat4("uModel", new Float32Array(DA.math.M4.translate(m, [0, (v.spec.height || 1.42) * 0.50, -(v.spec.length || 4.6) * 0.14])));
      meshes.shell.draw(view.stats);
      // needles driven by live instrument state
      if (cockpitState) {
        const inst = cockpitState;
        for (let i = 0; i < 2; i++) {
          const gx = i === 0 ? -0.15 : 0.15;
          let fm = DA.math.M4.translate(m, [gx, (v.spec.height || 1.42) * 0.78, -(v.spec.length || 4.6) * 0.14 - 0.30]);
          uSurface.mat4("uModel", new Float32Array(fm));
          setSurfaceUniforms(view, 0.5, [0.05, 0.06, 0.09], 0);
          meshes.face.draw(view.stats);
          let nm = DA.math.M4.translate(m, [gx, (v.spec.height || 1.42) * 0.78, -(v.spec.length || 4.6) * 0.14 - 0.31]);
          nm = geo.rotZ(nm, (i === 0 ? inst.speedNeedleRad : inst.rpmNeedleRad));
          uSurface.mat4("uModel", new Float32Array(nm));
          setSurfaceUniforms(view, 0.9, inst.redline && i === 1 ? [1, 0.25, 0.2] : [0.95, 0.55, 0.15], 0);
          meshes.needle.draw(view.stats);
        }
      }
      setSurfaceUniforms(view, 0, [1, 1, 1], 0);
    }

    // ---------- frame ----------
    function render(frame) {
      const t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      stats.drawCalls = 0; stats.triangles = 0; stats.culled = 0; stats.chunksDrawn = 0;

      const cam = frame.camera;
      const view = {
        camPos: cam.position,
        time: frame.time || 0,
        grain: 0.18,
        weather: frame.weather,
        light: frame.light,
        fog: frame.fog,
        stats: stats,
        player: frame.player,
      };

      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      view.time = frame.time || 0;
      view.wetness = frame.wetness === undefined ? o.wetness : frame.wetness;
      const fc = frame.fog.color;
      gl.clearColor(fc[0], fc[1], fc[2], 1);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CCW);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      view.viewProj = new Float32Array(cam.viewProjection());
      view.planes = buf.frustumPlanes(view.viewProj);

      // ---- sky ----
      const sky = frame.sky;
      gl.useProgram(skyP.program);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      let sm = DA.math.M4.identity();
      sm = DA.math.M4.translate(sm, [cam.position[0], cam.position[1], cam.position[2]]);
      sm = DA.math.M4.scale(sm, [o.far * 0.45, o.far * 0.45, o.far * 0.45]);
      uSky.mat4("uViewProj", view.viewProj);
      uSky.mat4("uModel", new Float32Array(sm));
      uSky.vec3("uZenith", sky.zenith);
      uSky.vec3("uHorizon", sky.horizon);
      uSky.vec3("uSunDir", sky.sunDir);
      uSky.vec3("uSunColor", sky.sunColor);
      uSky.f("uTime", frame.time || 0);
      uSky.f("uNight", frame.light.night);
      uSky.f("uOvercast", frame.light.overcast);
      uSky.f("uHaze", sky.haze);
      skyMesh.draw(stats);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);

      // ---- world ----
      gl.useProgram(surfaceP.program);
      applyEnvironment(uSurface, view);
      const worldView = Object.assign({}, view, { U: uSurface, propProgram: propP, uProp: uProp, wetness: frame.wetness });
      world3d.draw(surfaceP.program, worldView, stats);
      world3d.drawProps(worldView, stats);
      world3d.drawWater(surfaceP.program, Object.assign({}, view, { U: uSurface }), stats, frame.waterLevel);

      // ---- vehicles ----
      gl.useProgram(surfaceP.program);
      applyEnvironment(uSurface, view);
      const cars = frame.vehicles || [];
      for (const car of cars) {
        const dx = car.position[0] - cam.position[0], dz = car.position[2] - cam.position[2];
        if (dx * dx + dz * dz > (o.viewDistance * o.viewDistance)) { stats.culled++; continue; }
        const hoodSelf = car === frame.player && frame.cameraMode === "hood";
        drawVehicle(car, view, car === frame.player, stats, hoodSelf ? { skipCabin: true } : null);

      }
      if (frame.cockpit && frame.cameraMode === "hood") drawCockpit(view, frame.cockpit);
      drawPrecipitation(view, cam);
      void uProp;

      stats.frameMs = ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now()) - t0;
      return stats;
    }

    function updateStreaming(camPos, budgetMs) {
      return world3d.update(camPos, budgetMs);
    }

    function dispose() {
      world3d.clear();
      skyMesh.dispose();
      shadowMesh.dispose();
      for (const parts of carCache.values()) {
        parts.body.dispose(); parts.cabin.dispose(); parts.wheel.dispose(); parts.lamp.dispose(); parts.bar.dispose();
      }
      carCache.clear();
      if (cockpitMeshes) {
        cockpitMeshes.shell.dispose(); cockpitMeshes.face.dispose(); cockpitMeshes.needle.dispose();
        cockpitMeshes = null;
      }
      shaders.dispose();
    }

    return {
      options: o,
      camera, world3d, stats, gl, shaders, programs: { surface: surfaceP, prop: propP, sky: skyP, shadow: shadowP },
      setEnv: function (view) { applyEnvironment(uSurface, view); applyEnvironment(uProp, view); },
      resize, render, updateStreaming, dispose, carParts,
      get resident() { return world3d.chunks.size; },
    };
  }

  return { create, DEFAULTS };
})();
