// DRIVE AMERICA — vehicle/collision.js
// Collision detection, response, and damage (SPEC §6.12). Circle-vs-circle collision
// between the vehicle and roadside objects, with velocity response and progressive
// damage that degrades handling/performance. Deterministic and fixed-step (#287).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.collision = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    vehicleRadius: 2.0,     // collision radius (m)
    restitution: 0.3,       // bounce coefficient (0=dead, 1=perfect bounce)
    damageScale: 0.05,      // damage per unit of impact speed
    maxDamage: 1.0,         // 0..1 damage ceiling
    damageGripLoss: 0.6,    // grip multiplier at full damage
  };

  function createCollision(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const state = {
      damage: 0,          // 0..1 overall damage
      lastImpact: 0,      // magnitude of the most recent impact
      impactCount: 0,     // number of collisions
    };

    // Detect and resolve collisions with a list of objects.
    // vehicle: {x, z, vx, vz, yaw, speed}
    // objects: [{x, z, radius}]
    // Returns {impact, collided, damageDelta}
    function resolve(vehicle, objects) {
      const vr = p.vehicleRadius;
      let impact = 0;
      let collided = false;

      for (const obj of objects) {
        const dx = vehicle.x - obj.x;
        const dz = vehicle.z - obj.z;
        const dist = Math.hypot(dx, dz);
        const minDist = vr + obj.radius;
        if (dist < minDist && dist > 1e-6) {
          collided = true;
          // collision normal (from object to vehicle)
          const nx = dx / dist, nz = dz / dist;
          // relative velocity along the normal
          const rvx = vehicle.vx, rvz = vehicle.vz;
          const relVel = rvx * nx + rvz * nz;
          // only respond if moving toward the object
          if (relVel < 0) {
            const impactMag = Math.abs(relVel);
            if (impactMag > impact) impact = impactMag;
            // resolve: push vehicle out and reflect velocity with restitution
            const overlap = minDist - dist;
            vehicle.x += nx * overlap;
            vehicle.z += nz * overlap;
            // reflect and dampen the normal component
            const j = -(1 + p.restitution) * relVel;
            vehicle.vx += j * nx;
            vehicle.vz += j * nz;
            // also reduce tangential velocity (friction on impact)
            const tx = -nz, tz = nx;
            const tang = vehicle.vx * tx + vehicle.vz * tz;
            vehicle.vx -= tang * 0.2 * tx;
            vehicle.vz -= tang * 0.2 * tz;
          }
        }
      }

      // Accumulate damage from the impact.
      const damageDelta = impact > 0 ? Math.min(p.damageScale * impact, p.maxDamage - state.damage) : 0;
      state.damage = Math.min(p.maxDamage, state.damage + damageDelta);
      if (impact > 0) {
        state.lastImpact = impact;
        state.impactCount++;
      }
      return { impact: impact, collided: collided, damageDelta: damageDelta };
    }

    // Damage-dependent grip multiplier (SPEC §6.12 damage-dependent handling).
    function gripMultiplier() {
      return 1 - p.damageGripLoss * state.damage;
    }

    // Damage-dependent performance multiplier (max power/speed).
    function performanceMultiplier() {
      return 1 - 0.4 * state.damage;
    }

    function reset() {
      state.damage = 0; state.lastImpact = 0; state.impactCount = 0;
    }

    return {
      state: state, params: p,
      resolve: resolve, gripMultiplier: gripMultiplier, performanceMultiplier: performanceMultiplier,
      reset: reset,
    };
  }

  return { createCollision: createCollision, DEFAULTS: DEFAULTS };
});
