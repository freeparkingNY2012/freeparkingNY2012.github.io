// Drive America — driving session: the 3D game itself (tasks 2.x, 3.5, 4.x, 5.x,
// 6.x, 9.x). Builds the deterministic world (terrain, road network, roadbed
// earthworks, districts, vegetation, roadside furniture, weather), drives the
// fixed-timestep vehicle simulation against it, runs local traffic and police,
// resolves collisions, tracks progress, and produces both the render frame for
// DA.renderScene3D and the widget input for the HUD. No DOM and no GL here: the
// session is fully testable headlessly.
DA.gameSession = (function () {
  "use strict";

  const DEFAULTS = {
    seed: null,                      // null = derived from the save/profile seed
    region: 4200,                    // metres of road network to generate
    chunkSize: 256,
    chunkRadius: 4,
    viewDistance: 1200,
    trafficCount: 26,                // AI vehicles kept around the player
    trafficRadius: 700,              // spawn/despawn radius around the player
    policeCount: 3,
    timeOfDaySeconds: 9.5 * 3600,    // 09:30 start
    timeScale: 60,                   // 1 real second = 60 simulated seconds of day
    weather: "clear",                // null = let the seeded weather decide
    simProfile: "assisted",
    vehicleId: null,
    maxSubsteps: 8,
    timestep: 1 / 120,
  };

  const CAMERAS = ["chase", "hood", "close", "cinematic", "free"];

  // ---------------------------------------------------------------- world ----
  function buildWorld(opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const seed = o.seed === null || o.seed === undefined ? DA.rng.hashSeed("drive-america") : (o.seed >>> 0);
    const terrain = DA.terrain.create(seed, o.chunkSize, 33);
    const graph = DA.roadGraph.create(seed, o.region).generate();
    const geometry = DA.roadGeometry.create(seed, graph, terrain).build();
    const classifier = DA.terrainClass.create(seed, terrain);
    const roadbed = DA.roadbed.create(seed, {
      terrain: terrain,
      segments: geometry.segments,
      cell: 12,
      passes: 64,
    });
    const districts = DA.districts.create(seed, terrain, classifier);
    const vegetation = DA.vegetation.create(seed, terrain, classifier, o.vegetationDensity === undefined ? 1 : o.vegetationDensity);
    const roadside = DA.roadside.create(seed, geometry);
    const weather = DA.weather.create(seed, o.timeOfDaySeconds);
    if (o.weather) weather.setWeather(o.weather, o.weatherIntensity);

    // Fast road test for the prop layers.
    function isRoad(x, y) {
      if (!roadbed.ready) return false;
      return roadbed.distanceAt(x, y) < roadbed.halfWidthAt(x, y) + 3;
    }

    // Adjacency for route following: node -> [{to, seg}].
    const adj = new Map();
    for (const seg of geometry.segments) {
      const a = seg.from.id, b = seg.to.id;
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push({ to: b, seg, forward: true });
      adj.get(b).push({ to: a, seg, forward: false });
    }

    const world = {
      seed, options: o, terrain, graph, geometry, roadbed, classifier, districts,
      vegetation, roadside, weather, adj, isRoad,
      waterLevel: roadbed.waterLevel,
      segments: geometry.segments,
      // Ground height used by physics and the camera.
      groundAt(x, z) { return roadbed.ready ? roadbed.heightAt(x, z) : terrain.heightAt(x, z); },
      surfaceAt(x, z) { return roadbed.ready ? roadbed.surfaceAt(x, z) : "asphalt"; },
      // Speed limit of the road under a point (m/s), or null off-road.
      speedLimitAt(x, z) {
        if (!roadbed.ready) return null;
        const d = roadbed.distanceAt(x, z);
        const hw = roadbed.halfWidthAt(x, z);
        if (!isFinite(d) || d > hw + 3) return null;
        let best = null, bestD = Infinity;
        const buckets = DA.renderWorld3D.indexSegments ? null : null;
        void buckets;
        for (const seg of world.nearSegments(x, z, 1)) {
          const half = seg.width / 2;
          const dd = Math.abs(d - half) + Math.abs(d) * 0;
          if (dd < bestD) { bestD = dd; best = seg; }
        }
        const limit = best && best.speedLimit ? best.speedLimit : 55;
        return limit * 0.44704; // km/h-ish value in the graph -> m/s
      },
      // Segments near a point, using the chunk bucket index.
      nearSegments(x, z, ring) {
        const size = o.chunkSize;
        const cx = Math.floor(x / size), cy = Math.floor(z / size);
        const out = [];
        for (let dx = -ring; dx <= ring; dx++) {
          for (let dy = -ring; dy <= ring; dy++) {
            const list = world.segmentIndex.get((cx + dx) + "," + (cy + dy));
            if (list) for (const s of list) out.push(s);
          }
        }
        return out;
      },
      nearestSegment(x, z) {
        let best = null, bestD = Infinity;
        for (const seg of world.nearSegments(x, z, 1)) {
          const t = projectT(seg, x, z);
          const px = seg.from.x + (seg.to.x - seg.from.x) * t;
          const pz = seg.from.y + (seg.to.y - seg.from.y) * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < bestD) { bestD = d; best = seg; }
        }
        return best ? { seg: best, distance: bestD } : null;
      },
    };
    world.segmentIndex = DA.renderWorld3D.indexSegments(geometry.segments, o.chunkSize);
    world.waterLevel = roadbed.waterLevel || 95;

    // Cached prop layer, generated once per chunk and consumed by BOTH the
    // collision index and the GPU streaming layer. Placement records are
    // already in world coordinates (the world modules add the chunk origin).
    const propCache = new Map();
    function generateProps(cx, cy) {
      const key = cx + "," + cy;
      const hit = propCache.get(key);
      if (hit) return hit;
      const size = o.chunkSize;
      const x0 = cx * size, z0 = cy * size;
      const segs = world.segmentIndex.get(key) || [];
      const rec = {
        key, cx, cy,
        buildings: [], trees: [], furniture: [],
        solids: [],
      };
      if (districts) {
        for (const b of districts.generateChunk(cx, cy, size, isRoad)) {
          const item = {
            x: b.x + b.width / 2, y: b.y + b.depth / 2,
            width: b.width, depth: b.depth, height: b.height,
            rotation: b.rotation || 0, zone: b.type,
          };
          if (roadbed.ready) {
            // A lot should never straddle the carriageway. Nudge it clear of the
            // roadbed by its own half-diagonal plus a frontage gap; give up on
            // anything that cannot be moved out (deep inside a junction).
            const half = Math.hypot(b.width, b.depth) * 0.5;
            const bd = roadbed.distanceAt(item.x, item.y);
            if (isFinite(bd) && bd < half + 3) {
              item.segRef = segs.length ? segs[0] : null;
              if (!clearOfRoad(item, half + 3)) continue;
              item.segRef = null;
            }
          }
          rec.buildings.push(item);
          rec.solids.push({ x: item.x, z: item.y, radius: Math.max(b.width, b.depth) * 0.5, kind: "building" });
        }
      }
      if (vegetation) {
        let every = 0;
        for (const pl of vegetation.generateChunk(cx, cy, size, isRoad)) {
          if (pl.type !== "tree" && pl.type !== "shrub" && pl.type !== "bush") continue;
          if (roadbed.ready) {
            const td = roadbed.distanceAt(pl.x, pl.y);
            const th = roadbed.halfWidthAt(pl.x, pl.y);
            if (isFinite(td) && td < th + 2.2) continue;
          }
          const tall = pl.type === "tree";
          const s0 = (pl.scale || 1) * (tall ? 1 : 0.55);
          const item = {
            x: pl.x, y: pl.y, scale: s0, rotation: pl.rotation || 0,
            tall, conifer: ((cx * 7 + cy * 13 + every) % 5) === 0,
            ground: roadbed.ready ? roadbed.heightAt(pl.x, pl.y) : terrain.heightAt(pl.x, pl.y),
          };
          rec.trees.push(item);
          if (tall) rec.solids.push({ x: pl.x, z: pl.y, radius: 0.55 * s0, kind: "tree" });
          every++;
        }
      }
      // Roadside furniture, trees and buildings must not stand on the paved
      // corridor. Offsetting from the object's own segment is not enough: at a
      // junction, furniture for the cross street can sit in the middle of the
      // road the player is driving on. So eviction walks the object down the
      // gradient of the roadbed distance field, which always points away from
      // whichever road is nearest.
      function clearOfRoad(p, need) {
        if (!roadbed.ready) return true;
        for (let it = 0; it < 12; it++) {
          const d = roadbed.distanceAt(p.x, p.y);
          if (!isFinite(d)) return true;
          const hw = Math.max(2, roadbed.halfWidthAt(p.x, p.y));
          if (d >= hw + need) return true;
          const e = 2.5;
          const dl = roadbed.distanceAt(p.x - e, p.y), dr = roadbed.distanceAt(p.x + e, p.y);
          const dn = roadbed.distanceAt(p.x, p.y - e), dpp = roadbed.distanceAt(p.x, p.y + e);
          let gx = (isFinite(dr) ? dr : 0) - (isFinite(dl) ? dl : 0);
          let gz = (isFinite(dpp) ? dpp : 0) - (isFinite(dn) ? dn : 0);
          const gl = Math.hypot(gx, gz);
          if (gl < 1e-2) {
            // Dead centre of the carriageway: fall back to the owning segment.
            const sg = p.segRef;
            if (!sg) { p.x += hw + need; continue; }
            const t = projectT(sg, p.x, p.y);
            const px = sg.from.x + (sg.to.x - sg.from.x) * t;
            const pz = sg.from.y + (sg.to.y - sg.from.y) * t;
            let ox = p.x - px, oz = p.y - pz;
            const ol = Math.hypot(ox, oz);
            if (ol < 0.05) { ox = 1; oz = 0; } else { ox /= ol; oz /= ol; }
            p.x = px + ox * (hw + need);
            p.y = pz + oz * (hw + need);
            continue;
          }
          gx /= gl; gz /= gl;
          const step = Math.max(0.8, hw + need - d);
          p.x += gx * step;
          p.y += gz * step;
        }
        return false;
      }

      if (roadside && segs.length) {
        const bounds = { minX: x0 - 8, minY: z0 - 8, maxX: x0 + size + 8, maxY: z0 + size + 8 };
        for (const obj of roadside.generate(segs, bounds)) {
          const pole = obj.type === "light" || obj.type === "streetlight" || obj.type === "lamp" ||
            obj.type === "pylon" || obj.type === "utility" || obj.type === "pole";
          const sign = obj.type === "sign" || obj.type === "speed_sign";
          const kind = pole ? "pole" : sign ? "sign" : null;
          if (!kind) continue;
          obj.segRef = obj.segRef || segs[0];
          // Masts and boards get a real verge; nothing is allowed within the
          // shoulder taper where the player is driving.
          if (!clearOfRoad(obj, pole ? 5.5 : 4.0)) continue;
          const h = obj.type === "pylon" || obj.type === "utility" ? 10.5 : kind === "pole" ? 7.4 : 1.3;
          const item = {
            x: obj.x, y: obj.y, kind, height: h, rotation: obj.rotation || 0,
            scale: obj.scale || 1, speedLimit: obj.speedLimit || null,
          };
          rec.furniture.push(item);
          if (kind === "pole") rec.solids.push({ x: obj.x, z: obj.y, radius: 0.28, kind: "pole" });
        }
      }
      propCache.set(key, rec);
      return rec;
    }
    world.chunkProps = generateProps;
    world.propCache = propCache;
    return world;
  }

  // Parameter of the closest point on a segment to (x, z).
  function projectT(seg, x, z) {
    const dx = seg.to.x - seg.from.x, dz = seg.to.y - seg.from.y;
    const len2 = dx * dx + dz * dz || 1;
    return Math.max(0, Math.min(1, ((x - seg.from.x) * dx + (z - seg.from.y) * dz) / len2));
  }

  // ------------------------------------------------------------- collision ---
  // Solid props (buildings, trees, poles) are indexed per chunk so a crash test
  // costs a bucket lookup instead of a scene walk (task 7.10.x).
  function buildSolidIndex(world) {
    const size = world.options.chunkSize;
    const indexed = new Set();

    function ensure(cx, cy) {
      const key = cx + "," + cy;
      if (indexed.has(key)) return;
      indexed.add(key);
      world.chunkProps(cx, cy);
    }

    return {
      size,
      // Solid records for the 3x3 chunk neighbourhood of a point.
      near(x, z) {
        const cx = Math.floor(x / size), cy = Math.floor(z / size);
        const out = [];
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const key = (cx + dx) + "," + (cy + dy);
            let rec = world.propCache.get(key);
            if (!rec) { rec = world.chunkProps(cx + dx, cy + dy); }
            if (rec && rec.solids.length) out.push.apply(out, rec.solids);
          }
        }
        return out;
      },
      prefetch(x, z, ring) {
        const cx = Math.floor(x / size), cy = Math.floor(z / size);
        const r = ring === undefined ? 2 : ring;
        for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) ensure(cx + dx, cy + dy);
      },
      count: () => indexed.size,
    };
  }

  // --------------------------------------------------------------- session ---
  function create(opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const world = o.world || buildWorld(o);
    const rng = DA.rng.stream(world.seed, "session");
    const spec = vehicleSpec(o.vehicleId || DA.vehicle_catalog.defaultSelection().vehicleId);

    const sim = DA.vehicleSim.createSim({
      timestep: o.timestep,
      maxSubsteps: o.maxSubsteps,
      vehicleParams: simParams(spec),
      world: null,
    });

    // Place the car on the nearest interstate/arterial node to the origin.
    const start = pickStartNode(world);
    const spawnDir = nodeExitDirection(world, start);
    // Same right-hand-lane offset as restart(): a car spawned on the centre
    // line puts the chase camera directly above the centre markings, which is
    // both unrealistic and visually noisy.
    const sdl = Math.hypot(spawnDir[0], spawnDir[1]) || 1;
    const sux = spawnDir[0] / sdl, suz = spawnDir[1] / sdl;
    const rb0 = world.roadbed;
    const shalf = rb0 && rb0.ready ? rb0.halfWidthAt(start.x, start.y) : 4;
    const slane = Math.max(1.2, shalf * 0.45);
    const spx = start.x + suz * slane, spz = start.y - sux * slane;
    sim.state.position = [spx, world.groundAt(spx, spz), spz];
    sim.state.heading = Math.atan2(-sux, -suz);
    sim.state.pitch = 0; sim.state.roll = 0;

    const solids = o.disableSolids ? null : buildSolidIndex(world);
    if (solids) solids.prefetch(sim.state.position[0], sim.state.position[2], 2);

    const session = {
      options: o,
      world, sim, spec, rng,
      time: o.timeOfDaySeconds,
      distance: 0,
      duration: 0,
      maxSpeed: 0,
      topSpeedKmh: 0,
      cameraMode: o.camera || "chase",
      cameraIndex: 0,
      paused: false,
      arrived: false,
      wetness: 0,
      speedLimit: null,
      speedingTime: 0,
      wanted: 0,
      busted: false,
      damage: 0,
      crashes: 0,
      offRoadTime: 0,
      fuelUsed: 0,
      collisions: [],
      traffic: [],
      police: [],
      hazard: null,
      stats: { simSteps: 0, trafficTicks: 0, collideChecks: 0 },
      events: o.events || (DA.game && DA.game.emitter) || new DA.events.Emitter(),
    };

    session.trafficEngine = createLocalTraffic(session, o);
    session.policeEngine = createPolice(session, o);
    session.sky = DA.renderSky.create(world.seed, world.weather);
    session.follow = DA.vehicleTerrainFollow.create({
      wheelbase: sim.params.wheelbase,
      track: sim.params.trackWidth,
    });

    // --- lifecycle ---------------------------------------------------------
    session.setCamera = function (mode) {
      const i = CAMERAS.indexOf(mode);
      if (i >= 0) { session.cameraMode = mode; session.cameraIndex = i; }
      return session.cameraMode;
    };
    session.cycleCamera = function (dir) {
      session.cameraIndex = (session.cameraIndex + (dir || 1) + CAMERAS.length) % CAMERAS.length;
      session.cameraMode = CAMERAS[session.cameraIndex];
      return session.cameraMode;
    };
    session.setVehicle = function (id) {
      const next = vehicleSpec(id);
      if (!next) return null;
      session.spec = next;
      session.sim.params = simParams(next);
      session.sim.state.length = next.length;
      return next;
    };
    session.restart = function () {
      const s = pickStartNode(world);
      const d = nodeExitDirection(world, s);
      DA.vehicleSim.reset(session.sim);
      // Start in the right-hand lane, not on the centre line: a car straddling
      // the dividing line reads as a lane violation and puts the camera
      // directly above the centre markings.
      const dl = Math.hypot(d[0], d[1]) || 1;
      const ux = d[0] / dl, uz = d[1] / dl;
      const rb = session.world.roadbed;
      const halfW = rb && rb.ready ? rb.halfWidthAt(s.x, s.y) : 4;
      const lane = Math.max(1.2, halfW * 0.45);
      const sx = s.x + uz * lane, sz = s.y - ux * lane;
      session.sim.state.position = [sx, world.groundAt(sx, sz), sz];
      session.sim.state.heading = Math.atan2(-ux, -uz);
      session.sim.state.pitch = 0; session.sim.state.roll = 0;
      session.distance = 0; session.maxSpeed = 0; session.crashes = 0; session.damage = 0;
      session.busted = false; session.wanted = 0; session.speedingTime = 0;
      session.trafficEngine.reset();
      session.policeEngine.reset();
      session.events.emit("session:restart", {});
    };

    // --- per-frame ---------------------------------------------------------
    session.update = function (dt, input) {
      if (session.paused) return session;
      const clamped = Math.max(0, Math.min(0.1, dt || 0));
      session.duration += clamped;
      session.time = (session.time + clamped * (o.timeScale || 60)) % 86400;
      world.weather.advance(clamped * (o.timeScale || 60));
      session.wetness = world.weather.surfaceWetness ? world.weather.surfaceWetness() : 0;
      session.sky.update(session.time, world.weather.state);

      // ---- fixed-timestep vehicle integration ----
      const sim = session.sim;
      sim.accumulator += clamped;
      let steps = 0;
      const inp = input || { throttle: 0, brake: 0, steer: 0 };
      const assist = sim.assists || null;
      void assist;
      while (sim.accumulator >= sim.timestep && steps < sim.maxSubsteps) {
        const gated = gateInput(session, inp);
        DA.vehicleSim.step(sim, gated);
        DA.vehicleTerrainFollow.apply(sim, world, session.follow, session.wetness, sim.timestep);
        sim.accumulator -= sim.timestep;
        steps++;
        session.stats.simSteps++;
      }
      if (steps >= sim.maxSubsteps) sim.accumulator = 0; // avoid a spiral of death
      resolveCollisions(session, solids, inp);
      trackProgress(session, clamped);
      session.speedLimit = world.speedLimitAt ? roadSpeedLimit(session, world) : null;

      // ---- world agents ----
      session.stats.trafficTicks++;
      session.trafficEngine.update(clamped, sim.state);
      session.policeEngine.update(clamped, sim.state);
      return session;
    };

    // ---- camera + render frame ----
    session.updateCamera = function (camera, dt, input) {
      const s = sim.state;
      const cam = camera;
      const speed = Math.abs(s.speed || 0);
      const fwd = [-Math.sin(s.heading), 0, -Math.cos(s.heading)];
      const groundY = s.position[1] || 0;
      switch (session.cameraMode) {
        case "hood": {
          // Driver's seat, not the bonnet: the eye has to sit BEHIND the dash
          // and the steering wheel, which the cockpit geometry places at the
          // car centre. Forward is -Z for the vehicle meshes, so "back" is +fwd.
          const back = session.spec.length * 0.12;
          const right = [-fwd[2], 0, fwd[0]];
          const seat = session.spec.width * 0.2;
          cam.position = [
            s.position[0] + fwd[0] * back + right[0] * seat,
            groundY + session.spec.height * 0.92,
            s.position[2] + fwd[2] * back + right[2] * seat,
          ];
          cam.target = [cam.position[0] - fwd[0] * 20, cam.position[1] - 1.1 + speed * 0.02, cam.position[2] - fwd[2] * 20];
          cam.fov = (66 + speed * 0.16) * Math.PI / 180;
          break;
        }
        case "close":
          cam.chase.distance = 8.4; cam.chase.height = 3.05; cam.chase.lookAhead = 7;
          cam.updateChase({ position: s.position, heading: s.heading }, dt);
          cam.fov = (60 + speed * 0.2) * Math.PI / 180;
          break;
        case "cinematic":
        case "free": {
          const ang = session.duration * 0.22 + (session.cameraMode === "free" ? (input && input.look ? input.look * 1.4 : 0) : 0);
          const r = session.cameraMode === "free" ? 9 : 16;
          cam.position = [s.position[0] + Math.sin(ang) * r, groundY + 4.2, s.position[2] + Math.cos(ang) * r];
          cam.target = [s.position[0], groundY + 1.1, s.position[2]];
          cam.fov = 55 * Math.PI / 180;
          break;
        }
        default:
          cam.chase.distance = 7.6 + Math.min(4.5, speed * 0.10);
          cam.chase.height = 3.1 + Math.min(1.4, speed * 0.02);
          cam.chase.lookAhead = 5 + Math.min(8, speed * 0.18);
          cam.updateChase({ position: [s.position[0], groundY, s.position[2]], heading: s.heading }, dt);
          cam.fov = (62 + Math.min(14, speed * 0.16)) * Math.PI / 180;
      }
      // Never let the camera sink through terrain.
      const gh = world.groundAt(cam.position[0], cam.position[2]) + 1.1;
      if (session.cameraMode !== "hood" && cam.position[1] < gh) cam.position[1] = gh;
      cam.near = session.cameraMode === "hood" ? 0.08 : 0.3;
      return cam;
    };

    session.frameState = function (camera) {
      const sky = session.sky.params();
      const light = DA.renderShaders3D.lightingFromSky(sky, world.weather.state);
      const fog = DA.renderShaders3D.fogRange(o.viewDistance, world.weather.state);
      const s = sim.state;
      const vehicles = [vehicleRenderState(session, s, session.spec, true)].concat(session.trafficFrames());
      return {
        dt: 0,
        time: session.duration,
        weather: world.weather.state,
        wetness: session.wetness,
        waterLevel: world.waterLevel,
        sky: sky,
        light: light,
        fog: { color: sky.horizon, near: fog.near, far: fog.far, density: fog.density },
        camera: camera,
        cameraMode: session.cameraMode,
        player: vehicles[0],
        vehicles: vehicles,
        cockpit: session.cockpitState(),
        session: session,
      };
    };

    session.trafficFrames = function () {
      const out = [];
      for (const car of session.traffic) out.push(vehicleRenderState(session, car, car.spec || trafficSpec(car.class), false));
      for (const cop of session.police) {
        const rec = vehicleRenderState(session, cop, cop.spec || trafficSpec("police"), false);
        rec.police = true;
        out.push(rec);
      }
      return out;
    };

    session.cockpitState = function () {
      return DA.cockpit ? DA.cockpit.mapCockpitInstruments({
        speedMps: sim.state.speed,
        rpm: sim.state.rpm,
        gear: sim.state.gear,
        redlineRpm: sim.params.redlineRpm || 6500,
        brake: sim.state.brake,
        maxSpeedMph: (session.spec.topSpeedKmh || 200) * 0.621371,
      }) : null;
    };

    session.hudInput = function () {
      const s = sim.state;
      return {
        speed: s.speed,
        speedKmh: Math.abs(s.speed) * 3.6,
        rpm: s.rpm,
        gear: s.gear,
        fuel: Math.max(0, 100 - session.fuelUsed),
        timeLabel: DA.ui_hud.formatTime ? DA.ui_hud.formatTime(session.time) : formatClock(session.time),
        temperature: session.sim.thermal ? (session.sim.thermal.engine && session.sim.thermal.engine.temperature) || 90 : 90,
        damage: session.damage,
        wanted: session.wanted,
        weather: world.weather.state,
        distance: session.distance,
        speedLimit: session.speedLimit,
      };
    };

    session.mapData = function () {
      return {
        player: { x: sim.state.position[0], z: sim.state.position[2], heading: sim.state.heading },
        traffic: session.traffic,
        police: session.police,
        segments: world.nearSegments(sim.state.position[0], sim.state.position[2], 1),
        waterLevel: world.waterLevel,
      };
    };

    return session;
  }

  function roadSpeedLimit(session, world) {
    const s = session.sim.state;
    const near = world.nearestSegment(s.position[0], s.position[2]);
    if (!near || near.distance > 20) return null;
    const limitKmh = near.seg.speedLimit || 55;
    return limitKmh * 1000 / 3600;
  }

  // Keep the driver honest: no throttle while busted, limiter in the menu.
  function gateInput(session, inp) {
    if (session.busted) return { throttle: 0, brake: 0.6, steer: 0 };
    const t = Math.max(0, Math.min(1, inp.throttle || 0));
    const b = Math.max(0, Math.min(1, inp.brake || 0));
    const st = Math.max(-1, Math.min(1, inp.steer || 0));
    return { throttle: t, brake: b, steer: st, handbrake: inp.handbrake ? 1 : 0, reverse: inp.reverse ? 1 : 0 };
  }

  function trackProgress(session, dt) {
    const s = session.sim.state;
    const prevX = session._px === undefined ? s.position[0] : session._px;
    const prevZ = session._pz === undefined ? s.position[2] : session._pz;
    const step = Math.hypot(s.position[0] - prevX, s.position[2] - prevZ);
    session._px = s.position[0]; session._pz = s.position[2];
    session.distance += step;
    const kmh = Math.abs(s.speed) * 3.6;
    if (kmh > session.topSpeedKmh) { session.topSpeedKmh = kmh; session.maxSpeed = Math.abs(s.speed); }
    session.fuelUsed += (Math.abs(kmh) * 0.00004 + (s.throttle || 0) * 0.0008) * dt * 60;
    if (session.speedLimit && kmh / 3.6 > session.speedLimit * 1.1) session.speedingTime += dt;
    else session.speedingTime = Math.max(0, session.speedingTime - dt * 0.5);
    const surface = s.surface || session.world.surfaceAt(s.position[0], s.position[2]);
    if (surface !== "asphalt" && Math.abs(s.speed) > 2) session.offRoadTime += dt;
  }

  // Circular-proximity crash response against buildings/trees, routed through
  // DA.vehicleCollision so damage accumulation and friction loss stay honest.
  function resolveCollisions(session, solids, inp) {
    const s = session.sim.state;
    if (!solids) return;
    session.stats.collideChecks++;
    const r = (session.spec.width || 1.9) * 0.55;
    const list = solids.near(s.position[0], s.position[2]);
    for (const solid of list) {
      const dx = s.position[0] - solid.x, dz = s.position[2] - solid.z;
      const min = r + solid.radius;
      const d = Math.hypot(dx, dz);
      if (d >= min || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d;
      const impact = Math.abs(s.speed);
      s.position[0] = solid.x + nx * min;
      s.position[2] = solid.z + nz * min;
      const restitution = solid.kind === "building" ? 0.35 : 0.15;
      s.speed = Math.max(0, s.speed * (1 - restitution) - impact * 0.1);
      DA.vehicleCollision.accumulateDamage(session.sim.collision, impact);
      session.damage = Math.min(1, session.damage + impact * 0.0016 * (solid.kind === "building" ? 1.6 : 0.6));
      session.crashes++;
      session.collisions.push({ x: s.position[0], z: s.position[2], speed: impact, kind: solid.kind, t: session.duration });
      if (session.collisions.length > 24) session.collisions.shift();
      session.events.emit("vehicle:crash", { speed: impact, kind: solid.kind, damage: session.damage });
      if (inp && inp.throttle) { /* driver keeps control; no input lockout */ }
      return;
    }
  }

  // ------------------------------------------------------------- vehicles ----
  function vehicleSpec(id) {
    const car = DA.vehicle_catalog.getVehicle(id);
    if (!car) return null;
    const sp = car.specs;
    const val = (k, d) => (sp[k] ? sp[k].value : d);
    const mass = val("mass", 1500);
    const length = val("length", 4.6);
    const width = val("width", 1.9);
    const powerKw = val("powerKw", 140);
    return {
      id: car.id, name: car.name, category: car.category,
      mass: mass, length: length, width: width,
      height: val("height", car.category === "truck" || car.category === "suv" ? 1.78 : 1.42),
      wheelbase: length * 0.6, trackWidth: width * 0.86,
      powerKw: powerKw, topSpeedKmh: val("topSpeedKmh", 200),
      drivetrain: val("drivetrain", "fwd"), fuelCapacityL: val("fuelCapacityL", 55),
      color: colorFor(car.category),
    };
  }

  function colorFor(category) {
    const palette = {
      compact: [0.78, 0.8, 0.84], sedan: [0.2, 0.28, 0.42], suv: [0.12, 0.35, 0.24],
      truck: [0.55, 0.16, 0.14], sports: [0.86, 0.68, 0.08], electric: [0.3, 0.62, 0.72],
      van: [0.7, 0.7, 0.72], motorcycle: [0.1, 0.1, 0.12],
    };
    return palette[category] || [0.6, 0.62, 0.66];
  }

  // Build the crank torque curve from the catalogue figures. The catalog gives
  // peak power, not torque, so torque is derived from P = T·ω at the peak-power
  // point and shaped with a naturally aspirated fall-off — otherwise every car
  // would inherit the engine module's default 300 N·m curve and a 90 kW compact
  // would out-accelerate a 220 kW sport car.
  function torqueCurveFor(spec, redline) {
    const powerW = Math.max(30e3, (spec.powerKw || 140) * 1000);
    const rpmPeakPower = Math.round(redline * 0.78 / 100) * 100;
    const peakTorqueRpm = Math.round(redline * 0.52 / 100) * 100;
    const torqueAtPeakPower = (powerW * 60) / (2 * Math.PI * rpmPeakPower);
    const peakTorque = torqueAtPeakPower * 1.14;
    const rpmBelow = Math.max(700, peakTorqueRpm - 1400);
    return [
      [rpmBelow, peakTorque * 0.74],
      [peakTorqueRpm, peakTorque],
      [Math.round((peakTorqueRpm + rpmPeakPower) / 200) * 200, torqueAtPeakPower * 1.03],
      [rpmPeakPower, torqueAtPeakPower],
      [redline - 400, torqueAtPeakPower * 0.93],
      [redline, torqueAtPeakPower * 0.86],
    ];
  }

  function simParams(spec) {
    const frontal = Math.max(1.4, (spec.width || 1.9) * (spec.height || 1.45) * 0.82);
    const powerW = Math.max(40, (spec.powerKw || 140) * 1000);
    const vTop = Math.max(25, ((spec.topSpeedKmh || spec.topSpeed || 190) ) / 3.6);
    const cdA = (2 * powerW) / (1.225 * vTop * vTop * vTop);
    return {
      mass: spec.mass, length: spec.length, width: spec.width, height: spec.height,
      wheelbase: spec.wheelbase, trackWidth: spec.trackWidth,
      enginePower: spec.powerKw,
      engineTorque: Math.round(torqueCurveFor(spec, spec.category === "sports" ? 7600 : 6500)[1][1]),
      torqueCurve: torqueCurveFor(spec, spec.category === "sports" ? 7600 : 6500),
      tireRadius: 0.34, wheelRadius: 0.34,
      frontalArea: frontal,
      // Aerodynamic loading is solved from the published top speed rather than
      // guessed: at terminal velocity peak power equals drag power
      // (P = ½·rho·CdA·v³), which makes the catalogue spec sheet and the
      // simulation agree instead of fighting each other.
      dragCoefficient: DA.math.util.clamp(cdA / frontal, 0.2, 0.62),
      rollingResistance: 0.013,
      maxSteerAngle: spec.category === "truck" ? 0.42 : 0.5,
      transmission: "automatic",
      type: "automatic",
      gearRatios: spec.category === "truck" ? [3.6, 2.36, 1.61, 1.0, 0.72, 0.54] : [3.35, 2.0, 1.4, 1.0, 0.78, 0.62],
      finalDrive: spec.category === "truck" ? 3.9 : 3.4,
      clutchEngagement: 6,
      shiftUpRpm: spec.category === "sports" ? 6800 : 5600,
      shiftDownRpm: 2400,
      redlineRpm: spec.category === "sports" ? 7600 : 6500,
      cabin: 0.46,
    };
  }

  function trafficSpec(cls) {
    const base = { length: 4.6, width: 1.86, height: 1.45, wheelbase: 2.8, wheelRadius: 0.34 };
    if (cls === "truck") return Object.assign({}, base, { length: 6.4, width: 2.4, height: 2.4, wheelRadius: 0.5 });
    if (cls === "police") return Object.assign({}, base, { length: 4.95, width: 1.95, height: 1.5 });
    if (cls === "compact") return Object.assign({}, base, { length: 4.1, width: 1.76, height: 1.44 });
    return base;
  }

  function pickStartNode(world) {
    const nodes = world.graph.nodes;
    let best = null, bestScore = -Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x, n.y);
      if (d > 1400) continue;
      const classes = n.classes || [];
      const rank = classes.indexOf("interstate") >= 0 ? 3 : classes.indexOf("highway") >= 0 ? 2 : classes.indexOf("arterial") >= 0 ? 1 : 0;
      const score = rank * 1000 - d;
      if (score > bestScore) { bestScore = score; best = n; }
    }
    return best || nodes[Math.floor(nodes.length / 2)];
  }

  function nodeExitDirection(world, node) {
    const links = world.adj.get(node.id) || [];
    for (const link of links) {
      const other = world.graph.nodes[link.to];
      if (!other) continue;
      const dx = other.x - node.x, dz = other.y - node.y;
      const len = Math.hypot(dx, dz) || 1;
      return [dx / len, dz / len];
    }
    return [0, -1];
  }

  // ------------------------------------------------------- local traffic -----
  // Cars, vans and trucks routed on the graph near the player. Uses the tested
  // lane geometry helpers and the LOD policy for update rates.
  function createLocalTraffic(session, o) {
    const world = session.world;
    const engine = {
      cars: session.traffic,
      tick: 0,
      budget: DA.traffic_lod ? DA.traffic_lod.DEFAULTS : null,
      reset() { session.traffic.length = 0; },
      update: null,
    };

    function spawnNear(px, pz) {
      const segs = world.nearSegments(px, pz, 1);
      if (!segs.length) return null;
      for (let attempt = 0; attempt < 12; attempt++) {
        const seg = segs[Math.floor(session.rng.next() % segs.length)];
        const t = session.rng.nextFloat();
        const x = seg.from.x + (seg.to.x - seg.from.x) * t;
        const z = seg.from.y + (seg.to.y - seg.from.y) * t;
        if (Math.hypot(x - px, z - pz) < 70) continue;      // never on top of the player
        if (Math.hypot(x - px, z - pz) > o.trafficRadius) continue;
        const lane = session.rng.next() % 2 === 0 ? 1 : -1;
        const dir = lane > 0 ? 1 : -1;
        const dx = seg.to.x - seg.from.x, dz = seg.to.y - seg.from.y;
        const len = Math.hypot(dx, dz) || 1;
        const ux = (dx / len) * dir, uz = (dz / len) * dir;
        const halfW = (world.roadbed.ready ? world.roadbed.halfWidthAt(x, z) : seg.width / 2) * 0.62;
        const kind = session.rng.chance(0.12) ? "truck" : session.rng.chance(0.25) ? "compact" : "sedan";
        const limitKmh = seg.speedLimit || 60;
        const car = {
          id: session.rng.next(),
          seg, t, dir,
          lane,
          position: [x - (-uz) * halfW * lane, world.groundAt(x, z), z - ux * halfW * lane * 0 + (ux * 0)],
          heading: 0,
          renderYaw: Math.atan2(-ux, -uz),
          speed: Math.max(4, Math.min(limitKmh / 3.6, 22)) * (0.75 + session.rng.nextFloat() * 0.4),
          class: kind,
          spec: trafficSpec(kind),
          color: kind === "truck" ? [0.75, 0.76, 0.78] : [0.2 + session.rng.nextFloat() * 0.6, 0.2 + session.rng.nextFloat() * 0.55, 0.25 + session.rng.nextFloat() * 0.55],
          wheelAngle: 0,
          brake: 0,
          life: 0,
        };
        // Correct lateral placement: perpendicular of (ux,uz) is (-uz,ux).
        car.position[0] = x + (-uz) * halfW * lane;
        car.position[2] = z + ux * halfW * lane;
        return car;
      }
      return null;
    }

    function advance(car, dt, px, pz) {
      const seg = car.seg;
      const dx = seg.to.x - seg.from.x, dz = seg.to.y - seg.from.y;
      const len = Math.hypot(dx, dz) || 1;
      const ux = (dx / len) * car.dir, uz = (dz / len) * car.dir;
      car.t += (car.speed * dt) / len;
      // Simple car-following: slow down if another vehicle is close ahead.
      for (const other of session.traffic) {
        if (other === car) continue;
        const ddx = other.position[0] - car.position[0], ddz = other.position[2] - car.position[2];
        const proj = ddx * ux + ddz * uz;
        const dist = Math.hypot(ddx, ddz);
        if (proj > 0 && dist < 14) { car.brake = 1; car.speed = Math.max(2, car.speed * (1 - dt * 2.2)); }
        else car.brake = 0;
      }
      let atEnd = car.dir > 0 ? car.t >= 1 : car.t <= 0;
      if (atEnd) {
        const nodeId = car.dir > 0 ? seg.to.id : seg.from.id;
        const links = world.adj.get(nodeId) || [];
        // Continue straight-ish: prefer the link whose direction is closest.
        let pick = null, bestDot = -2;
        for (const link of links) {
          if (link.seg === seg) continue;
          const other = link.seg.to, cur = link.seg.from;
          const ax = other.x - cur.x, az = other.y - cur.y;
          const al = Math.hypot(ax, az) || 1;
          const dot = (ax / al) * ux + (az / al) * uz;
          const forward = link.to === (car.dir > 0 ? seg.to.id : seg.from.id);
          if (forward && dot > bestDot) { bestDot = dot; pick = link; }
        }
        if (!pick && links.length) pick = links[Math.floor(session.rng.next() % links.length)];
        if (!pick) return false;
        car.seg = pick.seg;
        car.dir = pick.seg.from.id === nodeId ? 1 : -1;
        car.t = car.dir > 0 ? 0 : 1;
        if (car.lane > 0 && car.dir < 0) car.lane = 1;
      }
      const s = car.seg;
      const bx = s.from.x + (s.to.x - s.from.x) * car.t;
      const bz = s.from.y + (s.to.y - s.from.y) * car.t;
      const sdx = s.to.x - s.from.x, sdz = s.to.y - s.from.y;
      const slen = Math.hypot(sdx, sdz) || 1;
      const nux = (sdx / slen) * car.dir, nuz = (sdz / slen) * car.dir;
      const halfW = (world.roadbed.ready ? world.roadbed.halfWidthAt(bx, bz) : s.width / 2) * 0.62;
      car.position[0] = bx + (-nuz) * halfW * car.lane;
      car.position[2] = bz + nux * halfW * car.lane;
      car.position[1] = world.groundAt(car.position[0], car.position[2]);
      car.renderYaw = Math.atan2(-nux, -nuz);
      car.heading = car.renderYaw;
      car.wheelAngle += (car.speed * dt) / (car.spec.wheelRadius || 0.34);
      car.life += dt;
      return Math.hypot(car.position[0] - px, car.position[2] - pz) < o.trafficRadius * 1.6;
    }

    engine.update = function (dt, state) {
      const px = state.position[0], pz = state.position[2];
      engine.tick += dt;
      // Maintain population near the player, a few spawns per frame.
      let guard = 0;
      while (session.traffic.length < o.trafficCount && guard++ < 3) {
        const car = spawnNear(px, pz);
        if (car) session.traffic.push(car); else break;
      }
      // Cull and advance. LOD: distant cars advance at a reduced rate.
      for (let i = session.traffic.length - 1; i >= 0; i--) {
        const car = session.traffic[i];
        const dist = Math.hypot(car.position[0] - px, car.position[2] - pz);
        if (dist > o.trafficRadius * 1.6 || !isFinite(car.position[0])) { session.traffic.splice(i, 1); continue; }
        const rate = DA.traffic_lod ? DA.traffic_lod.updateRateForDistance(dist) : 1;
        const keep = advance(car, dt * (typeof rate === "number" ? Math.max(0.25, rate) : 1), px, pz);
        if (!keep) session.traffic.splice(i, 1);
      }
      return session.traffic.length;
    };
    return engine;
  }

  // ---------------------------------------------------------------- police ---
  // Patrol along the graph; escalate to pursuit on speeding/wanted level, using
  // the tested pursuit policy for the decision state machine.
  function createPolice(session, o) {
    const world = session.world;
    const engine = {
      reset() { session.police.length = 0; session.wanted = 0; },
      update(dt, state) {
        const px = state.position[0], pz = state.position[2];
        const kmh = Math.abs(state.speed) * 3.6;
        const limit = session.speedLimit ? session.speedLimit * 3.6 : 100;
        // Wanted level from sustained speeding / crashes (task 5.2.2.1).
        const speedingSeverity = Math.max(0, kmh - limit * 1.15) / 40;
        if (session.speedingTime > 3.5 && speedingSeverity > 0.2) session.wanted = Math.min(3, Math.max(1, Math.ceil(speedingSeverity * 1.8)));
        else if (session.speedingTime < 0.5 && session.wanted > 0 && session.crashes === 0) session.wanted = Math.max(0, session.wanted - (dt > 5 ? 1 : 0));
        if (session.crashes > 3) session.wanted = Math.max(2, session.wanted);

        // Keep the patrol population near the player when wanted.
        const want = session.wanted > 0 ? Math.min(6, o.policeCount + session.wanted) : Math.max(1, Math.round(o.policeCount * 0.6));
        while (session.police.length < want && session.police.length < 8) {
          const cop = spawnCop(px, pz, session.wanted > 0);
          if (!cop) break;
          session.police.push(cop);
        }

        for (let i = session.police.length - 1; i >= 0; i--) {
          const cop = session.police[i];
          const dist = Math.hypot(cop.position[0] - px, cop.position[2] - pz);
          if (dist > o.trafficRadius * 2.2) { session.police.splice(i, 1); continue; }
          const pursuing = session.wanted > 0 && dist < o.trafficRadius;
          const target = pursuing ? [px, pz] : patrolTarget(cop, world, session);
          const dx = target[0] - cop.position[0], dz = target[1] - cop.position[2];
          const len = Math.hypot(dx, dz) || 1;
          cop.renderYaw = Math.atan2(-dx / len, -dz / len);
          cop.heading = cop.renderYaw;
          const maxSpeed = (pursuing ? 46 : 24) * Math.min(1, 0.4 + dt * 2);
          cop.speed += ((pursuing ? maxSpeed : Math.min(maxSpeed, cop.speed + 6 * dt)) - cop.speed) * Math.min(1, dt * 1.6);
          cop.position[0] += (dx / len) * cop.speed * dt;
          cop.position[2] += (dz / len) * cop.speed * dt;
          cop.position[1] = world.groundAt(cop.position[0], cop.position[2]);
          cop.wheelAngle += (cop.speed * dt) / 0.34;
          cop.siren = pursuing;
          // Busted: a cop within reach while the player is stopped (5.2.2.1).
          if (pursuing && dist < 8 && Math.abs(state.speed) < 1.5) {
            session.busted = true;
            session.wanted = 0;
            session.events.emit("police:busted", { distance: dist });
          }
        }
        return session.police.length;
      },
    };

    function spawnCop(px, pz, closeIn) {
      const nodes = world.graph.nodes;
      const radius = closeIn ? 180 : 520;
      for (let attempt = 0; attempt < 24; attempt++) {
        const n = nodes[Math.floor(session.rng.next() % nodes.length)];
        const d = Math.hypot(n.x - px, n.y - pz);
        if (d < radius * 0.4 || d > radius) continue;
        const cop = {
          id: session.rng.next(),
          position: [n.x, world.groundAt(n.x, n.y), n.y],
          heading: 0, renderYaw: 0,
          speed: 18, wheelAngle: 0,
          spec: trafficSpec("police"),
          color: [0.93, 0.94, 0.96],
          police: true, siren: false,
          patrolNode: n.id,
        };
        return cop;
      }
      return null;
    }

    function patrolTarget(cop, world, sess) {
      const links = world.adj.get(cop.patrolNode) || [];
      if (!links.length) return [cop.position[0] + 40, cop.position[2] + 40];
      if (!cop._next || sess.duration - (cop._nextAt || 0) > 12) {
        const link = links[Math.floor(session.rng.next() % links.length)];
        const other = world.graph.nodes[link.to];
        cop._next = [other.x, other.y];
        cop.patrolNode = link.to;
        cop._nextAt = sess.duration;
      }
      return cop._next;
    }

    return engine;
  }

  // ----------------------------------------------------- render adapters -----
  function vehicleRenderState(session, rec, spec, isPlayer) {
    const s = rec;
    return {
      position: s.position,
      heading: s.heading,
      renderYaw: s.renderYaw !== undefined ? s.renderYaw : s.heading,
      speed: s.speed || 0,
      brake: s.brake || 0,
      reverse: s.reverse || 0,
      steerAngle: isPlayer ? (session.sim.state.steerAngle || 0) : 0,
      wheelAngle: isPlayer ? (session.sim.state.wheelAngle || 0) : (s.wheelAngle || 0),
      pitch: isPlayer ? (session.sim.state.pitch || 0) : 0,
      roll: isPlayer ? (session.sim.state.roll || 0) : 0,
      groundY: s.position[1],
      spec: spec || trafficSpec("sedan"),
      color: isPlayer ? (session.spec.color || [0.72, 0.75, 0.8]) : (s.color || [0.6, 0.62, 0.66]),
      police: !!s.police,
      player: isPlayer,
    };
  }

  return { create, buildWorld, vehicleSpec, simParams, trafficSpec, projectT, DEFAULTS, CAMERAS };
})();
