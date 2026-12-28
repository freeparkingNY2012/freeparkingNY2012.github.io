// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
// Traffic + police agents (Phase 6 v1). Traffic follows route loops derived from the road
// network with gap keeping; full graph routing is task 6.1.2.1. Police pursuit is kinematic.
// Deterministic: seeded spawn choices, fixed-step friendly (dt supplied by caller).

import { RNG, clamp, wrapAngle } from './rng.js';
import { pointAtLoop } from './world.js';

const TRAFFIC_COLORS = ['#b91c1c', '#1e40af', '#374151', '#e5e7eb', '#065f46', '#92400e', '#111827', '#7c3aed'];

function loopPoint(loop, s, laneOffset) {
  const p = pointAtLoop(loop, s);
  // right vector of travel direction (heading convention: fwd=(sin,cos) in xz; right=(tz,-tx))
  const rx = p.tz, rz = -p.tx;
  return { x: p.x + rx * laneOffset, z: p.z + rz * laneOffset, heading: p.heading, tx: p.tx, tz: p.tz };
}

export class TrafficSystem {
  constructor(world, vehicleDefs, seedStr, density = 1.0) {
    this.world = world;
    this.rng = new RNG(world.seedNum ^ 0x31ce);
    this.agents = [];
    this.police = null;
    this.onPlayerStopped = null; // callback set by game when police catches player
    this.setDensity(density, vehicleDefs);
  }

  setDensity(density, vehicleDefs) {
    const world = this.world;
    const target = Math.round(16 * clamp(density, 0, 1.6));
    while (this.agents.length > target) this.agents.pop();
    const loopNames = ['highway', 'town', 'arterialMid', 'arterialOuter'];
    while (this.agents.length < target) {
      const loopName = this.rng.pick(loopNames);
      const loop = world.loops[loopName];
      const def = vehicleDefs ? this.rng.pick(vehicleDefs) : null;
      this.agents.push({
        loop, loopName,
        s: this.rng.range(0, loop.total),
        speed: 0,
        targetSpeed: loopName === 'highway' ? this.rng.range(24, 33) : this.rng.range(9, 16),
        laneOffset: loopName === 'highway' ? 5.2 : 2.6, // right-hand traffic
        heading: 0, x: 0, z: 0, y: 0,
        def,
        paint: this.rng.pick(TRAFFIC_COLORS),
        brakeLight: 0,
        wheelAngle: 0,
      });
    }
    for (const a of this.agents) this._place(a);
  }

  _place(a) {
    const p = loopPoint(a.loop, a.s, a.laneOffset);
    a.x = p.x; a.z = p.z; a.heading = p.heading;
    a.y = this.world.surfaceAt(p.x, p.z).y;
  }

  spawnPolice(vehicleDef) {
    // Parked/patrolling on the highway ring; activates on speeding (see update).
    const loop = this.world.loops.highway;
    this.police = {
      def: vehicleDef, mode: 'patrol', // patrol|pursue|stopped|cooldown
      loop, s: this.rng.range(0, loop.total), speed: 20, x: 0, z: 0, y: 0, heading: 0,
      cooldown: 0, stopTimer: 0, paint: '#e5e7eb', siren: false, brakeLight: 0, wheelAngle: 0,
    };
    const p = loopPoint(loop, this.police.s, 5.2);
    this.police.x = p.x; this.police.z = p.z; this.police.heading = p.heading;
    this.police.y = this.world.surfaceAt(p.x, p.z).y;
    return this.police;
  }

  update(dt, player) {
    // --- traffic ---
    const byLoop = new Map();
    for (const a of this.agents) {
      if (!byLoop.has(a.loopName)) byLoop.set(a.loopName, []);
      byLoop.get(a.loopName).push(a);
    }
    for (const a of this.agents) {
      let desired = a.targetSpeed;
      // leader gap check (same loop)
      const group = byLoop.get(a.loopName);
      let bestGap = Infinity;
      for (const o of group) {
        if (o === a) continue;
        let gap = o.s - a.s;
        const total = a.loop.total;
        gap = ((gap % total) + total) % total;
        if (gap > 0.001 && gap < bestGap) bestGap = gap;
      }
      if (bestGap < 26) desired = Math.min(desired, Math.max(0, (bestGap - 9) * 0.55));
      // yield to stopped/slow player ahead nearby (very simple proximity brake)
      if (player) {
        const dx = player.x - a.x, dz = player.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 30 * 30) {
          const sp = Math.hypot(player.u || 0, 0);
          if (Math.abs(player.speedKph || 0) < 5) desired = Math.min(desired, 0);
        }
      }
      const accel = desired > a.speed ? 3.2 : 7.5;
      a.speed += clamp(desired - a.speed, -accel * dt, accel * dt);
      a.brakeLight = desired < a.speed - 0.5 ? 1 : 0;
      a.s += a.speed * dt;
      this._place(a);
    }

    // --- police ---
    const P = this.police;
    if (P && player) {
      if (P.mode === 'cooldown') {
        P.cooldown -= dt;
        if (P.cooldown <= 0) { P.mode = 'patrol'; P.siren = false; }
      }
      const dxP = player.x - P.x, dzP = player.z - P.z;
      const distP = Math.hypot(dxP, dzP);
      const playerSpeedKph = Math.abs(player.speedKph || 0);
      // speed limit: 100 km/h highway / 50 town — simplified: 95 kph trigger near police
      if (P.mode === 'patrol' && distP < 380 && playerSpeedKph > 118) {
        P.mode = 'pursue'; P.siren = true;
      }
      if (P.mode === 'pursue') {
        // intercept predicted player position
        const fx = Math.sin(player.heading || 0), fz = Math.cos(player.heading || 0);
        const pred = { x: player.x + fx * (player.u || 0) * 0.55, z: player.z + fz * (player.u || 0) * 0.55 };
        const desiredHeading = Math.atan2(pred.x - P.x, pred.z - P.z);
        const err = wrapAngle(desiredHeading - P.heading);
        P.heading += clamp(err, -1.9 * dt, 1.9 * dt) * (Math.abs(err) > 0.02 ? 1 : 0.4) * 1.6;
        const catchUp = distP > 30 ? 46 : distP > 12 ? 30 : 12;
        const target = Math.max(P.speed * 0.0, Math.min(catchUp, Math.abs(player.u || 0) + (distP > 25 ? 7 : 1)));
        P.speed += clamp(target - P.speed, -9 * dt, 6.5 * dt);
        P.brakeLight = target < P.speed - 1 ? 1 : 0;
        if (distP < 7 && Math.abs(player.u || 0) < 1.2) {
          P.mode = 'stopped'; P.stopTimer = 0;
          if (this.onPlayerStopped) this.onPlayerStopped();
        }
        if (distP > 900) { P.mode = 'cooldown'; P.cooldown = 12; P.siren = false; }
      } else if (P.mode === 'stopped') {
        P.speed = Math.max(0, P.speed - 8 * dt);
        P.stopTimer += dt;
        P.brakeLight = 1;
        if (Math.abs(player.u || 0) > 3) { P.mode = 'pursue'; P.stopTimer = 0; }
        else if (P.stopTimer > 6) { P.mode = 'cooldown'; P.cooldown = 18; P.siren = false; }
      } else {
        // patrol along highway loop
        P.s += P.speed * dt;
        const p = loopPoint(P.loop, P.s, 5.2);
        P.x = p.x; P.z = p.z; P.heading = p.heading; P.speed = 21;
        P.brakeLight = 0;
      }
      if (P.mode === 'pursue' || P.mode === 'stopped') {
        const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
        if (P.mode === 'pursue') {
          P.x += fx * P.speed * dt;
          P.z += fz * P.speed * dt;
        }
      }
      P.y = this.world.surfaceAt(P.x, P.z).y;
      P.wheelAngle += (P.speed * dt) / 0.34;
    }
  }

  resetPolice() {
    if (this.police) { this.police.mode = 'cooldown'; this.police.cooldown = 20; this.police.siren = false; }
  }
}
