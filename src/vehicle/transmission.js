// DRIVE AMERICA — vehicle/transmission.js
// Drivetrain and transmission (SPEC §6.6): gear ratios, gear engagement, automatic
// and manual selection, and differential types (open / limited-slip / locking) with
// torque distribution. Deterministic and fixed-step integrable (issue #284).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.transmission = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Differential types and their torque-distribution behavior.
  const DIFF = {
    OPEN: 'open',       // equal torque to both wheels; allows speed difference
    LSD: 'lsd',         // limited-slip: biases torque to the slower (higher-grip) wheel
    LOCK: 'lock',       // locking: forces both wheels to the same speed
  };

  const DEFAULTS = {
    gears: [3.5, 2.4, 1.6, 1.1, 0.85, 0.68],  // gear ratios (descending)
    finalDrive: 3.9,                          // final drive ratio
    shiftUpRpm: 6200,                          // automatic upshift RPM
    shiftDownRpm: 3200,                        // automatic downshift RPM
    diffType: DIFF.OPEN,
    lsdBias: 0.6,                              // LSD torque bias toward slower wheel (0..1)
    drivetrainLoss: 0.12,                      // fraction of torque lost in drivetrain
    drive: 'rwd',                              // 'fwd' | 'rwd' | 'awd'
  };

  function createTransmission(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const state = {
      gear: 1,              // 0 = reverse-ish neutral; 1..gears.length = forward gears
      auto: true,           // automatic vs manual mode
      rpm: 0,               // engine RPM (derived from wheel speed + gear)
      clutchSlip: 0,        // 0 (locked) .. 1 (fully slipping)
    };

    function numGears() { return p.gears.length; }

    function gearRatio() {
      if (state.gear < 1 || state.gear > numGears()) return 0;
      return p.gears[state.gear - 1] * p.finalDrive;
    }

    // Compute engine RPM from wheel angular velocity and current gear.
    function updateRpm(wheelAngularVel) {
      const ratio = gearRatio();
      state.rpm = ratio > 0 ? (wheelAngularVel * 60) / (2 * Math.PI) * ratio : 0;
      return state.rpm;
    }

    // Automatic gear selection based on RPM.
    function autoShift(wheelAngularVel) {
      updateRpm(wheelAngularVel);
      if (state.rpm >= p.shiftUpRpm && state.gear < numGears()) {
        state.gear++;
      } else if (state.rpm <= p.shiftDownRpm && state.gear > 1) {
        state.gear--;
      }
    }

    // Manual gear selection (clamped to valid range).
    function setGear(g) {
      state.gear = Math.max(1, Math.min(numGears(), g));
    }

    function setAuto(on) { state.auto = !!on; }

    // Apply torque through the drivetrain to the driven wheels.
    // Returns the torque delivered per driven wheel (after ratio, losses, diff).
    // input: { engineTorque, wheelAngularVels: [left, right], dt }
    function apply(input) {
      const ratio = gearRatio();
      if (ratio <= 0) return { left: 0, right: 0, ratio: 0 };

      // Drivetrain torque at the wheels (after losses and gear multiplication).
      const axleTorque = input.engineTorque * ratio * (1 - p.drivetrainLoss) * (1 - state.clutchSlip * 0.5);

      // Differential torque distribution between left and right driven wheels.
      const wl = input.wheelAngularVels[0];
      const wr = input.wheelAngularVels[1];
      const speedDiff = wr - wl; // positive => left is slower

      let leftTorque, rightTorque;
      if (p.diffType === DIFF.LOCK) {
        // Lock: both wheels receive equal torque, speeds forced equal (handled by physics).
        leftTorque = axleTorque * 0.5;
        rightTorque = axleTorque * 0.5;
      } else if (p.diffType === DIFF.LSD) {
        // Limited-slip: bias torque to the slower wheel.
        const bias = p.lsdBias;
        const base = axleTorque * 0.5;
        leftTorque = base * (1 + bias * Math.sign(speedDiff));
        rightTorque = base * (1 - bias * Math.sign(speedDiff));
        // keep total torque constant
        const total = leftTorque + rightTorque;
        leftTorque = (leftTorque / total) * axleTorque;
        rightTorque = (rightTorque / total) * axleTorque;
      } else {
        // Open: equal torque regardless of speed difference.
        leftTorque = axleTorque * 0.5;
        rightTorque = axleTorque * 0.5;
      }
      return { left: leftTorque, right: rightTorque, ratio: ratio };
    }

    // Which wheels are driven (for fwd/rwd/awd). Returns corner indices [fl,fr,rl,rr].
    function drivenWheels() {
      if (p.drive === 'fwd') return [0, 1];
      if (p.drive === 'rwd') return [2, 3];
      return [0, 1, 2, 3]; // awd
    }

    function reset() { state.gear = 1; state.auto = true; state.rpm = 0; state.clutchSlip = 0; }

    return {
      state: state, params: p,
      gearRatio: gearRatio, updateRpm: updateRpm, autoShift: autoShift,
      setGear: setGear, setAuto: setAuto, apply: apply, drivenWheels: drivenWheels,
      numGears: numGears, reset: reset,
    };
  }

  return { createTransmission: createTransmission, DIFF: DIFF, DEFAULTS: DEFAULTS };
});
