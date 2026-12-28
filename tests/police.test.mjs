// DRIVE AMERICA — tests/police.test.mjs
// Police patrol behavior (SPEC §5.2.1.1, issue #295).
import { DA } from './_setup.mjs';

function makeNetwork(opts) {
  opts = opts || {};
  const prng = DA.prng.createPRNG(opts.seed || 'police-test');
  return DA.network.generate(prng, {
    half: opts.half != null ? opts.half : 300,
    spacing: opts.spacing != null ? opts.spacing : 100,
    cell: 100,
  });
}

export const tests = [
  ['Police: spawn produces units on valid roads', () => {
    const net = makeNetwork({ half: 300, spacing: 100 });
    const patrol = DA.police.createPolicePatrol(net, { count: 5 }, 'police-spawn');
    patrol.spawn();
    if (patrol.count === 0) throw new Error('no police spawned');
    const roadIds = new Set(net.roads.map((r) => r.id));
    for (const u of patrol.units) {
      if (!roadIds.has(u.route[0])) throw new Error('unit spawned on invalid road: ' + u.route[0]);
      if (u.route.length < 2) throw new Error('patrol route too short');
    }
  }],
  ['Police: patrol routes follow the graph', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const patrol = DA.police.createPolicePatrol(net, { count: 6 }, 'police-route');
    patrol.spawn();
    const adj = DA.traffic.buildAdjacency(net.roads);
    for (const u of patrol.units) {
      for (let i = 0; i < u.route.length - 1; i++) {
        if (!adj.get(u.route[i]) || !adj.get(u.route[i]).has(u.route[i + 1]))
          throw new Error('patrol route not adjacent at ' + i + ': ' + u.route[i] + '->' + u.route[i + 1]);
      }
    }
  }],
  ['Police: drive within traffic rules during patrol (speed + lane)', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const patrol = DA.police.createPolicePatrol(net, { count: 4, speedLimitScale: 1.0 }, 'police-rules');
    patrol.spawn();
    const roadById = new Map(net.roads.map((r) => [r.id, r]));
    for (const u of patrol.units) {
      const road = roadById.get(u.route[u.roadIndex]);
      if (!road) throw new Error('unit on missing road');
      // speed respects the road limit
      const limit = road.speedLimit;
      if (u.speed > limit + 1e-6) throw new Error('police speed exceeds limit: ' + u.speed + ' > ' + limit);
      // lane is within the road's lane count
      const lanes = DA.lanes.lanesForSurface(road.surface.type);
      if (u.lane < 0 || u.lane > lanes - 1) throw new Error('lane out of range: ' + u.lane + ' / ' + lanes);
      // position follows the lane target
      const lt = DA.lanes.laneTarget(road.points, u.t, u.lane, lanes, road.width);
      if (Math.abs(lt.x - u.position.x) > 1e-3 || Math.abs(lt.z - u.position.z) > 1e-3)
        throw new Error('police position not on lane target');
    }
  }],
  ['Police: update advances units along the route', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const patrol = DA.police.createPolicePatrol(net, { count: 4 }, 'police-update');
    patrol.spawn();
    const before = patrol.units.map((u) => u.distance);
    patrol.update(5);
    const after = patrol.units.map((u) => u.distance);
    let advanced = 0;
    for (let i = 0; i < before.length; i++) if (after[i] > before[i] + 1e-6) advanced++;
    if (advanced === 0) throw new Error('no police unit advanced');
  }],
  ['Police: patrol respawns a new route on completion', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const patrol = DA.police.createPolicePatrol(net, { count: 3, patrolRespawn: true }, 'police-respawn');
    patrol.spawn();
    const initialRoutes = patrol.units.map((u) => u.route.join(','));
    // run long enough for routes to complete and respawn
    for (let step = 0; step < 6000; step++) patrol.update(0.1);
    if (patrol.count === 0) throw new Error('patrol fleet should not die out');
    // at least one unit should have a different route than it started with
    const anyChanged = patrol.units.some((u) => initialRoutes.indexOf(u.route.join(',')) < 0);
    if (!anyChanged) throw new Error('patrol did not respawn new routes');
  }],
  ['Police: spawning is deterministic for the same seed', () => {
    const net = makeNetwork({ half: 400, spacing: 100 });
    const a = DA.police.createPolicePatrol(net, { count: 4 }, 'police-det');
    const b = DA.police.createPolicePatrol(net, { count: 4 }, 'police-det');
    a.spawn(); b.spawn();
    if (a.count !== b.count) throw new Error('count differs: ' + a.count + ' vs ' + b.count);
    for (let i = 0; i < a.units.length; i++) {
      if (a.units[i].route.join(',') !== b.units[i].route.join(',')) throw new Error('route differs at ' + i);
    }
  }],
  ['Police: clear empties the fleet', () => {
    const net = makeNetwork();
    const patrol = DA.police.createPolicePatrol(net, { count: 3 }, 'police-clear');
    patrol.spawn();
    if (patrol.count === 0) throw new Error('no police spawned');
    patrol.clear();
    if (patrol.count !== 0) throw new Error('clear did not empty fleet');
  }],
];
