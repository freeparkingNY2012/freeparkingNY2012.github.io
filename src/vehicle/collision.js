// Drive America — collision detection and damage (task 4.1.10.1).
// Vehicle-world and vehicle-vehicle collision detection, response, damage
// accumulation, and damage-dependent handling modifiers. DOM-free; no
// debris physics.
DA.vehicleCollision = (function () {
  "use strict";

  const DEFAULTS = {
    damagePerUnitSpeed: 0.002,  // damage per m/s of impact
    damageCap: 1.0,             // full destruction
    collisionRestitution: 0.3,  // bounce factor
    frictionLoss: 0.15,         // speed lost on impact
    handlingDegradation: 0.8,   // max handling loss at full damage
  };

  // Create a collision/damage model for a vehicle.
  function createCollision(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      damagePerUnitSpeed: p.damagePerUnitSpeed,
      damageCap: p.damageCap,
      collisionRestitution: p.collisionRestitution,
      frictionLoss: p.frictionLoss,
      handlingDegradation: p.handlingDegradation,
      damage: 0,            // 0 = pristine, 1 = destroyed
      lastImpactSpeed: 0,
      impactCount: 0,
    };
  }

  // Simple circle-vs-circle collision check (vehicle-vehicle or against
  // circular obstacles). Returns { colliding, depth, normal } or null.
  // a/b: { x, z, radius }.
  function circleVsCircle(a, b) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    const minDist = a.radius + b.radius;
    // Touching circles count as a zero-depth contact.
    if (dist > minDist || dist < 1e-9) return null;
    const depth = minDist - dist;
    return { colliding: true, depth, normal: [dx / dist, dz / dist], dist };
  }

  // Resolve a circle-vs-circle collision: positional correction plus a
  // velocity response scaled by the restitution.
  // a: { x, z, vx, vz } — mutated in place. b is treated as static mass.
  function resolveCollision(a, b, collision) {
    const hit = circleVsCircle(a, b);
    if (!hit) return null;
    // Positional correction: push a out along the normal by the depth.
    a.x -= hit.normal[0] * hit.depth;
    a.z -= hit.normal[1] * hit.depth;
    // Velocity response: reflect and dampen along the normal.
    const vn = a.vx * hit.normal[0] + a.vz * hit.normal[1];
    if (vn < 0) {
      const e = collision.collisionRestitution;
      const impulse = -(1 + e) * vn;
      a.vx += impulse * hit.normal[0];
      a.vz += impulse * hit.normal[1];
    }
    // Friction loss: reduce tangential speed.
    const speed = Math.hypot(a.vx, a.vz);
    if (speed > 1e-9) {
      const loss = 1 - collision.frictionLoss;
      a.vx *= loss;
      a.vz *= loss;
    }
    return hit;
  }

  // Vehicle-world collision: against a flat road boundary or a terrain
  // obstacle modeled as a vertical wall segment. Segment: { ax, az, bx, bz,
  // normal: [nx, nz] } pointing outward. Vehicle: { x, z, radius }.
  // Returns { colliding, depth, normal } or null.
  function collideSegment(vehicle, segment) {
    // Distance from the vehicle center to the segment line.
    const ax = segment.bx - segment.ax;
    const az = segment.bz - segment.az;
    const bx = vehicle.x - segment.ax;
    const bz = vehicle.z - segment.az;
    const lenSq = ax * ax + az * az;
    if (lenSq < 1e-12) return null;
    let t = (bx * ax + bz * az) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const px = segment.ax + t * ax;
    const pz = segment.az + t * az;
    const dx = vehicle.x - px;
    const dz = vehicle.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist >= vehicle.radius) return null;
    // Normal points from the segment toward the vehicle (inward).
    const nx = dist < 1e-9 ? segment.normal[0] : dx / dist;
    const nz = dist < 1e-9 ? segment.normal[1] : dz / dist;
    return { colliding: true, depth: vehicle.radius - dist, normal: [nx, nz], dist };
  }

  // Resolve a vehicle-world collision against a segment: push the vehicle
  // out and reflect its velocity. Mutates vehicle { x, z, vx, vz }.
  function resolveSegment(vehicle, segment, collision) {
    const hit = collideSegment(vehicle, segment);
    if (!hit) return null;
    vehicle.x += hit.normal[0] * hit.depth;
    vehicle.z += hit.normal[1] * hit.depth;
    const vn = vehicle.vx * hit.normal[0] + vehicle.vz * hit.normal[1];
    if (vn < 0) {
      const e = collision.collisionRestitution;
      const impulse = -(1 + e) * vn;
      vehicle.vx += impulse * hit.normal[0];
      vehicle.vz += impulse * hit.normal[1];
    }
    vehicle.vx *= 1 - collision.frictionLoss;
    vehicle.vz *= 1 - collision.frictionLoss;
    return hit;
  }

  // Accumulate damage from an impact at a given speed.
  function accumulateDamage(collision, impactSpeed) {
    const impact = Math.max(0, Math.abs(impactSpeed));
    collision.damage = Math.min(collision.damageCap, collision.damage + impact * collision.damagePerUnitSpeed);
    collision.lastImpactSpeed = impact;
    collision.impactCount++;
    return collision.damage;
  }

  // Handling modifier from damage: full damage reduces handling capability
  // by the degradation factor; pristine vehicles keep full handling.
  function handlingModifier(collision) {
    return 1 - collision.damage * collision.handlingDegradation;
  }

  // Steering/handling response scaled by the damage modifier.
  function applyHandlingModifier(value, collision) {
    return value * handlingModifier(collision);
  }

  // Whether the vehicle is still drivable.
  function isDrivable(collision) {
    return collision.damage < collision.damageCap;
  }

  // Reset damage to pristine.
  function resetDamage(collision) {
    collision.damage = 0;
    collision.lastImpactSpeed = 0;
    collision.impactCount = 0;
    return collision;
  }

  // Tunnel check: at a given speed and timestep, the distance traveled must
  // not exceed the collision radius, otherwise the collision would be missed.
  // Returns true when sub-stepping is needed.
  function needsSubstep(speed, dt, radius) {
    return speed * dt > radius;
  }

  return {
    DEFAULTS,
    createCollision,
    circleVsCircle,
    resolveCollision,
    collideSegment,
    resolveSegment,
    accumulateDamage,
    handlingModifier,
    applyHandlingModifier,
    isDrivable,
    resetDamage,
    needsSubstep,
  };
})();
