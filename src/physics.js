// Pure longitudinal + bicycle-yaw vehicle model. No three.js, no DOM —
// fully unit-testable. Angles in radians, speeds m/s, forces/impluse in SI.
// This is a coherent arcade-sim model (SPEC §10): same model across depth
// profiles; profiles change assists (ABS/TCS), steering smoothing and damage.

export const SURFACES = {
  asphalt: { mu: 1.0, rolling: 0.012, label: 'Asphalt' },
  wet: { mu: 0.55, rolling: 0.016, label: 'Wet asphalt' },
  gravel: { mu: 0.6, rolling: 0.05, label: 'Gravel shoulder' },
  grass: { mu: 0.45, rolling: 0.09, label: 'Grass' },
  desert: { mu: 0.55, rolling: 0.06, label: 'Desert sand' },
};

export function createVehicleState(spec) {
  return {
    speed: 0,            // signed longitudinal speed m/s (>=0 forward model)
    gear: 1,             // 1..gears.length, 0 = neutral, -1 = reverse
    rpm: spec.idleRpm,
    steering: 0,         // -1..1 smoothed steer input
    yawRate: 0,          // rad/s
    heading: 0,          // rad
    x: 0, z: 0,
    wheelSpin: 0,        // rad, for visuals
    throttle: 0, brake: 0,
    slip: 0,             // lateral slip proxy 0..1 (TCS reacts to it)
    brakeTemp: 0.25,     // 0 cold .. 1 overheated (fades brakes)
    prevAccel: 0,        // m/s^2 from previous substep (load transfer)
    axleLoadF: 0.5, axleLoadR: 0.5, // dynamic axle load fractions (sum 1)
    distance: 0,
    topSpeedSeen: 0,
    wheelLoads: { fl: 0.25, fr: 0.25, rl: 0.25, rr: 0.25 }, // per-corner shares (sum 1)
  };
}

// Engine torque curve: fraction of peak between idle and redline (bell-ish).
export function torqueFactor(rpm, spec) {
  const t = (rpm - spec.idleRpm) / Math.max(1, spec.redlineRpm - spec.idleRpm);
  const c = Math.max(0, Math.min(1, t));
  return 0.45 + 0.65 * Math.sin(Math.min(1.15, c * 1.25) * Math.PI * 0.62);
}

export function rpmForSpeed(spec, gearIdx, speedAbs) {
  // gearIdx 0-based forward gear
  const ratio = spec.gears[Math.max(0, Math.min(spec.gears.length - 1, gearIdx))];
  const wheelRpm = (speedAbs / Math.max(0.05, spec.wheelRadius)) * 60 / (2 * Math.PI);
  const engineRpm = wheelRpm * ratio * spec.finalDrive;
  return Math.max(spec.idleRpm, Math.min(spec.redlineRpm * 1.08, engineRpm));
}

/**
 * Step one vehicle. input: {throttle 0..1, brake 0..1, steer -1..1,
 * handbrake bool, shiftUp bool, shiftDown bool, manual bool, reverse bool}
 * assists: {abs, tcs, autoShift}
 * surface: SURFACES entry. dt seconds (caller substeps at 120 Hz).
 */
export function stepVehicle(state, spec, input, dt, surface, assists = {}, grade = 0) {
  const abs = assists.abs !== false, tcs = assists.tcs !== false, auto = assists.autoShift !== false;
  // PHY-RDS: road grade (rise/run along travel, + = uphill), clamped sane.
  const gradeC = Number.isFinite(grade) ? Math.max(-0.35, Math.min(0.35, grade)) : 0;
  state.throttle = input.throttle || 0;
  state.brake = input.brake || 0;

  // Steering smoothing + speed-sensitive lock (helps stability at speed).
  const speedAbsPre = Math.abs(state.speed);
  const steerTarget = Math.max(-1, Math.min(1, input.steer || 0));
  const steerRate = 6.0;
  state.steering += Math.max(-steerRate * dt, Math.min(steerRate * dt, steerTarget - state.steering));
  const lockAtSpeed = 0.55 / (1 + speedAbsPre * 0.045); // rad road-wheel
  const roadWheel = state.steering * lockAtSpeed;

  // Gearbox
  if (input.manual) {
    if (input.shiftUp && state.gear >= 1 && state.gear < spec.gears.length) state.gear++;
    if (input.shiftDown && state.gear > 1) state.gear--;
    if (input.reverse) state.gear = -1;
    else if (state.gear === -1 && state.throttle > 0.05 && state.speed > -0.5) state.gear = 1;
  } else {
    if (input.reverse && speedAbsPre < 1) state.gear = -1;
    else if (state.gear === -1 && (input.throttle > 0.05 || state.brake < 0.05)) state.gear = 1;
    else if (state.gear === 0) state.gear = 1;
  }
  if (input.brake > 0.1 && state.gear === -1 && state.speed < 0) { /* braking while reversing */ }
  if (auto && state.gear >= 1) {
    const r = rpmForSpeed(spec, state.gear - 1, speedAbsPre);
    if (r > spec.redlineRpm * 0.92 && state.gear < spec.gears.length) state.gear++;
    else if (r < spec.idleRpm * 1.45 && state.gear > 1 && state.throttle < 0.85) state.gear--;
  }

  // Dynamic axle loads from previous substep's longitudinal acceleration
  // (task 4.2.2.1): accelerating shifts load rearward, braking forward.
  // Driven-axle load then modulates the grip limit below — RWD squat gains
  // bite, FWD launch loses it, exactly as weight transfer behaves.
  const wheelbasePre = Math.max(2.2, spec.length * 0.58);
  const cgHeight = 0.42 + spec.height * 0.25;
  const staticF = spec.weightFront ?? (spec.drivetrain === 'FWD' ? 0.58 : spec.drivetrain === 'RWD' ? 0.50 : 0.54);
  const lonTransfer = Math.max(-0.28, Math.min(0.28, (state.prevAccel * cgHeight) / (9.81 * wheelbasePre)));
  const gradeLoad = (cgHeight * gradeC) / wheelbasePre; // climbing shifts load rearward
  state.axleLoadF = Math.max(0.2, Math.min(0.8, staticF - lonTransfer - gradeLoad));
  state.axleLoadR = 1 - state.axleLoadF;
  // Per-corner loads (task 4.2.6.1, #102): axle load ± lateral transfer.
  // Lateral transfer per axle = axleLoad × (a_lat·h / (track·g)), sign sets the
  // loaded side. Track estimated from body width (no per-model track data).
  const track = Math.max(1.2, spec.width * 0.83);
  const latA = state.yawRate * state.speed;
  const latShift = Math.max(-0.6, Math.min(0.6, (latA * cgHeight) / (track * 9.81)));
  const clampLoad = (w) => Math.max(0.02, Math.min(0.49, w));
  const sF = state.axleLoadF / 2, sR = state.axleLoadR / 2;
  const tF = state.axleLoadF * latShift, tR = state.axleLoadR * latShift;
  const raw = {
    fl: clampLoad(sF - tF), fr: clampLoad(sF + tF),
    rl: clampLoad(sR - tR), rr: clampLoad(sR + tR),
  };
  // Renormalize so the four corners always sum to total weight (clamping breaks it).
  const sum = raw.fl + raw.fr + raw.rl + raw.rr;
  state.wheelLoads = { fl: raw.fl / sum, fr: raw.fr / sum, rl: raw.rl / sum, rr: raw.rr / sum };
  const drivenFactor = spec.drivetrain === 'FWD' ? state.axleLoadF * 2
    : spec.drivetrain === 'RWD' ? state.axleLoadR * 2 : 1.0;

  // Drivetrain force
  let driveForce = 0;
  const gearIdx = state.gear >= 1 ? state.gear - 1 : 0;
  const ratio = state.gear === -1 ? 2.8 : (spec.gears[gearIdx] || 1);
  const engineRpm = state.gear >= 1 ? rpmForSpeed(spec, gearIdx, speedAbsPre)
    : state.gear === -1 ? Math.max(spec.idleRpm, speedAbsPre * 320)
    : spec.idleRpm;
  state.rpm += (engineRpm - state.rpm) * Math.min(1, dt * 10);
  if (state.throttle > 0.02 && state.gear !== 0) {
    const tq = spec.torqueNm * torqueFactor(state.rpm, spec) * state.throttle;
    driveForce = tq * ratio * spec.finalDrive / Math.max(0.05, spec.wheelRadius);
    if (state.gear === -1) driveForce = -Math.abs(driveForce) * 0.55;
    // Launch wheelspin proxy when torque overwhelms grip (TCS cuts it).
    const gripLimit = surface.mu * spec.grip * (spec.mass * 9.81) * 0.62 * (0.55 + 0.45 * drivenFactor);
    let slip = Math.max(0, Math.abs(driveForce) - gripLimit) / Math.max(1, gripLimit);
    slip = Math.min(1, slip);
    // Wheelspin wastes drive force; TCS cuts it harder (at the cost of the
    // same excess torque, but keeps slip small so more grip stays usable).
    driveForce *= (1 - slip * 0.55);
    if (tcs) { driveForce *= (1 - slip * 0.35); slip *= 0.35; }
    state.slip += (slip - state.slip) * Math.min(1, dt * 8);
    driveForce *= (spec.drivetrain === 'FWD' ? 0.92 : spec.drivetrain === 'AWD' ? 1.05 : 1.0);
  }

  // Brakes with simple fade + ABS modelled as force cap (no lock-up skid).
  const brakeHeat = Math.min(1, state.brakeTemp);
  let brakeForce = state.brake * spec.brakeForce * (1 - brakeHeat * 0.45);
  if (input.handbrake) brakeForce += spec.brakeForce * 0.55;
  if (abs) brakeForce = Math.min(brakeForce, surface.mu * spec.grip * spec.mass * 9.81 * 0.95);

  // Resistances: aero drag + rolling + slope (PHY-RDS: m·g·grade along travel).
  const v = state.speed;
  const aero = 0.5 * 1.225 * spec.dragCd * spec.frontalArea * v * Math.abs(v);
  const rolling = surface.rolling * spec.mass * 9.81 * Math.sign(v || 1) * (v !== 0 ? 1 : 0);
  let net = driveForce - aero - rolling - spec.mass * 9.81 * gradeC;
  // Brake opposes motion (or prevents reverse creep when in D).
  if (v > 0.05) net -= brakeForce;
  else if (v < -0.05) net += brakeForce;
  else if (state.throttle < 0.05) {
    // Standstill: brakes/handbrake hold on a grade; otherwise creep downhill.
    const holding = input.handbrake || (state.brake > 0.25);
    if (holding || Math.abs(gradeC) < 5e-4) net = 0;
  }

  state.prevAccel = net / spec.mass;
  state.speed += (net / spec.mass) * dt;
  if (Math.abs(state.speed) < 0.06 && state.throttle < 0.05 && state.gear !== -1 && Math.abs(gradeC) < 5e-4) state.speed = 0;
  if (state.speed > 0 && state.gear === -1 && state.brake < 0.05 && state.throttle < 0.05) state.speed = Math.max(0, state.speed - 4 * dt);

  // Bicycle yaw: yawRate from road-wheel angle & wheelbase.
  const wheelbase = Math.max(2.2, spec.length * 0.58);
  const desiredYaw = state.speed !== 0 ? (state.speed / wheelbase) * Math.tan(roadWheel) : 0;
  const handbrakeFactor = input.handbrake && speedAbsPre > 3 ? 0.35 : 1;
  state.yawRate += (desiredYaw * (2 - handbrakeFactor) - state.yawRate) * Math.min(1, dt * 7);
  state.heading += state.yawRate * dt;

  state.x += Math.sin(state.heading) * state.speed * dt;
  state.z += Math.cos(state.heading) * state.speed * dt;
  state.distance += Math.abs(state.speed) * dt;
  state.topSpeedSeen = Math.max(state.topSpeedSeen, Math.abs(state.speed));
  state.wheelSpin += (state.speed / spec.wheelRadius) * dt;

  // Brake cooling/heating proxy.
  const heatIn = state.brake * Math.min(1, speedAbsPre / 30) * dt * 0.12;
  const heatOut = dt * 0.05 * (0.3 + Math.min(1, speedAbsPre / 40));
  state.brakeTemp = Math.max(0.12, Math.min(1, state.brakeTemp + heatIn - heatOut));
  return state;
}

export function speedKmh(s) { return s * 3.6; }
export function speedMph(s) { return s * 2.23694; }
