// DRIVE AMERICA — tests/traffic.test.mjs
// Traffic spawning and routing (SPEC §5.1.1.1, issue #291).
import { DA } from './_setup.mjs';

// Build a small connected road network for tests.
function makeNetwork(opts) {
  opts = opts || {};
  const prng = DA.prng.createPRNG(opts.seed || 'traffic-test');
  return DA.network.generate(prng, {
    half: opts.half != null ? opts.half : 300,
    spacing: opts.spacing != null ? opts.spacing : 100,
    cell: 100,
  });
}

export const tests = [
  ['Traffic: roadLength sums polyline segments', () => {
    const L = DA.traffic.roadLength([[0, 0, 0], [3, 0, 4], [3, 0, 9]]);
    if (Math.abs(L - 10) > 1e-6) throw new Error('roadLength wrong: ' + L);
  }],
  ['Traffic: pointAt interpolates along a polyline', () => {
    const pts = [[0, 0, 0], [10, 0, 0]];
    const mid = DA.traffic.pointAt(pts, 0.5);
    if (Math.abs(mid.x - 5) > 1e-6 || Math.abs(mid.z - 0) > 1e-6) throw new Error('pointAt mid wrong: ' + JSON.stringify(mid));
    const end = DA.traffic.pointAt(pts, 1);
    if (Math.abs(end.x - 10) > 1e-6) throw new Error('pointAt end wrong');
  }],
  ['Traffic: buildAdjacency links roads sharing an endpoint', () => {
    const net = makeNetwork();
    const adj = DA.traffic.buildAdjacency(net.roads);
    // every road with neighbors must list only roads that share an endpoint
    for (const r of net.roads) {
      const set = adj.get(r.id);
      if (!set) continue;
      for (const other of set) {
        const otherRoad = net.roads.find((x) => x.id === other);
        const shared = r.points.some((p) => DA.traffic.pointAt(r.points, 0) &&
          otherRoad.points.some((q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[2] - q[2]) < 1e-6));
        if (!shared) throw new Error('roads ' + r.id + ' and ' + other + ' not actually adjacent');
      }
    }
  }],
  ['Traffic: spawned vehicles follow valid routes', () => {
    const net = makeNetwork();
    const ts = DA.traffic.createTrafficSystem(net, { density: 0.5, maxVehicles: 20 }, 'route-test');
    ts.spawn();
    if (ts.count === 0) throw new Error('no vehicles spawned');
    const adj = DA.traffic.buildAdjacency(net.roads);
    for (const v of ts.vehicles) {
      if (v.route.length < 2) throw new Error('route too short: ' + v.route.length);
      for (let i = 0; i < v.route.length - 1; i++) {
        if (!adj.get(v.route[i]) || !adj.get(v.route[i]).has(v.route[i + 1]))
          throw new Error('route not adjacent at ' + i + ': ' + v.route[i] + '->' + v.route[i + 1]);
      }
      // position must lie on the first road
      const road = net.roads.find((r) => r.id === v.route[0]);
      const pos = DA.traffic.pointAt(road.points, v.t);
      if (Math.abs(pos.x - v.position.x) > 1e-3 || Math.abs(pos.z - v.position.z) > 1e-3)
        throw new Error('spawn position not on road');
    }
  }],
  ['Traffic: density follows configuration', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const low = DA.traffic.createTrafficSystem(net, { density: 0.15, maxVehicles: 30 }, 'density');
    const high = DA.traffic.createTrafficSystem(net, { density: 0.85, maxVehicles: 30 }, 'density');
    low.spawn();
    high.spawn();
    if (!(low.targetCount < high.targetCount)) throw new Error('targetCount not density-scaled');
    if (!(high.count > low.count)) throw new Error('high density did not spawn more: ' + low.count + ' vs ' + high.count);
    if (high.count > high.config.maxVehicles) throw new Error('exceeded maxVehicles');
  }],
  ['Traffic: despawning keeps active counts bounded', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const ts = DA.traffic.createTrafficSystem(net, { density: 0.6, maxVehicles: 25, maxLifetime: 100000 }, 'bounded');
    ts.spawn();
    const initial = ts.count;
    if (initial === 0) throw new Error('no vehicles spawned');
    let maxSeen = 0;
    // advance far enough that most routes complete
    for (let step = 0; step < 4000; step++) {
      ts.update(0.1);
      if (ts.count > maxSeen) maxSeen = ts.count;
    }
    if (maxSeen > ts.config.maxVehicles) throw new Error('count exceeded max: ' + maxSeen);
    // routes complete over time, so the fleet must drain below the initial count
    if (!(ts.count < initial)) throw new Error('vehicles never despawned: ' + ts.count + ' >= ' + initial);
  }],
  ['Traffic: spawning is deterministic for the same seed', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const a = DA.traffic.createTrafficSystem(net, { density: 0.5, maxVehicles: 20 }, 'det-seed');
    const b = DA.traffic.createTrafficSystem(net, { density: 0.5, maxVehicles: 20 }, 'det-seed');
    a.spawn();
    b.spawn();
    if (a.count !== b.count) throw new Error('count differs: ' + a.count + ' vs ' + b.count);
    for (let i = 0; i < a.vehicles.length; i++) {
      const va = a.vehicles[i], vb = b.vehicles[i];
      if (va.route.join(',') !== vb.route.join(',')) throw new Error('route differs at ' + i);
      if (Math.abs(va.t - vb.t) > 1e-9) throw new Error('spawn t differs at ' + i);
    }
  }],
  ['Traffic: clear empties the fleet', () => {
    const net = makeNetwork();
    const ts = DA.traffic.createTrafficSystem(net, { density: 0.5, maxVehicles: 10 }, 'clear');
    ts.spawn();
    if (ts.count === 0) throw new Error('no vehicles spawned');
    ts.clear();
    if (ts.count !== 0) throw new Error('clear did not empty fleet');
  }],
  ['Traffic: spawn respects surface classes', () => {
    const net = makeNetwork({ half: 300, spacing: 100 });
    // only spawn on highways
    const ts = DA.traffic.createTrafficSystem(net, { density: 0.5, maxVehicles: 20, surfaces: ['highway'] }, 'surface');
    ts.spawn();
    for (const v of ts.vehicles) {
      if (!v.surface || v.surface.type !== 'highway') throw new Error('spawned on non-highway: ' + (v.surface && v.surface.type));
    }
  }],
];
