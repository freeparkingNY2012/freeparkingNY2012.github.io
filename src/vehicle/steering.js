// Drive America — steering geometry and driver input (task 4.1.5.1).
// Steering ratio, lock limits, Ackermann approximation, self-aligning
// torque, and steering state. DOM-free signal generation.
DA.vehicleSteering = (function () {
  "use strict";

  const DEFAULTS = {
    maxSteerAngle: 0.6,     // rad (~34 deg) at full lock
    ratio: 14.0,            // steering ratio: wheel angle = wheelInput * ratio
    selfAlignCoefficient: 0.35, // how strongly the wheel returns to center
    casterTrail: 0.08,      // caster trail length (m), affects self-align
  };

  // Create a steering model from parameters.
  function createSteering(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      maxSteerAngle: p.maxSteerAngle,
      ratio: p.ratio,
      selfAlignCoefficient: p.selfAlignCoefficient,
      casterTrail: p.casterTrail,
      // Steering state: current front wheel angle (radians).
      wheelAngle: 0,
      // Driver input: -1..1 (full left .. full right).
      input: 0,
    };
  }

  // Clamp an angle to the lock limits.
  function clampAngle(angle, maxAngle) {
    const max = maxAngle === undefined ? DEFAULTS.maxSteerAngle : maxAngle;
    return Math.max(-max, Math.min(max, angle));
  }

  // Convert driver input (-1..1) to a wheel angle at the lock limits.
  // The angle maps linearly from full-left to full-right input; the
  // ratio parameter scales the response rate in update(), not the angle.
  function wheelAngleFromInput(input, steering) {
    return clampAngle(input * steering.maxSteerAngle, steering.maxSteerAngle);
  }

  // Apply driver input to the steering state and advance one step with
  // self-aligning torque toward the target angle.
  // dt: timestep in seconds.
  function update(steering, input, dt) {
    steering.input = Math.max(-1, Math.min(1, input));
    const target = wheelAngleFromInput(steering.input, steering);
    // Self-aligning torque pulls the wheel toward the target (which is
    // the straight-ahead position when the driver releases the wheel).
    const error = target - steering.wheelAngle;
    const alignRate = steering.selfAlignCoefficient / Math.max(1e-6, dt);
    // Limit the correction rate to keep the response stable.
    const maxRate = 8.0 * dt;
    const correction = Math.max(-maxRate, Math.min(maxRate, error * alignRate * dt));
    steering.wheelAngle = clampAngle(steering.wheelAngle + correction, steering.maxSteerAngle);
    return steering;
  }

  // Self-aligning torque magnitude at a given wheel angle: strongest at
  // full lock, zero at center.
  function selfAlignTorque(wheelAngle, steering) {
    return -steering.selfAlignCoefficient * steering.casterTrail * wheelAngle;
  }

  // Ackermann approximation: the inner wheel turns tighter than the outer
  // wheel in a turn. Given the vehicle's turning radius (m, positive =
  // left), compute the inner and outer front wheel angles.
  function ackermann(wheelbase, trackWidth, turningRadius) {
    if (Math.abs(turningRadius) < 1e-9) {
      return { inner: 0, outer: 0 };
    }
    // Inner and outer wheel radii from the vehicle centerline.
    const halfTrack = trackWidth / 2;
    const innerRadius = Math.abs(turningRadius) - halfTrack;
    const outerRadius = Math.abs(turningRadius) + halfTrack;
    const inner = Math.atan(wheelbase / Math.max(1e-6, innerRadius));
    const outer = Math.atan(wheelbase / Math.max(1e-6, outerRadius));
    if (turningRadius < 0) {
      return { inner: -inner, outer: -outer };
    }
    return { inner, outer };
  }

  // Steering geometry: per-wheel angles for a given steering wheel angle
  // (average of inner/outer) using the Ackermann approximation.
  function wheelAngles(steering, wheelbase, trackWidth) {
    // The average front-wheel angle corresponds to the turning radius
    // implied by the steering wheel angle.
    const avg = steering.wheelAngle;
    if (Math.abs(avg) < 1e-9) {
      return { left: 0, right: 0 };
    }
    // Turning radius from the average angle: R = wheelbase / tan(avg).
    const radius = wheelbase / Math.tan(avg);
    const ack = ackermann(wheelbase, trackWidth, radius);
    if (avg >= 0) {
      // Steering right: inner = left wheel? Convention: positive angle
      // means turning right; the right wheel is inner.
      return { left: ack.outer, right: ack.inner };
    }
    return { left: ack.inner, right: ack.outer };
  }

  return {
    DEFAULTS,
    createSteering,
    clampAngle,
    wheelAngleFromInput,
    update,
    selfAlignTorque,
    ackermann,
    wheelAngles,
  };
})();
