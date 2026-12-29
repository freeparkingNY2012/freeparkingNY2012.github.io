// Drive America — streaming 3D world renderer (tasks 3.3.x, 3.4.x, 7.1, 7.2).
// Owns the GPU representation of the procedural world: terrain patches, road
// ribbons with crown and lane markings, and roadside/vegetation props, bucketed
// per world chunk, uploaded lazily as the camera moves, culled per chunk against
// the view frustum, and evicted when out of range. All geometry comes from the
// deterministic world modules, so two runs of the same seed draw identically.
DA.renderWorld3D = (function () {
  "use strict";

  const DEFAULTS = {
    chunkSize: 256,     // world metres per streamed chunk
    radius: 4,          // chunks loaded around the camera (view = radius * 256 m)
    unloadMargin: 1,    // extra ring kept before eviction
    cells: 16,          // terrain grid cells per chunk
    treeLimit: 220,     // max props per chunk from vegetation
    buildingLimit: 90,
    propLimit: 140,
  };

  const G = () => DA.renderGeo3D;
  const B = () => DA.renderBuffer;

  function chunkKey(cx, cy) { return cx + "," + cy; }

  // Bucket road segments into chunks once; the renderer then only touches the
  // buckets it needs (task 7.1.2.1 - spatial partition instead of full scans).
  function indexSegments(segments, size) {
    const map = new Map();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      const x0 = Math.min(s.from.x, s.to.x), x1 = Math.max(s.from.x, s.to.x);
      const y0 = Math.min(s.from.y, s.to.y), y1 = Math.max(s.from.y, s.to.y);
      const cx0 = Math.floor(x0 / size), cx1 = Math.floor(x1 / size);
      const cy0 = Math.floor(y0 / size), cy1 = Math.floor(y1 / size);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cy = cy0; cy <= cy1; cy++) {
          const k = chunkKey(cx, cy);
          let list = map.get(k);
          if (!list) { list = []; map.set(k, list); }
          list.push(s);
        }
      }
    }
    return map;
  }

  function create(gl, world, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const geo = G();
    const buf = B();
    const size = o.chunkSize;
    const terrain = world.terrain;
    const roadbed = world.roadbed;
    const classifier = world.classifier || null;
    const segmentIndex = indexSegments(world.geometry ? world.geometry.segments : world.segments || [], size);

    const chunks = new Map();
    let waterMesh = null;
    // Shared unit geometries for instanced props (built once per context).
    const bases = {};
    function base(name) {
      if (bases[name]) return bases[name];
      const white = [1, 1, 1];
      let g;
      if (name === "building") {
        // Unit box with its origin at the bottom centre: non-uniform scale
        // gives the real footprint and storey count.
        g = buf.emptyGeo("building");
        geo.append(g, geo.box(1, 1, 1, white), { y: 0.5 });
        geo.append(g, geo.box(1.06, 0.22, 1.06, [0.35, 0.36, 0.4]), { y: 1.0 });
      } else if (name === "pine") {
        g = geo.pineTree(8, white);
      } else if (name === "tree") {
        g = geo.roundTree(6, white);
      } else if (name === "pole") {
        g = geo.streetPole(7.4);
      } else if (name === "pylon") {
        g = geo.streetPole(10.5);
      } else if (name === "sign") {
        g = geo.signBoard("guide", 1.9, 1.1, white);
      } else if (name === "speed") {
        g = geo.signBoard("regulatory", 0.9, 1.2, white);
      } else {
        g = geo.box(1, 1, 1, white);
      }
      bases[name] = buf.pack(g);
      return bases[name];
    }
    function instLayer(name, instances) {
      if (!instances.length) return null;
      return buf.uploadInstanced(gl, base(name), instances.array(), {});
    }
    let lastBuildMs = 0, builds = 0;
    const waterLevel = roadbed && roadbed.waterLevel ? roadbed.waterLevel : 95;

    // ---------- surface colouring ----------
    function groundColor(x, y, z, normal) {
      const c = geo.COLORS;
      if (roadbed && roadbed.ready) {
        const d = roadbed.distanceAt(x, z);
        const hw = isFinite(d) ? roadbed.halfWidthAt(x, z) : 0;
        if (isFinite(d) && d <= hw) return c.asphalt; // paved core on the terrain mesh
        if (isFinite(d) && d <= hw + 2.6) return c.shoulder; // verges
      }
      const slope = normal ? 1 - DA.math.util.clamp(normal[1], 0, 1) : 0;
      const h = y;
      if (classifier) {
        const cls = classifier.classify(x, z);
        if (cls && cls.color) {
          const tint = cls.color;
          if (typeof tint === "string" && tint.charAt(0) === "#") {
            const r = parseInt(tint.substr(1, 2), 16) / 255;
            const g = parseInt(tint.substr(3, 2), 16) / 255;
            const b = parseInt(tint.substr(5, 2), 16) / 255;
            return mixGrey([r, g, b], slope * 0.5);
          }
          if (Array.isArray(tint)) return mixGrey(tint, slope * 0.5);
        }
      }
      // Height/slope driven natural palette.
      if (h > 210) return mixGrey(c.rock, slope);
      if (h > 186) return mixGrey(c.dirt, slope * 0.6);
      if (h < 46) return c.sand;
      const dry = DA.math.util.clamp((h - 120) / 90, 0, 1);
      return mixGrey(DA.math.util.lerp ? lerp3(c.grass, c.grassDry, dry) : c.grass, slope * 0.7);
    }

    function mixGrey(c, k) {
      const kk = DA.math.util.clamp(k, 0, 1);
      return [c[0] * (1 - kk * 0.55) + 0.34 * kk * 0.55, c[1] * (1 - kk * 0.5) + 0.31 * kk * 0.5, c[2] * (1 - kk * 0.45) + 0.29 * kk * 0.45];
    }

    function lerp3(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }

    // ---------- chunk geometry build ----------
    function buildChunk(cx, cy) {
      const x0 = cx * size, z0 = cy * size;
      const terrainGeo = buf.emptyGeo("terrain");
      const roadGeo = buf.emptyGeo("roads");
      const markGeo = buf.emptyGeo("markings");
      const propGeo = buf.emptyGeo("props");

      // --- terrain patch (flattened into the roadbed) ---
      const patch = geo.terrainPatch(
        (x, z) => roadbed && roadbed.ready ? roadbed.heightAt(x, z) : terrain.heightAt(x, z),
        (x, y, z, n) => groundColor(x, y, z, n),
        x0, z0, size, o.cells
      );
      geo.append(terrainGeo, patch, null);

      // --- roads + markings ---
      const segs = segmentIndex.get(chunkKey(cx, cy)) || [];
      const c = geo.COLORS;
      let wet = world.wetness || 0;
      const asphalt = lerp3(c.asphalt, c.asphaltWet, wet);
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        // Every road vertex is sampled from the finished roadbed, so ribbons,
        // markings and the terrain mesh share one surface and no road ever
        // floats above a valley it crosses.
        const elev = (x, z) => (roadbed && roadbed.ready ? roadbed.profileHeightAt(x, z) : (s.elevation || 0));
        const midX = (s.from.x + s.to.x) / 2, midZ = (s.from.y + s.to.y) / 2;
        const halfW = (roadbed && roadbed.ready ? roadbed.halfWidthAt(midX, midZ) : (s.width || 8) / 2);
        geo.append(roadGeo, geo.roadRibbon(s.from, s.to, halfW, 0, 0, asphalt, {
          crown: 0.14, taper: 0.9, shoulderColor: c.shoulder, elevAt: elev,
        }), null);
        // Lane markings: dashed centre line(s) on multi-lane roads, solid edges.
        // Junction mouths stay clear: 14 m of inset on through roads, less on
        // the small streets that actually terminate at the node.
        const inset = Math.min(14, Math.max(4, halfW * 1.6));
        if (s.lanes > 1) {
          geo.append(markGeo, geo.markingStrip(s.from, s.to, 0, 0.24, 0, c.paintYellow, 3.0, 4.4,
            { elevAt: (x, z) => elev(x, z) + 0.06, inset: inset }), null);
        }
        geo.append(markGeo, geo.markingStrip(s.from, s.to, -halfW * 0.86, 0.22, 0, c.paintWhite, 1e6, 0,
          { elevAt: (x, z) => elev(x, z) + 0.05, inset: inset * 0.7 }), null);
        geo.append(markGeo, geo.markingStrip(s.from, s.to, halfW * 0.86, 0.22, 0, c.paintWhite, 1e6, 0,
          { elevAt: (x, z) => elev(x, z) + 0.05, inset: inset * 0.7 }), null);
      }

      // --- props: instanced buildings, foliage and roadside furniture -------
      // Placement records come from the session's cached prop layer, so the
      // physics solids and the GPU instances are guaranteed to agree.
      const buildings = buf.instanceWriter();
      const pines = buf.instanceWriter();
      const trees = buf.instanceWriter();
      const poles = buf.instanceWriter();
      const pylons = buf.instanceWriter();
      const signs = buf.instanceWriter();
      const props = world.chunkProps ? world.chunkProps(cx, cy) : null;
      // Buildings and furniture sit on the finished ground (roadbed-blended),
      // while the road ribbon only needs the design profile.
      const ground = (x, y) => (world.groundAt ? world.groundAt(x, y) : terrain.heightAt(x, y));

      if (props) {
        let n = 0;
        for (const b of props.buildings) {
          if (n >= o.buildingLimit) break;
          const tone = geo.BUILDING_TONES[Math.abs(Math.round(b.x * 3.1 + b.y * 1.7)) % geo.BUILDING_TONES.length];
          const h = Math.max(3, b.height);
          buildings.push(b.x, ground(b.x, b.y) - 0.35, b.y, b.rotation, b.width, h, b.depth, 1, tone[0], tone[1], tone[2]);
          n++;
        }
        n = 0;
        for (const t of props.trees) {
          if (n >= o.treeLimit) break;
          const shade = 0.7 + ((t.rotation || 0) % 1) * 0.55;
          const tint = t.conifer ? [0.55 * shade, shade, 0.6 * shade] : [shade, 0.92 * shade, 0.5 * shade];
          const w = (t.conifer ? 0.5 : 0.95) * t.scale;
          const h = (t.conifer ? 1.05 : 1.0) * t.scale;
          (t.conifer ? pines : trees).push(t.x, t.ground - 0.2, t.y, t.rotation, w, h, w, 2, tint[0], tint[1], tint[2]);
          n++;
        }
        n = 0;
        for (const f of props.furniture) {
          if (n >= o.propLimit) break;
          const y = ground(f.x, f.y) - 0.08;
          if (f.kind === "sign") {
            const isSpeed = !!f.speedLimit;
            signs.push(f.x, y, f.y, f.rotation, 1, 1, 1, 4,
              isSpeed ? 1 : 0.42, isSpeed ? 1 : 0.62, isSpeed ? 1 : 0.35);
          } else if (f.height > 9) {
            pylons.push(f.x, y, f.y, f.rotation, f.scale, f.height / 10.5, f.scale, 3, 0.75, 0.76, 0.8);
          } else {
            poles.push(f.x, y, f.y, f.rotation, f.scale, f.height / 7.4, f.scale, 3, 0.88, 0.9, 0.94);
          }
          n++;
        }
      }

      const propInst = {
        building: instLayer("building", buildings),
        pine: instLayer("pine", pines),
        tree: instLayer("tree", trees),
        pole: instLayer("pole", poles),
        pylon: instLayer("pylon", pylons),
        sign: instLayer("sign", signs),
      };
      const instCount = buildings.length + pines.length + trees.length + poles.length + pylons.length + signs.length;
      return {
        cx, cy, key: chunkKey(cx, cy),
        terrain: buf.upload(gl, buf.pack(terrainGeo)),
        roads: roadGeo.indices.length ? buf.upload(gl, buf.pack(roadGeo)) : null,
        markings: markGeo.indices.length ? buf.upload(gl, buf.pack(markGeo)) : null,
        props: null,
        propInst,
        bbox: mergeBbox([terrainGeo, roadGeo]),
        stats: {
          terrainVerts: terrainGeo.vertices.length / 11,
          roadTris: roadGeo.indices.length / 3,
          instances: instCount,
        },
      };
    }

    function mergeBbox(geos) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const g of geos) {
        if (g.min[0] === Infinity) continue;
        for (let i = 0; i < 3; i++) {
          if (g.min[i] < min[i]) min[i] = g.min[i];
          if (g.max[i] > max[i]) max[i] = g.max[i];
        }
      }
      if (min[0] === Infinity) return { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], radius: 0 };
      const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
      return { min, max, center, radius: 0.5 * Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) };
    }

    function disposeChunk(ch) {
      if (!ch) return;
      if (ch.terrain) ch.terrain.dispose();
      if (ch.roads) ch.roads.dispose();
      if (ch.markings) ch.markings.dispose();
      if (ch.props) ch.props.dispose();
      if (ch.propInst) {
        for (const k of Object.keys(ch.propInst)) if (ch.propInst[k]) ch.propInst[k].dispose();
      }
    }

    // ---------- streaming ----------
    function update(camPos, budgetMs) {
      const t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      const radius = o.radius;
      const cx = Math.floor(camPos[0] / size), cy = Math.floor(camPos[2] / size);
      let uploaded = 0, pending = 0;
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
          const key = chunkKey(cx + dx, cy + dy);
          if (chunks.has(key)) { chunks.get(key)._alive = true; continue; }
          pending++;
          const budget = budgetMs === undefined ? 8 : budgetMs;
          if (performance.now() - t0 > budget) continue;
          const ch = buildChunk(cx + dx, cy + dy);
          ch._alive = true;
          chunks.set(key, ch);
          uploaded++; builds++;
        }
      }
      // Evict chunks outside the kept ring.
      const keep = radius + o.unloadMargin;
      for (const [key, ch] of chunks) {
        if (!ch._alive && Math.max(Math.abs(ch.cx - cx), Math.abs(ch.cy - cy)) > keep) {
          disposeChunk(ch);
          chunks.delete(key);
        }
        ch._alive = false;
      }
      lastBuildMs = performance.now() - t0;
      return { uploaded, pending, resident: chunks.size, buildMs: lastBuildMs };
    }

    // ---------- drawing ----------
    function draw(program, view, stats) {
      const U = view.U;
      const planes = view.planes;
      propBatches.length = 0;
      gl.useProgram(program);
      U.mat4("uViewProj", view.viewProj);
      U.vec3("uCamPos", view.camPos);
      U.vec3("uSunDir", view.light.sunDir);
      U.vec3("uSunColor", view.light.sunColor);
      U.vec3("uSkyAmbient", view.light.skyAmbient);
      U.vec3("uGroundAmbient", view.light.groundAmbient);
      U.vec3("uFogColor", view.fog.color);
      U.f("uFogRange", 0); // replaced below (vec2)
      U.vec2("uFogRange", [view.fog.near, view.fog.far]);
      U.f("uFogDensity", view.fog.density);
      U.f("uWet", world.wetness || 0);
      U.f("uNight", view.light.night);
      U.f("uTime", view.time || 0);
      U.f("uEmissive", 0);
      U.f("uWave", 0);
      U.vec3("uTint", [1, 1, 1]);
      U.f("uGrain", 0.18);
      const I = DA.math.M4.identity();
      U.mat4("uModel", I);
      gl.polygonOffset(0, 0);

      for (const ch of chunks.values()) {
        if (!buf.sphereVisible(planes, ch.bbox.center, ch.bbox.radius)) { if (stats) stats.culled++; continue; }
        if (ch.terrain) { ch.terrain.draw(stats); }
        if (ch.roads) {
          U.f("uGrain", 0.1);
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(-2, -3);
          ch.roads.draw(stats);
          gl.polygonOffset(0, 0);
          gl.disable(gl.POLYGON_OFFSET_FILL);
          U.f("uGrain", 0.18);
        }
        if (ch.props) ch.props.draw(stats);
        if (ch.propInst) propBatches.push(ch.propInst);
        if (ch.markings) {
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(-4, -6);
          U.f("uEmissive", 0.35);
          U.f("uGrain", 0.05);
          ch.markings.draw(stats);
          gl.polygonOffset(0, 0);
          gl.disable(gl.POLYGON_OFFSET_FILL);
          U.f("uEmissive", 0);
          U.f("uGrain", 0.18);
        }
        if (stats) stats.chunksDrawn++;
      }
    }

    const propBatches = [];

    // Draw every instanced prop batch that survived frustum culling.
    function drawProps(view, stats) {
      if (!view.propProgram) return 0;
      const UP = view.uProp;
      gl.useProgram(view.propProgram.program || view.propProgram);
      UP.mat4("uViewProj", view.viewProj);
      UP.vec3("uCamPos", view.camPos);
      UP.vec3("uSunDir", view.light.sunDir);
      UP.vec3("uSunColor", view.light.sunColor);
      UP.vec3("uSkyAmbient", view.light.skyAmbient);
      UP.vec3("uGroundAmbient", view.light.groundAmbient);
      UP.vec3("uFogColor", view.fog.color);
      UP.vec2("uFogRange", [view.fog.near, view.fog.far]);
      UP.f("uFogDensity", view.fog.density);
      UP.f("uWet", view.wetness || 0);
      UP.f("uNight", view.light.night);
      UP.f("uTime", view.time || 0);
      let batches = 0;
      for (const inst of propBatches) {
        for (const k of Object.keys(inst)) {
          if (inst[k]) { inst[k].drawInstanced(stats); batches++; }
        }
      }
      if (stats) stats.propBatches = batches;
      return batches;
    }

    // Water plane at sea level: a single large quad, animated.
    function drawWater(program, view, stats, level) {
      const U = view.U;
      gl.useProgram(program);
      U.mat4("uViewProj", view.viewProj);
      U.vec3("uCamPos", view.camPos);
      U.vec3("uSunDir", view.light.sunDir);
      U.vec3("uSunColor", view.light.sunColor);
      U.vec3("uSkyAmbient", view.light.skyAmbient);
      U.vec3("uGroundAmbient", view.light.groundAmbient);
      U.vec3("uFogColor", view.fog.color);
      U.vec2("uFogRange", [view.fog.near, view.fog.far]);
      U.f("uFogDensity", view.fog.density);
      U.f("uWet", 1);
      U.f("uWave", 1);
      U.f("uNight", view.light.night);
      U.f("uTime", view.time || 0);
      U.f("uEmissive", 0);
      U.f("uGrain", 0.1);
      U.vec3("uTint", [1, 1, 1]);
      const lvl = level === undefined || level === null ? waterLevel : level;
      if (!waterMesh) {
        // Unit-sized quad at the origin; positioned per frame around the camera
        // so the water surface always covers the visible basin.
        const half = o.chunkSize * (o.radius + 1.5);
        waterMesh = buf.upload(gl, buf.pack(G().quadXZ(0, 0, half, half, 0, geo.COLORS.water, { name: "water" })));
      }
      let m = DA.math.M4.translate(DA.math.M4.identity(), [view.camPos[0], lvl, view.camPos[2]]);
      U.mat4("uModel", new Float32Array(m));
      waterMesh.draw(stats);
      U.mat4("uModel", DA.math.M4.identity());
    }

    function clear() {
      for (const ch of chunks.values()) disposeChunk(ch);
      chunks.clear();
      if (waterMesh) { waterMesh.dispose(); waterMesh = null; }
    }

    return {
      options: o,
      waterLevel,
      update, draw, drawProps, drawWater, clear, buildChunk, indexSegments,
      get propBatches() { return propBatches; },
      get chunks() { return chunks; },
      get stats() { return { resident: chunks.size, builds, lastBuildMs }; },
    };
  }

  return { create, DEFAULTS, chunkKey, indexSegments };
})();
