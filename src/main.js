// Drive America — main entry and orchestration (deployed playable build).
// Boots the procedural world and starts a driving game. The preferred view
// is the 3D chase-camera scene (WebGL2). If WebGL2 is unavailable or the 3D
// scene fails for any reason, the game falls back to the Canvas 2D top-down
// view — the site always shows a working game. Controls: Arrow keys / WASD,
// R to restart. The boot screen shows progress while the world generates,
// then hands off to the game loop.
DA.main = (function () {
  "use strict";

  // ---------- world setup ----------

  function buildWorld() {
    var WORLD_SEED = DA.rng.hashSeed("drive-america-demo");
    var region = 1200;

    // Resolution 33 gives the 3D terrain meshes enough detail; the 2D view
    // samples the same field for its elevation tint.
    var terrain = DA.terrain.create(WORLD_SEED, 64, 33);
    var graph = DA.roadGraph.create(WORLD_SEED, region).generate();
    var districts = DA.districts.create(WORLD_SEED, terrain, null);

    // Road distance from any point: min distance to any road segment.
    // Precompute a coarse occupancy grid for fast road checks.
    var cell = 8;
    var half = region / 2;
    var gridW = Math.ceil(region / cell), gridH = gridW;
    var roadGrid = new Float32Array(gridW * gridH);
    roadGrid.fill(Infinity);
    for (var i = 0; i < graph.edges.length; i++) {
      var e = graph.edges[i];
      var a = graph.nodes[e.from], b = graph.nodes[e.to];
      roadGrid[Math.floor((a.x + half) / cell) * gridW + Math.floor((a.y + half) / cell)] = 0;
      roadGrid[Math.floor((b.x + half) / cell) * gridW + Math.floor((b.y + half) / cell)] = 0;
    }
    // Distance field via two passes.
    var pass = function () {
      for (var y = 0; y < gridH; y++) {
        for (var x = 0; x < gridW; x++) {
          var idx = y * gridW + x;
          var d = roadGrid[idx];
          if (x > 0 && roadGrid[idx - 1] + 1 < d) d = roadGrid[idx - 1] + 1;
          if (y > 0 && roadGrid[idx - gridW] + 1 < d) d = roadGrid[idx - gridW] + 1;
          roadGrid[idx] = d;
        }
      }
      for (var y2 = gridH - 1; y2 >= 0; y2--) {
        for (var x2 = gridW - 1; x2 >= 0; x2--) {
          var idx2 = y2 * gridW + x2;
          var d2 = roadGrid[idx2];
          if (x2 < gridW - 1 && roadGrid[idx2 + 1] + 1 < d2) d2 = roadGrid[idx2 + 1] + 1;
          if (y2 < gridH - 1 && roadGrid[idx2 + gridW] + 1 < d2) d2 = roadGrid[idx2 + gridW] + 1;
          roadGrid[idx2] = d2;
        }
      }
    };
    for (var p = 0; p < 12; p++) pass();

    var roadDistanceAt = function (x, y) {
      var gx = Math.floor((x + half) / cell), gy = Math.floor((y + half) / cell);
      if (gx < 0 || gy < 0 || gx >= gridW || gy >= gridH) return Infinity;
      return roadGrid[gy * gridW + gx] * cell;
    };
    var isRoad = function (x, y) { return roadDistanceAt(x, y) < cell * 1.5; };

    return {
      seed: WORLD_SEED, region: region, terrain: terrain,
      graph: graph, districts: districts, roadDistanceAt: roadDistanceAt,
      isRoad: isRoad,
    };
  }

  // ---------- shared game plumbing ----------

  // Heading so the sim's forward vector (-sin h, -cos h) points along (dx, dy).
  function headingForDirection(dx, dy) {
    return Math.atan2(-dx, -dy);
  }

  function makeSim(world) {
    return DA.vehicleSim.createSim({
      timestep: 1 / 120,
      maxSubsteps: 8,
      // Arcade-drivable tuning: gentler full-lock steer and stronger brakes
      // than the physics defaults (which are validation-oriented).
      vehicleParams: { mass: 1500, maxSteerAngle: 0.3, brakePower: 6500 },
      world: world,
    });
  }

  function placeOnRoad(sim, world) {
    var nodes = world.graph.nodes;
    var start = nodes[Math.floor(nodes.length * 0.25)];
    sim.state.position = [start.x, 0, start.y];
    var incident = world.graph.edgesOf(start.id);
    if (incident.length) {
      var other = incident[0].from === start.id ? world.graph.nodes[incident[0].to] : world.graph.nodes[incident[0].from];
      sim.state.heading = headingForDirection(other.x - start.x, other.y - start.y);
    }
    return start;
  }

  function pickGoal(world, start) {
    var nodes = world.graph.nodes;
    var goal = null, bestD = -1;
    for (var i = 0; i < nodes.length; i += 7) {
      var dx = nodes[i].x - start.x, dy = nodes[i].y - start.y;
      var d = dx * dx + dy * dy;
      if (d > bestD) { bestD = d; goal = nodes[i]; }
    }
    return goal;
  }

  function resizeCanvas(canvas, w, h, dpr) {
    var rect = canvas.getBoundingClientRect();
    var cw = Math.max(320, rect.width || w);
    var ch = Math.max(240, rect.height || h);
    var dp = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cw * dp);
    canvas.height = Math.floor(ch * dp);
    canvas.style.width = cw + "px";
    canvas.style.height = ch + "px";
    return { w: cw, h: ch, dpr: dp };
  }

  function wireInput(g) {
    window.addEventListener("keydown", function (ev) {
      var k = ev.key;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].indexOf(k) >= 0) ev.preventDefault();
      g.keys[k] = true;
      if (k === "r" || k === "R") restart(g);
    });
    window.addEventListener("keyup", function (ev) { g.keys[ev.key] = false; });

    // Touch controls: left half steers, right half drives.
    g.canvas.addEventListener("touchstart", touchMove, { passive: false });
    g.canvas.addEventListener("touchmove", touchMove, { passive: false });
    g.canvas.addEventListener("touchend", touchEnd, { passive: false });
    function touchMove(ev) {
      ev.preventDefault();
      var t = ev.touches[0];
      if (!t) return;
      var rect = g.canvas.getBoundingClientRect();
      var lx = t.clientX - rect.left, ly = t.clientY - rect.top;
      var hx = rect.width / 2;
      var dx = (lx - hx) / hx;
      g.touch.steer = Math.max(-1, Math.min(1, dx * 1.4));
      if (lx > rect.width * 0.6) g.touch.throttle = 1;
      else if (ly > rect.height * 0.8) g.touch.brake = 1;
      else { g.touch.throttle = 0; g.touch.brake = 0; }
    }
    function touchEnd(ev) {
      ev.preventDefault();
      g.touch.steer = 0; g.touch.throttle = 0; g.touch.brake = 0;
    }

    window.addEventListener("blur", function () {
      g.keys = {};
      g.touch.steer = 0; g.touch.throttle = 0; g.touch.brake = 0;
    });
    window.addEventListener("resize", function () { g.resize(); });
  }

  function readInput(g) {
    var k = g.keys;
    var throttle = (k["ArrowUp"] || k["w"] || k["W"] ? 1 : 0) || g.touch.throttle;
    var brake = (k["ArrowDown"] || k["s"] || k["S"] ? 1 : 0) || g.touch.brake;
    var steer = 0;
    if (k["ArrowLeft"] || k["a"] || k["A"]) steer -= 1;
    if (k["ArrowRight"] || k["d"] || k["D"]) steer += 1;
    steer += g.touch.steer;
    return {
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      steer: Math.max(-1, Math.min(1, steer)),
    };
  }

  function stepSim(g, dt) {
    if (g.arrived) return;
    var input = readInput(g);
    g.accumulator += dt;
    var steps = 0;
    while (g.accumulator >= g.sim.timestep && steps < g.sim.maxSubsteps) {
      DA.vehicleSim.step(g.sim, input);
      g.accumulator -= g.sim.timestep;
      steps++;
    }
    if (steps >= g.sim.maxSubsteps) g.accumulator = 0;

    var s = g.sim.state;
    var px = s.position[0], py = s.position[2];
    var prevX = g._prevX === undefined ? px : g._prevX;
    var prevY = g._prevY === undefined ? py : g._prevY;
    g._prevX = px; g._prevY = py;
    g.distance += Math.sqrt((px - prevX) * (px - prevX) + (py - prevY) * (py - prevY));
    if (s.speed > g.maxSpeed) g.maxSpeed = s.speed;

    if (g.goal) {
      var gdx = g.goal.x - px, gdy = g.goal.y - py;
      if (Math.sqrt(gdx * gdx + gdy * gdy) < 18) {
        g.arrived = true;
        g.emitter.emit("goal:arrived", { distance: g.distance });
      }
    }
  }

  function restart(g) {
    var start = placeOnRoad(g.sim, g.world);
    DA.vehicleSim.reset(g.sim);
    g.sim.state.position = [start.x, 0, start.y];
    var incident = g.world.graph.edgesOf(start.id);
    if (incident.length) {
      var other = incident[0].from === start.id ? g.world.graph.nodes[incident[0].to] : g.world.graph.nodes[incident[0].from];
      g.sim.state.heading = headingForDirection(other.x - start.x, other.y - start.y);
    }
    g.accumulator = 0;
    g.distance = 0;
    g.maxSpeed = 0;
    g.arrived = false;
    g._prevX = undefined; g._prevY = undefined;
  }

  // ---------- HUD (shared by both views) ----------

  function drawHUD(g, ctx) {
    var s = g.sim.state;
    var W = g.viewport.w;
    var kmh = s.speed * 3.6;
    ctx.save();
    ctx.fillStyle = "rgba(10, 14, 20, 0.72)";
    ctx.fillRect(0, 0, W, 54);
    ctx.fillStyle = "#dfe8f5";
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(Math.round(kmh) + " km/h", 16, 34);

    ctx.font = "13px system-ui, sans-serif";
    ctx.fillStyle = "#9fb2c8";
    ctx.fillText("Gear " + s.gear + "   rpm " + Math.round(s.rpm / 100), 120, 34);

    var dist = g.distance;
    ctx.textAlign = "right";
    ctx.fillText(
      (dist / 1000).toFixed(2) + " km travelled" + (g.arrived ? "   ★ ARRIVAL" : ""),
      W - 16, 34
    );
    ctx.restore();

    if (g.arrived) {
      ctx.fillStyle = "rgba(10, 14, 20, 0.75)";
      ctx.fillRect(0, 0, W, g.viewport.h);
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 30px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("You reached the goal!", W / 2, g.viewport.h / 2 - 10);
      ctx.fillStyle = "#dfe8f5";
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText("Press R to drive again.", W / 2, g.viewport.h / 2 + 24);
    }
  }

  // ---------- 3D view ----------

  function createGame3D(root, world, canvas, hudCanvas) {
    var ctx3d = DA.renderGL.createContext(canvas);
    if (!ctx3d.ok) throw new Error(ctx3d.reason || "WebGL2 unavailable");
    var gl = ctx3d.gl;

    var scene = DA.renderScene.create3DScene({
      gl: gl, canvas: canvas, world: world,
      shaderManager: new DA.renderShader.ShaderManager(gl),
      camera: DA.renderCamera.create(),
    });

    var sim = makeSim(world);
    var start = placeOnRoad(sim, world);

    var g = {
      mode: "3d", scene: scene, gl: gl, canvas: canvas, hudCanvas: hudCanvas,
      sim: sim, world: world, start: start, goal: pickGoal(world, start),
      accumulator: 0, lastMs: 0, raf: 0, running: true,
      distance: 0, maxSpeed: 0, arrived: false,
      keys: {}, touch: { throttle: 0, brake: 0, steer: 0 },
      viewport: { w: 0, h: 0 },
      emitter: DA.game.emitter,
    };

    g.resize = function () {
      var v = resizeCanvas(canvas, window.innerWidth, window.innerHeight);
      g.viewport = v;
      if (hudCanvas) {
        var hv = resizeCanvas(hudCanvas, window.innerWidth, window.innerHeight);
        g.hudViewport = hv;
      }
      scene.resize();
    };
    g.resize();

    wireInput(g);

    g.update = function (dt) {
      stepSim(g, dt);
      if (!g.arrived) scene.update(dt, g.sim.state);
    };
    g.render = function () {
      scene.render(g.sim.state);
    };
    g.drawHUD = function () {
      if (hudCanvas) drawHUD(g, hudCanvas.getContext("2d"));
    };
    g.dispose = function () {
      try { scene.dispose(); } catch (e) { /* best effort */ }
    };
    return g;
  }

  // ---------- 2D top-down view (fallback / no-WebGL path) ----------

  var ROAD_CLASSES = ["interstate", "highway", "arterial", "collector", "local"];

  var ROAD_STYLE = {
    interstate: { width: 16, color: "#2f3a4a" },
    highway: { width: 12, color: "#34404e" },
    arterial: { width: 8, color: "#3a4453" },
    collector: { width: 5, color: "#414c5c" },
    local: { width: 3, color: "#4a5466" },
  };

  function createGame2D(root, world, canvas) {
    var ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");

    var sim = makeSim(world);
    var start = placeOnRoad(sim, world);

    var g = {
      mode: "2d", canvas: canvas, ctx: ctx,
      sim: sim, world: world, start: start, goal: pickGoal(world, start),
      accumulator: 0, lastMs: 0, raf: 0, running: true,
      distance: 0, maxSpeed: 0, arrived: false,
      keys: {}, touch: { throttle: 0, brake: 0, steer: 0 },
      viewport: { w: 0, h: 0 },
      emitter: DA.game.emitter,
    };

    g.resize = function () {
      var v = resizeCanvas(canvas, window.innerWidth, window.innerHeight);
      g.viewport = v;
      g.dpr = v.dpr;
    };
    g.resize();

    wireInput(g);

    g.update = function (dt) { stepSim(g, dt); };
    g.render = function () { render2D(g); };
    g.drawHUD = function () { drawHUD(g, g.ctx); };
    g.dispose = function () {};
    return g;
  }

  function worldToScreen(g, wx, wy) {
    var cx = g.viewport.w / 2, cy = g.viewport.h / 2;
    var s = g.camScale;
    return [cx + (wx - g.camX) * s, cy + (wy - g.camY) * s];
  }

  function render2D(g) {
    var ctx = g.ctx;
    var W = g.viewport.w, H = g.viewport.h;
    var s = g.sim.state;
    g.camX = s.position[0];
    g.camY = s.position[2];
    g.camScale = Math.max(0.45, Math.min(1.6, 55 / (Math.sqrt(W * H) / 26)));
    var viewRadius = Math.max(W, H) / g.camScale / 2 + 120;

    // Background: terrain elevation tint.
    var terrain = g.world.terrain;
    ctx.fillStyle = "#141a16";
    ctx.fillRect(0, 0, W, H);
    var step = 26;
    var x0 = Math.floor((g.camX - W / 2 / g.camScale) / step) * step;
    var y0 = Math.floor((g.camY - H / 2 / g.camScale) / step) * step;
    var x1 = g.camX + W / 2 / g.camScale + step;
    var y1 = g.camY + H / 2 / g.camScale + step;
    for (var bx = x0; bx < x1; bx += step) {
      for (var by = y0; by < y1; by += step) {
        var h = terrain.heightAt(bx, by);
        var t = Math.max(0, Math.min(1, h / 40));
        var r = 18 + t * 22, gg = 34 + t * 18, b = 22 + t * 14;
        ctx.fillStyle = "rgb(" + Math.floor(r) + "," + Math.floor(gg) + "," + Math.floor(b) + ")";
        var p = worldToScreen(g, bx, by);
        ctx.fillRect(p[0], p[1], step * g.camScale + 2, step * g.camScale + 2);
      }
    }

    // Buildings in urban areas.
    var districts = g.world.districts;
    var built = 0;
    for (var bxi = -2; bxi <= 2; bxi++) {
      for (var byi = -2; byi <= 2; byi++) {
        var cxg = Math.floor((g.camX + bxi * 130) / 64), cyg = Math.floor((g.camY + byi * 130) / 64);
        var blds = districts.generateChunk(cxg, cyg, 64, g.world.isRoad);
        for (var bi = 0; bi < blds.length && built < 400; bi++, built++) {
          var b = blds[bi];
          if (Math.abs(b.x - g.camX) > viewRadius || Math.abs(b.y - g.camY) > viewRadius) continue;
          var p0 = worldToScreen(g, b.x, b.y);
          var p1 = worldToScreen(g, b.x + b.width, b.y + b.depth);
          var tone = b.type === "residential" ? "#3b4a3f" : b.type === "commercial" ? "#4a4450" : "#46464a";
          ctx.fillStyle = tone;
          ctx.fillRect(p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1]);
        }
      }
    }

    // Roads.
    var edges = g.world.graph.edges;
    for (var lv = 0; lv < ROAD_CLASSES.length; lv++) {
      ctx.lineWidth = Math.max(1, ROAD_STYLE[ROAD_CLASSES[lv]].width * g.camScale * 0.9);
      ctx.strokeStyle = ROAD_STYLE[ROAD_CLASSES[lv]].color;
      ctx.beginPath();
      for (var ei = 0; ei < edges.length; ei++) {
        var e = edges[ei];
        if (e.level !== lv) continue;
        var a = g.world.graph.nodes[e.from], b2 = g.world.graph.nodes[e.to];
        if (Math.abs((a.x + b2.x) / 2 - g.camX) > viewRadius || Math.abs((a.y + b2.y) / 2 - g.camY) > viewRadius) continue;
        var pA = worldToScreen(g, a.x, a.y), pB = worldToScreen(g, b2.x, b2.y);
        ctx.moveTo(pA[0], pA[1]);
        ctx.lineTo(pB[0], pB[1]);
      }
      ctx.stroke();
    }
    // Center dashes on interstates/highways.
    ctx.setLineDash([10 * g.camScale, 12 * g.camScale]);
    ctx.lineWidth = Math.max(1, 1.5 * g.camScale);
    ctx.strokeStyle = "rgba(220, 220, 180, 0.5)";
    ctx.beginPath();
    for (var ei2 = 0; ei2 < edges.length; ei2++) {
      var e2 = edges[ei2];
      if (e2.level > 1) continue;
      var a2 = g.world.graph.nodes[e2.from], b3 = g.world.graph.nodes[e2.to];
      if (Math.abs((a2.x + b3.x) / 2 - g.camX) > viewRadius || Math.abs((a2.y + b3.y) / 2 - g.camY) > viewRadius) continue;
      var pA2 = worldToScreen(g, a2.x, a2.y), pB2 = worldToScreen(g, b3.x, b3.y);
      ctx.moveTo(pA2[0], pA2[1]);
      ctx.lineTo(pB2[0], pB2[1]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    drawMarker(g, g.start, "#7ee08a", "START");
    if (g.goal) drawMarker(g, g.goal, "#ffd166", "GOAL");

    // The car. Canvas rotate(θ) maps local +x to screen (cos θ, sin θ);
    // world forward is (-sin h, -cos h), so θ = 3π/2 − h.
    var cs = worldToScreen(g, s.position[0], s.position[2]);
    ctx.save();
    ctx.translate(cs[0], cs[1]);
    ctx.rotate(Math.PI * 1.5 - s.heading);
    ctx.fillStyle = "#e8e8ef";
    ctx.strokeStyle = "#1c2230";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-13 * g.camScale, -7 * g.camScale, 26 * g.camScale, 14 * g.camScale, 4 * g.camScale);
    else ctx.rect(-13 * g.camScale, -7 * g.camScale, 26 * g.camScale, 14 * g.camScale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#9fd0e8";
    ctx.fillRect(2 * g.camScale, -5 * g.camScale, 5 * g.camScale, 10 * g.camScale);
    ctx.restore();
  }

  function drawMarker(g, node, color, label) {
    var p = worldToScreen(g, node.x, node.y);
    var r = 7 * g.camScale;
    g.ctx.beginPath();
    g.ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    g.ctx.fillStyle = color;
    g.ctx.fill();
    g.ctx.lineWidth = 2;
    g.ctx.strokeStyle = "rgba(0,0,0,0.5)";
    g.ctx.stroke();
    g.ctx.fillStyle = color;
    g.ctx.font = "bold 11px system-ui, sans-serif";
    g.ctx.textAlign = "center";
    g.ctx.fillText(label, p[0], p[1] - r - 6);
  }

  // ---------- loop ----------

  // The 3D path must never leave the user with a dead screen: on any
  // runtime failure, fall back to the 2D view.
  var g3dHudUsed = false;

  function loop(holder, now) {
    var g = holder.game;
    if (!g || !g.running) return;
    var dt = g.lastMs ? Math.min(0.05, (now - g.lastMs) / 1000) : 0;
    g.lastMs = now;
    try {
      g.update(dt);
      g.render();
      g.drawHUD();
    } catch (err) {
      // The 3D path must never leave the user with a dead screen: on any
      // runtime failure, fall back to the 2D view.
      if (g.mode === "3d") {
        try { console.warn("3D view failed, falling back to 2D:", err); g.dispose(); } catch (e2) { /* ignore */ }
        holder.game = build2DFallback(holder.root, holder.world);
      } else {
        throw err;
      }
    }
    var next = holder.game;
    next.raf = requestAnimationFrame(function (t) { loop(holder, t); });
  }

  function build2DFallback(root, world) {
    var canvas = document.getElementById("da-canvas");
    if (!canvas || canvas.getContext("webgl2")) {
      // canvas exists but is a WebGL canvas; rebuild a 2D canvas in its place
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvas = document.createElement("canvas");
      canvas.id = "da-canvas";
      root.appendChild(canvas);
    }
    var hud = document.getElementById("da-hud");
    if (hud && hud.parentNode && g3dHudUsed) hud.parentNode.removeChild(hud);
    g3dHudUsed = false;
    try {
      var game = createGame2D(root, world, canvas);
      DA.game.demo = game;
      return game;
    } catch (e) {
      console.error("2D fallback failed:", e);
      return null;
    }
  }

  // ---------- boot ----------

  function boot() {
    var root = document.getElementById("da-root");
    if (!root) return;

    if (!DA.game) DA.game = {};
    DA.game.emitter = DA.game.emitter || new DA.events.Emitter();
    DA.game.config = DA.game.config || new DA.config.Config();

    var bootEl = document.createElement("div");
    bootEl.id = "da-boot";
    bootEl.innerHTML =
      '<h1>Drive America</h1>' +
      '<div class="sub">Procedural American Open Road</div>' +
      '<div class="bar"><div class="bar-fill" id="da-boot-fill"></div></div>' +
      '<div class="status" id="da-boot-status">Starting…</div>';
    root.appendChild(bootEl);

    var fill = document.getElementById("da-boot-fill");
    var status = document.getElementById("da-boot-status");

    function setProgress(pct, label) {
      if (fill) fill.style.width = pct + "%";
      if (label && status) status.textContent = label;
    }

    setProgress(10, "Loading core systems…");

    var world = null, err = null;
    try {
      world = buildWorld();
    } catch (e) {
      err = e;
    }

    setProgress(40, "Initializing configuration…");
    setProgress(70, "Preparing world…");

    setProgress(100, "Ready");
    DA.game.root = root;
    DA.game.bootElement = bootEl;
    DA.game.emitter.emit("boot:ready", { version: DA.version });

    if (err || !world) {
      if (status) status.textContent = "World generation failed: " + (err && err.message ? err.message : err);
      return;
    }

    // Replace the boot screen with the game canvas (+ HUD overlay).
    bootEl.classList.add("done");
    setTimeout(function () { if (bootEl.parentNode) bootEl.parentNode.removeChild(bootEl); }, 400);

    var canvas = document.getElementById("da-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "da-canvas";
      root.appendChild(canvas);
    }
    var hudCanvas = document.getElementById("da-hud");
    if (!hudCanvas) {
      hudCanvas = document.createElement("canvas");
      hudCanvas.id = "da-hud";
      root.appendChild(hudCanvas);
    }

    var game = null;
    // Prefer the 3D chase-camera view; fall back to 2D on any failure.
    try {
      game = createGame3D(root, world, canvas, hudCanvas);
      g3dHudUsed = true;
      DA.game.mode = "3d";
    } catch (e3d) {
      console.warn("3D view unavailable, using 2D view:", e3d && e3d.message ? e3d.message : e3d);
      // The canvas may already hold a WebGL context; build2DFallback swaps
      // in a fresh 2D-capable canvas.
      game = build2DFallback(root, world);
      if (!game) {
        if (status) status.textContent = "This browser cannot run the game: " + (e3d && e3d.message ? e3d.message : e3d);
        return;
      }
      DA.game.mode = "2d";
    }

    DA.game.demo = game;
    DA.game.world = world;
    var holder = { game: game, root: root, world: world };
    loop(holder, 0);
  }

  DA.boot = boot;
  return { boot: boot, buildWorld: buildWorld, createGame2D: createGame2D, createGame3D: createGame3D };
})();
