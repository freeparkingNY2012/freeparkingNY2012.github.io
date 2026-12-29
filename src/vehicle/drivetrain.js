// Drive America — gear ratios, transmissions, and differentials
// (task 4.1.7.1). Manual/automatic/sequential behavior, clutch engagement,
// differential types, and torque distribution. DOM-free.
DA.vehicleDrivetrain = (function () {
  "use strict";

  const DEFAULTS = {
    gearRatios: [3.5, 2.2, 1.5, 1.0, 0.75, 0.55],
    finalDrive: 3.5,
    type: "manual", // manual | automatic | sequential
    clutchEngagement: 0.8, // how quickly the clutch locks (1/s)
    diffType: "open", // open | limited-slip | locked
    lsdLock: 0.6,    // limited-slip locking strength (0..1)
  };

  // Create a drivetrain model from parameters.
  function createDrivetrain(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      gearRatios: (p.gearRatios || DEFAULTS.gearRatios).slice(),
      finalDrive: p.finalDrive,
      // `transmission` is the name used by the vehicle parameter tables; `type`
      // is the internal field. Accept either so the gearbox is never silently
      // left in first.
      type: p.type || p.transmission || DEFAULTS.type,
      clutchEngagement: p.clutchEngagement,
      diffType: p.diffType,
      lsdLock: p.lsdLock,
      gear: 1,              // 1-based current gear
      clutchLock: 0,        // 0 = fully disengaged, 1 = fully locked
      wheelSpeed: 0,        // average wheel angular speed (rad/s)
      leftWheelSpeed: 0,
      rightWheelSpeed: 0,
    };
  }

  // Total ratio at a gear: gear ratio times final drive.
  function totalRatio(drivetrain, gear) {
    const g = gear === undefined ? drivetrain.gear : gear;
    const ratio = drivetrain.gearRatios[Math.max(0, Math.min(drivetrain.gearRatios.length - 1, g - 1))];
    return ratio * drivetrain.finalDrive;
  }

  // Engine torque to wheel torque at a gear, multiplied by the clutch
  // lock fraction.
  function wheelTorque(drivetrain, engineTorque, gear) {
    const ratio = totalRatio(drivetrain, gear);
    return engineTorque * ratio * drivetrain.clutchLock;
  }

  // Engine RPM from wheel speed (rad/s) and gear: rpm = wheelSpeed * ratio
  // * 60 / (2π).
  function engineRpmFromWheel(drivetrain, wheelSpeed, gear) {
    const ratio = totalRatio(drivetrain, gear);
    return (wheelSpeed * ratio * 60) / (2 * Math.PI);
  }

  // Shift gear up or down, clamped to the available range.
  function shift(drivetrain, direction) {
    const next = drivetrain.gear + direction;
    if (next < 1) return drivetrain;
    if (next > drivetrain.gearRatios.length) return drivetrain;
    drivetrain.gear = next;
    return drivetrain;
  }

  // Automatic transmission: choose a gear from the engine RPM and
  // throttle, upshifting at high RPM and downshifting under load.
  // Returns the gear number chosen.
  function automaticGear(drivetrain, rpm, throttle, upshiftRpm, downshiftRpm) {
    const up = upshiftRpm === undefined ? 5800 : upshiftRpm;
    const down = downshiftRpm === undefined ? 3500 : downshiftRpm;
    if (rpm >= up && drivetrain.gear < drivetrain.gearRatios.length) {
      drivetrain.gear++;
    } else if (rpm <= down && drivetrain.gear > 1) {
      drivetrain.gear--;
    }
    return drivetrain.gear;
  }

  // Sequential transmission: upshift/downshift via explicit commands.
  function sequentialShift(drivetrain, command) {
    if (command === "up") return shift(drivetrain, 1);
    if (command === "down") return shift(drivetrain, -1);
    return drivetrain;
  }

  // Advance the clutch lock toward full engagement (semi-implicit).
  function updateClutch(drivetrain, engaged, dt) {
    const rate = drivetrain.clutchEngagement;
    const target = engaged ? 1 : 0;
    const t = 1 - Math.exp(-rate * dt);
    drivetrain.clutchLock += (target - drivetrain.clutchLock) * t;
    drivetrain.clutchLock = Math.max(0, Math.min(1, drivetrain.clutchLock));
    return drivetrain;
  }

  // Torque distribution from the differential type.
  // torque: input torque to the differential; left/right wheel speeds
  // determine the split. Returns { left, right } torque fractions.
  function distributeTorque(drivetrain, torque, leftSpeed, rightSpeed) {
    drivetrain.leftWheelSpeed = leftSpeed;
    drivetrain.rightWheelSpeed = rightSpeed;
    drivetrain.wheelSpeed = (leftSpeed + rightSpeed) / 2;
    if (drivetrain.diffType === "locked") {
      // Locked differential: equal torque to both wheels regardless of speed.
      return { left: torque / 2, right: torque / 2 };
    }
    if (drivetrain.diffType === "limited-slip") {
      // Limited-slip: bias toward the slower (higher-load) wheel.
      const speedDiff = Math.abs(leftSpeed - rightSpeed);
      const bias = drivetrain.lsdLock * Math.min(1, speedDiff / 2.0);
      const faster = leftSpeed > rightSpeed ? "left" : "right";
      const slower = faster === "left" ? "right" : "left";
      const split = 0.5 - bias / 2;
      return {
        left: faster === "left" ? torque * split : torque * (1 - split),
        right: faster === "right" ? torque * split : torque * (1 - split),
      };
      void slower;
    }
    // Open differential: torque goes to the wheel with the least
    // resistance (the faster-spinning wheel gets more torque share).
    const speedDiff = Math.abs(leftSpeed - rightSpeed);
    const bias = Math.min(0.5, speedDiff / 4.0) * (leftSpeed >= rightSpeed ? 1 : -1);
    const leftFrac = 0.5 + bias;
    return { left: torque * leftFrac, right: torque * (1 - leftFrac) };
  }

  // Brake torque distribution (open diff: each wheel brakes independently).
  function brakeDistribution(drivetrain, totalBrake) {
    // Braking is applied evenly; differentials do not redirect brake torque.
    return { left: totalBrake / 2, right: totalBrake / 2 };
  }

  return {
    DEFAULTS,
    createDrivetrain,
    totalRatio,
    wheelTorque,
    engineRpmFromWheel,
    shift,
    automaticGear,
    sequentialShift,
    updateClutch,
    distributeTorque,
    brakeDistribution,
  };
})();
