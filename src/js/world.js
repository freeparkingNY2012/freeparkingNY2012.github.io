// Procedural world: seeded terrain, road graph, surface lookup, prop placement (Phase 3).
// Pure module — deterministic for a given seed. One source of truth for road geometry,
// surface physics data, traffic routes, and prop placement (MASTER §11).

import { RNG, hashSeed, makeValueNoise, fbm, clamp, lerp, smoothstep } from './rng.js';
import { makeCurvedConnector } from './connectors.js';

export const WORLD_HALF = 1300; // world spans [-1300, 1300] in x/z
export const ROAD_TYPES = {
  highway: { width: 23, mu: 1.02, rolling: 0.012 },
  arterial: { width: 11, mu: 0.98, rolling: 0.014 },
  town: { width: 9.5, mu: 0.96, rolling: 0.015 },
  rural: { width: 7, mu: 0.90, rolling: 0.020 },
  terrain: { width: 0, mu: 0.60, rolling: 0.060 },
};

function resamplePoints(pts, step, closed = false) {
  const out = [];
  const P = closed ? [...pts, pts[0]] : pts;
  let acc = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [x1, z1] = P[i], [x2, z2] = P[i + 1];
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    if (segLen < 1e-6) continue;
    const n = Math.max(1, Math.round(segLen / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      out.push([x1 + (x2 - x1) * t, z1 + (z2 - z1) * t]);
    }
    acc += segLen;
  }
  out.push([...P[P.length - 1]]);
  // cumulative lengths
  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { points: out, cum, total: cum[cum.length - 1] };
}

function loopFromPoints(pts, step = 10) {
  const r = resamplePoints(pts, step, true);
  // drop duplicated closing point
  if (r.points.length > 1) { r.points.pop(); r.cum.pop(); }
  return { points: r.points, cum: r.cum, total: r.total, closed: true };
}

export function pointAtLoop(loop, s) {
  const total = loop.total;
  let d = ((s % total) + total) % total;
  const { points, cum } = loop;
  // find segment: hi is exclusive; cum[cum.length] is treated as `total` (wrap segment)
  let lo = 0, hi = cum.length;
  while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
  const i = lo;
  const j = (i + 1) % points.length;
  const segLen = Math.max(1e-6, (i + 1 < cum.length ? cum[i + 1] : total) - cum[i]);
  const t = clamp((d - cum[i]) / segLen, 0, 1);
  const x = lerp(points[i][0], points[j][0], t);
  const z = lerp(points[i][1], points[j][1], t);
  const tx = points[j][0] - points[i][0], tz = points[j][1] - points[i][1];
  const tl = Math.hypot(tx, tz) || 1;
  return { x, z, tx: tx / tl, tz: tz / tl, heading: Math.atan2(tx / tl, tz / tl) };
}

export class World {
  constructor(seedStr) {
    this.seed = String(seedStr ?? 'route66');
    this.seedNum = hashSeed(this.seed);
    const rng = new RNG(this.seedNum ^ 0x51ab);
    this.noise = makeValueNoise(this.seedNum ^ 0x9e37);
    this.noiseDetail = makeValueNoise(this.seedNum ^ 0x27d4);
    this._buildRoads(rng);
    this._buildGraph(rng);
    this._buildSpatialIndex();
    this._buildLoops();
  }

  // ---- terrain ----
  heightAt(x, z) {
    const distC = Math.hypot(x, z);
    const flatten = 0.30 + 0.70 * smoothstep(180, 750, distC);
    let h = fbm(this.noise, x * 0.0011 + 17.3, z * 0.0011 + 9.1, 4) * 30 * flatten;
    h += fbm(this.noiseDetail, x * 0.009, z * 0.009, 3) * 1.6;
    const r = Math.max(Math.abs(x), Math.abs(z));
    const rim = smoothstep(1120, 1420, r);
    if (rim > 0) h += rim * rim * 70 * (0.6 + 0.4 * Math.abs(this.noise(x * 0.002, z * 0.002)));
    return h;
  }
  normalAt(x, z) {
    const e = 2.5;
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const l = Math.hypot(hx, 2 * e, hz) || 1;
    return { x: -hx / l, y: (2 * e) / l, z: -hz / l };
  }

  // ---- roads ----
  _addRoad(type, controlPts, step = 9, closed = false) {
    const r = resamplePoints(controlPts, step, closed);
    const samples = r.points.map(([x, z], i) => {
      const nxt = r.points[Math.min(i + 1, r.points.length - 1)];
      const prv = r.points[Math.max(i - 1, 0)];
      let dx = nxt[0] - prv[0], dz = nxt[1] - prv[1];
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      return { x, z, dx, dz, cum: r.cum[i] };
    });
    // smoothed center-line + edge heights (moving average, two passes)
    const hw = ROAD_TYPES[type].width / 2;
    let center = samples.map((s) => this.heightAt(s.x, s.z));
    let left = samples.map((s) => this.heightAt(s.x - s.dz * hw, s.z + s.dx * hw));
    let right = samples.map((s) => this.heightAt(s.x + s.dz * hw, s.z - s.dx * hw));
    const smoothArr = (arr) => {
      for (let pass = 0; pass < 2; pass++) {
        const src = [...arr];
        for (let i = 0; i < arr.length; i++) {
          const a = src[Math.max(0, i - 2)], b = src[i], c = src[Math.min(src.length - 1, i + 2)];
          arr[i] = (a + b * 2 + c) / 4;
        }
      }
      return arr;
    };
    center = smoothArr(center); left = smoothArr(left); right = smoothArr(right);
    samples.forEach((s, i) => {
      s.y = center[i];
      s.yLeft = left[i];
      s.yRight = right[i];
    });
    const road = { type, width: ROAD_TYPES[type].width, samples, total: r.total, closed };
    this.roads.push(road);
    return road;
  }

  _ellipsePoints(rx, rz, n, cx = 0, cz = 0) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]);
    }
    return pts;
  }

  _buildRoads(rng) {
    this.roads = [];
    // Highway ring
    const ringRx = 1030, ringRz = 890;
    const ringPts = this._ellipsePoints(ringRx, ringRz, 72);
    this.ringPoints = ringPts;
    this.ringRadii = { rx: ringRx, rz: ringRz };
    this._addRoad('highway', ringPts, 10, true);
    // Arterial grid
    const lines = [-1000, -600, -200, 200, 600, 1000];
    this.arterialLines = lines;
    for (const x of lines) this._addRoad('arterial', [[x, -1220], [x, 1220]], 12);
    for (const z of lines) this._addRoad('arterial', [[-1220, z], [1220, z]], 12);
    // Town grid
    const town = [-280, -140, 0, 140, 280];
    this.townLines = town;
    for (const x of town) this._addRoad('town', [[x, -305], [x, 305]], 10);
    for (const z of town) this._addRoad('town', [[-305, z], [305, z]], 10);
    // Rural curves (seeded jitter on control points)
    const jit = () => (rng.next() - 0.5) * 60;
    this._addRoad('rural',
      [[-1010, -140 + jit()], [-760, -300 + jit()], [-500, -470 + jit()], [-250, -600 + jit()]], 10);
    this._addRoad('rural',
      [[905, 310 + jit()], [740, 540 + jit()], [500, 720 + jit()], [210, 610 + jit()]], 10);
    this._addRoad('rural',
      [[-320, -880 + jit()], [-60, -690 + jit()], [240, -780 + jit()], [430, -960 + jit()]], 10);
    // Connector: center avenue linking town to north arterial
    this._addRoad('arterial', [[0, 305], [0, 600]], 10);
  }

  _buildGraph(rng) {
    this.nodes = []; // {id,x,z,kind}
    this.edges = []; // [a,b]
    const nodeByKey = new Map();
    const edgeSet = new Set();
    const addNode = (x, z, kind, key) => {
      const k = key || `p:${Math.round(x)},${Math.round(z)}`;
      if (nodeByKey.has(k)) return nodeByKey.get(k);
      const id = this.nodes.length;
      this.nodes.push({ id, x, z, kind });
      nodeByKey.set(k, id);
      return id;
    };
    const addEdge = (a, b) => {
      if (a === b) return;
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (edgeSet.has(k)) return;
      edgeSet.add(k);
      this.edges.push([a, b]);
    };
    this._addEdge = addEdge;

    const L = this.arterialLines;
    const aId = new Map();
    for (const x of L) for (const z of L) aId.set(`${x},${z}`, addNode(x, z, 'arterial', `a:${x},${z}`));
    for (let i = 0; i < L.length; i++) {
      for (let j = 0; j < L.length; j++) {
        if (i + 1 < L.length) addEdge(aId.get(`${L[i]},${L[j]}`), aId.get(`${L[i + 1]},${L[j]}`));
        if (j + 1 < L.length) addEdge(aId.get(`${L[i]},${L[j]}`), aId.get(`${L[i]},${L[j + 1]}`));
      }
    }
    const T = this.townLines;
    const tId = new Map();
    for (const x of T) for (const z of T) tId.set(`${x},${z}`, addNode(x, z, 'town', `t:${x},${z}`));
    for (let i = 0; i < T.length; i++) {
      for (let j = 0; j < T.length; j++) {
        if (i + 1 < T.length) addEdge(tId.get(`${T[i]},${T[j]}`), tId.get(`${T[i + 1]},${T[j]}`));
        if (j + 1 < T.length) addEdge(tId.get(`${T[i]},${T[j]}`), tId.get(`${T[i]},${T[j + 1]}`));
      }
    }
    // ring nodes every 3rd ellipse point (24 nodes), cycle edges
    const ringIds = [], ringPointByNode = new Map(), boundaryConnections = [];
    for (let i = 0; i < this.ringPoints.length; i += 3) {
      const [x, z] = this.ringPoints[i];
      const id = addNode(x, z, 'highway', `r:${i}`);
      ringIds.push(id); ringPointByNode.set(id, i);
    }
    for (let i = 0; i < ringIds.length; i++) addEdge(ringIds[i], ringIds[(i + 1) % ringIds.length]);
    this.ringNodeIds = ringIds;

    const nearest = (x, z, pred) => {
      let best = -1, bd = Infinity;
      for (const n of this.nodes) {
        if (pred && !pred(n)) continue;
        const d = (n.x - x) ** 2 + (n.z - z) ** 2;
        if (d < bd) { bd = d; best = n.id; }
      }
      return best;
    };
    this._nearestNode = nearest;
    // connect town -> arterial (each town node to nearest arterial node)
    for (const n of this.nodes.filter((n) => n.kind === 'town')) {
      addEdge(n.id, nearest(n.x, n.z, (m) => m.kind === 'arterial'));
    }
    // Record arterial boundary -> ring links now. Their straight nearest-node
    // edges are replaced below by curved roads and graph chains (#32).
    for (const n of this.nodes.filter((n) => n.kind === 'arterial')) {
      if (Math.abs(n.x) >= 1000 || Math.abs(n.z) >= 1000) {
        const ringId = nearest(n.x, n.z, (m) => m.kind === 'highway');
        if (ringId >= 0) boundaryConnections.push({
          arterial: n, ring: this.nodes[ringId], arterialId: n.id, ringId,
          ringPointIndex: ringPointByNode.get(ringId),
        });
      }
    }
    this.connectors = [];
    // rural road sample chains (last 3 roads built before connector — use rural roads list)
    for (const road of this.roads.filter((r) => r.type === 'rural')) {
      const ids = [];
      for (let i = 0; i < road.samples.length; i += 6) {
        const s = road.samples[i];
        ids.push(addNode(s.x, s.z, 'rural'));
      }
      const last = road.samples[road.samples.length - 1];
      ids.push(addNode(last.x, last.z, 'rural'));
      for (let i = 0; i + 1 < ids.length; i++) addEdge(ids[i], ids[i + 1]);
      addEdge(ids[0], nearest(road.samples[0].x, road.samples[0].z, (m) => m.kind !== 'rural'));
      addEdge(ids[ids.length - 1], nearest(last.x, last.z, (m) => m.kind !== 'rural'));
    }
    // Replace the old straight boundary->ring links with seeded cubic roads.
    // Generate these after rural links so their nearest-node behavior remains
    // unchanged; the spatial index is built later and includes every road.
    const dot = (a, b) => a.x * b.x + a.z * b.z;
    const chooseTangent = (candidates, chord) => candidates.reduce((best, candidate) =>
      dot(candidate, chord) > dot(best, chord) ? candidate : best, candidates[0]);
    for (let ci = 0; ci < boundaryConnections.length; ci++) {
      const link = boundaryConnections[ci], a = link.arterial, b = link.ring;
      const dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz);
      if (distance < 1) { addEdge(link.arterialId, link.ringId); continue; }
      const chord = { x: dx / distance, z: dz / distance };
      const startCandidates = [];
      if (Math.abs(Math.abs(a.x) - 1000) < 1e-6) startCandidates.push({ x: 0, z: 1 }, { x: 0, z: -1 });
      if (Math.abs(Math.abs(a.z) - 1000) < 1e-6) startCandidates.push({ x: 1, z: 0 }, { x: -1, z: 0 });
      if (!startCandidates.length) startCandidates.push(chord);
      const startTangent = chooseTangent(startCandidates, chord);
      const angle = (link.ringPointIndex / this.ringPoints.length) * Math.PI * 2;
      let endTangent = {
        x: -this.ringRadii.rx * Math.sin(angle), z: this.ringRadii.rz * Math.cos(angle),
      };
      const tangentLength = Math.hypot(endTangent.x, endTangent.z) || 1;
      endTangent = { x: endTangent.x / tangentLength, z: endTangent.z / tangentLength };
      if (dot(endTangent, chord) < 0) endTangent = { x: -endTangent.x, z: -endTangent.z };
      const bend = rng.range(-0.16, 0.16);
      const curve = makeCurvedConnector(a, b, { startTangent, endTangent, bend });
      const road = this._addRoad('arterial', curve.points.map((p) => [p.x, p.z]), 8);
      const ids = [link.arterialId];
      // Use the cubic's own samples for graph edges; the road's denser
      // resampling remains available to the spatial/surface index.
      for (let i = 1; i < curve.points.length - 1; i++) {
        const point = curve.points[i];
        ids.push(addNode(point.x, point.z, 'connector', `c:${ci}:${i}`));
      }
      ids.push(link.ringId);
      for (let i = 0; i + 1 < ids.length; i++) addEdge(ids[i], ids[i + 1]);
      this.connectors.push({
        id: `connector-${ci}`, arterialNode: link.arterialId, ringNode: link.ringId,
        road, bend, points: curve.points, nodeIds: [...ids],
      });
    }

    // adjacency for BFS/tests/routing
    this.adjacency = this.nodes.map(() => []);
    for (const [a, b] of this.edges) { this.adjacency[a].push(b); this.adjacency[b].push(a); }
  }

  _buildSpatialIndex() {
    this.segments = [];
    this.roads.forEach((road, ri) => {
      const s = road.samples;
      const n = road.closed ? s.length : s.length - 1;
      for (let i = 0; i < n; i++) {
        const a = s[i], b = s[(i + 1) % s.length];
        this.segments.push({
          x1: a.x, z1: a.z, y1: a.y, x2: b.x, z2: b.z, y2: b.y,
          type: road.type, halfW: road.width / 2, ri,
        });
      }
    });
    this.cellSize = 120;
    this.cellMap = new Map();
    const key = (cx, cz) => `${cx},${cz}`;
    this.segments.forEach((seg, idx) => {
      const pad = 16;
      const minX = Math.floor((Math.min(seg.x1, seg.x2) - pad) / this.cellSize);
      const maxX = Math.floor((Math.max(seg.x1, seg.x2) + pad) / this.cellSize);
      const minZ = Math.floor((Math.min(seg.z1, seg.z2) - pad) / this.cellSize);
      const maxZ = Math.floor((Math.max(seg.z1, seg.z2) + pad) / this.cellSize);
      for (let cx = minX; cx <= maxX; cx++) for (let cz = minZ; cz <= maxZ; cz++) {
        const k = key(cx, cz);
        if (!this.cellMap.has(k)) this.cellMap.set(k, []);
        this.cellMap.get(k).push(idx);
      }
    });
    this._cellKey = key;
  }

  _buildLoops() {
    this.loops = {
      highway: loopFromPoints(this._ellipsePoints(1030, 890, 96), 10),
      town: loopFromPoints([[-280, -280], [280, -280], [280, 280], [-280, 280]], 10),
      arterialMid: loopFromPoints([[-600, -600], [600, -600], [600, 600], [-600, 600]], 10),
      arterialOuter: loopFromPoints([[-1000, -1000], [1000, -1000], [1000, 1000], [-1000, 1000]], 10),
    };
  }

  nearestSegment(x, z) {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs), cz = Math.floor(z / cs);
    let best = null, bestD = Infinity, bestT = 0;
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iz = cz - 1; iz <= cz + 1; iz++) {
        const arr = this.cellMap.get(this._cellKey(ix, iz));
        if (!arr) continue;
        for (const idx of arr) {
          const s = this.segments[idx];
          const dx = s.x2 - s.x1, dz = s.z2 - s.z1;
          const len2 = dx * dx + dz * dz || 1e-9;
          let t = ((x - s.x1) * dx + (z - s.z1) * dz) / len2;
          t = clamp(t, 0, 1);
          const px = s.x1 + dx * t, pz = s.z1 + dz * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < bestD) { bestD = d; best = s; bestT = t; }
        }
      }
    }
    return best ? { seg: best, dist: bestD, t: bestT } : null;
  }

  // Surface under a point: road ribbon (shared by physics/render/traffic) or terrain.
  surfaceAt(x, z) {
    const near = this.nearestSegment(x, z);
    if (near && near.dist <= near.seg.halfW + 1.4) {
      const p = ROAD_TYPES[near.seg.type];
      const y = lerp(near.seg.y1, near.seg.y2, near.t) + 0.02;
      return { type: near.seg.type, y, mu: p.mu, rolling: p.rolling, onRoad: true, distToRoad: near.dist, halfW: near.seg.halfW };
    }
    const h = this.heightAt(x, z);
    return {
      type: 'terrain', y: h, mu: ROAD_TYPES.terrain.mu, rolling: ROAD_TYPES.terrain.rolling,
      onRoad: false, distToRoad: near ? near.dist : 9999, halfW: 0,
    };
  }

  roadDistanceAt(x, z) {
    const near = this.nearestSegment(x, z);
    return near ? near.dist - near.seg.halfW : 9999; // <0 means on road
  }

  spawnPoint() {
    // On the town east-west street (z=0), heading +x (east).
    const x = -60, z = 0;
    const s = this.surfaceAt(x, z);
    return { x, z, y: s.y, heading: Math.PI / 2 };
  }

  // Deterministic prop placement (Task 3.5.x). Density scaling happens at render time by slicing.
  propPlacement() {
    const rng = new RNG(this.seedNum ^ 0x77aa);
    const trees = [];
    let attempts = 0;
    while (trees.length < 2400 && attempts < 24000) {
      attempts++;
      const x = rng.range(-1260, 1260), z = rng.range(-1260, 1260);
      if (this.roadDistanceAt(x, z) < 9) continue;
      const n = this.normalAt(x, z);
      if (n.y < 0.72) continue;
      trees.push({ x, z, y: this.heightAt(x, z), s: rng.range(0.7, 1.9), rot: rng.range(0, Math.PI * 2), tint: rng.next() });
    }
    const rocks = [];
    attempts = 0;
    while (rocks.length < 260 && attempts < 4000) {
      attempts++;
      const x = rng.range(-1260, 1260), z = rng.range(-1260, 1260);
      if (this.roadDistanceAt(x, z) < 6) continue;
      rocks.push({ x, z, y: this.heightAt(x, z), s: rng.range(0.5, 2.6), rot: rng.range(0, Math.PI * 2) });
    }
    const buildings = [];
    const plots = [[34, 34], [34, -34], [-34, 34], [-34, -34], [58, 0], [-58, 0], [0, 58], [0, -58]];
    for (const n of this.nodes.filter((nd) => nd.kind === 'town')) {
      for (const [ox, oz] of plots) {
        if (!rng.chance(0.62)) continue;
        const x = n.x + ox, z = n.z + oz;
        if (this.roadDistanceAt(x, z) < 10) continue;
        const centerBoost = clamp(1.3 - Math.hypot(x, z) / 600, 0.5, 1.3);
        buildings.push({
          x, z, y: this.heightAt(x, z),
          w: rng.range(12, 22), d: rng.range(12, 20),
          h: rng.range(7, 16) * centerBoost,
          rot: (rng.int(0, 1) * Math.PI) / 2 + (rng.next() - 0.5) * 0.04,
          tint: rng.next(),
        });
      }
    }
    // a few arterial commercial blocks
    for (const n of this.nodes.filter((nd) => nd.kind === 'arterial' && Math.abs(nd.x) <= 600 && Math.abs(nd.z) <= 600)) {
      if (!rng.chance(0.5)) continue;
      const x = n.x + rng.pick([-30, 30]), z = n.z + rng.pick([-30, 30]);
      if (this.roadDistanceAt(x, z) < 10) continue;
      buildings.push({ x, z, y: this.heightAt(x, z), w: rng.range(14, 24), d: rng.range(12, 20), h: rng.range(8, 18), rot: rng.pick([0, Math.PI / 2]), tint: rng.next() });
    }

    const lights = [];
    for (const road of this.roads) {
      if (road.type === 'highway' || road.type === 'rural') continue;
      let side = 1;
      for (let i = 0; i < road.samples.length; i += 5) {
        const s = road.samples[i];
        const off = road.width / 2 + 1.4;
        lights.push({ x: s.x + s.dz * off * side, z: s.z - s.dx * off * side, y: s.y, rot: Math.atan2(s.dx, s.dz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
        side = -side;
      }
    }
    const barriers = [];
    const hw = this.roads[0];
    for (let i = 0; i < hw.samples.length; i += 1) {
      const s = hw.samples[i];
      for (const side of [1, -1]) {
        const off = hw.width / 2 + 1.0;
        barriers.push({ x: s.x + s.dz * off * side, z: s.z - s.dx * off * side, y: s.y, rot: Math.atan2(s.dx, s.dz) });
      }
    }
    const signs = [];
    for (let i = 0; i < hw.samples.length; i += 26) {
      const s = hw.samples[i];
      const off = hw.width / 2 + 2.4;
      signs.push({ x: s.x - s.dz * off, z: s.z + s.dx * off, y: s.y, rot: Math.atan2(s.dx, s.dz) + Math.PI / 2 });
    }
    return { trees, rocks, buildings, lights, barriers, signs };
  }
}

export function createWorld(seedStr) {
  return new World(seedStr);
}
