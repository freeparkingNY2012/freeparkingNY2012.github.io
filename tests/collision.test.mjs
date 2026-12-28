// DRIVE AMERICA — tests/collision.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Collision: moving vehicle is pushed out of an object', () => {
    const c = DA.collision.createCollision();
    const v = { x: 0, z: 0, vx: 5, vz: 0, yaw: 0, speed: 5 };
    const objs = [{ x: 2.5, z: 0, radius: 1 }]; // vehicle radius 2 -> overlap at dist 2.5
    const before = Math.hypot(v.x - objs[0].x, v.z - objs[0].z);
    c.resolve(v, objs);
    const after = Math.hypot(v.x - objs[0].x, v.z - objs[0].z);
    if (!(after >= 3 - 1e-6)) throw new Error('vehicle still overlapping: dist=' + after.toFixed(2));
    if (!(after > before)) throw new Error('vehicle not pushed away: ' + before + ' -> ' + after);
  }],
  ['Collision: impact reflects velocity (restitution)', () => {
    const c = DA.collision.createCollision({ restitution: 0.5 });
    const v = { x: 0, z: 0, vx: 10, vz: 0, yaw: 0, speed: 10 };
    const objs = [{ x: 2.5, z: 0, radius: 1 }];
    c.resolve(v, objs);
    // after hitting a wall on the +x side, vx should be reduced/reversed
    if (v.vx >= 10) throw new Error('velocity not reflected: vx=' + v.vx.toFixed(2));
  }],
  ['Collision: damage accumulates with impact speed', () => {
    const c = DA.collision.createCollision({ damageScale: 0.05 });
    const v = { x: 0, z: 0, vx: 20, vz: 0, yaw: 0, speed: 20 };
    const objs = [{ x: 2.5, z: 0, radius: 1 }];
    const r = c.resolve(v, objs);
    if (!(r.damageDelta > 0)) throw new Error('no damage from impact');
    if (!(c.state.damage > 0)) throw new Error('damage not accumulated');
  }],
  ['Collision: damage is bounded to maxDamage', () => {
    const c = DA.collision.createCollision({ damageScale: 1.0, maxDamage: 1.0 });
    for (let i = 0; i < 50; i++) {
      const v = { x: 0, z: 0, vx: 50, vz: 0, yaw: 0, speed: 50 };
      c.resolve(v, [{ x: 3, z: 0, radius: 1 }]);
    }
    if (c.state.damage > 1.0 + 1e-9) throw new Error('damage exceeded max: ' + c.state.damage);
  }],
  ['Collision: no damage when vehicle is stationary', () => {
    const c = DA.collision.createCollision();
    const v = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, speed: 0 };
    const r = c.resolve(v, [{ x: 3, z: 0, radius: 1 }]);
    if (r.damageDelta !== 0) throw new Error('damage from stationary contact');
  }],
  ['Collision: grip multiplier degrades with damage', () => {
    const c = DA.collision.createCollision({ damageGripLoss: 0.6 });
    const g0 = c.gripMultiplier();
    if (Math.abs(g0 - 1) > 1e-9) throw new Error('fresh vehicle should have full grip');
    // force damage
    c.state.damage = 1.0;
    const g1 = c.gripMultiplier();
    if (!(g1 < g0)) throw new Error('grip did not degrade with damage');
    if (!(Math.abs(g1 - 0.4) < 1e-9)) throw new Error('grip multiplier wrong at full damage: ' + g1);
  }],
  ['Collision: performance multiplier degrades with damage', () => {
    const c = DA.collision.createCollision();
    c.state.damage = 0.5;
    const p = c.performanceMultiplier();
    if (!(p < 1 && p > 0)) throw new Error('performance multiplier out of range: ' + p);
  }],
  ['Collision: no collision when objects are far away', () => {
    const c = DA.collision.createCollision();
    const v = { x: 0, z: 0, vx: 5, vz: 0, yaw: 0, speed: 5 };
    const r = c.resolve(v, [{ x: 100, z: 100, radius: 1 }]);
    if (r.collided) throw new Error('false collision with distant object');
    if (v.x !== 0) throw new Error('vehicle moved despite no collision');
  }],
  ['Props: generateProps is deterministic for a chunk', () => {
    const net = DA.network.generate(DA.prng.createPRNG('p'), { half: 2000, spacing: 500 });
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'p', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const a = DA.props.generateProps(ch, { seed: 'p', propSpacing: 40, roadClear: 12 });
    const b = DA.props.generateProps(ch, { seed: 'p', propSpacing: 40, roadClear: 12 });
    if (a.length !== b.length) throw new Error('prop count differs');
    for (let i = 0; i < a.length; i++) {
      if (a[i].x !== b[i].x || a[i].z !== b[i].z || a[i].type !== b[i].type)
        throw new Error('prop placement differs at index ' + i);
    }
  }],
  ['Props: props are placed off the road (roadClear respected)', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'pr', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const props = DA.props.generateProps(ch, { seed: 'pr', propSpacing: 30, roadClear: 12 });
    for (const o of props) {
      let minDist = Infinity;
      for (const r of ch.roads) {
        const c = DA.network.closestOnPolyline(r.points, o.x, o.z);
        if (c.dist < minDist) minDist = c.dist;
      }
      if (minDist < 12 + 1) throw new Error('prop placed too close to road: ' + minDist.toFixed(1));
    }
  }],
  ['Collision: model is deterministic for identical inputs', () => {
    const a = DA.collision.createCollision();
    const b = DA.collision.createCollision();
    const v1 = { x: 0, z: 0, vx: 12, vz: 3, yaw: 0, speed: 12.4 };
    const v2 = { x: 0, z: 0, vx: 12, vz: 3, yaw: 0, speed: 12.4 };
    const o = [{ x: 4, z: 1, radius: 1 }];
    const ra = a.resolve(v1, o);
    const rb = b.resolve(v2, o);
    if (ra.damageDelta !== rb.damageDelta) throw new Error('damage not deterministic');
    if (v1.x !== v2.x || v1.vx !== v2.vx) throw new Error('response not deterministic');
  }],
];
