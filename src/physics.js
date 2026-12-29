// Pure longitudinal + bicycle-yaw vehicle model. No three.js, no DOM —
// fully unit-testable. Angles in radians, speeds m/s, forces/impluse in SI.
// This is a coherent arcade-sim model (SPEC §10): same model across depth
// profiles; profiles change assists (ABS/TCS), steering smoothing and damage.

import { damageFactors } from './damage.js';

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
    tyreTemp: 0.4,       // 0 cold .. 1 overheated (task 4.9.2.1 proxy)
    tyreWear: 0,         // 0 new .. 1 fully worn (lifetime, this session)
    coolantTemp: 0.3,    // 0 cold .. 1 overheated (task 4.9.2.1 proxy)
    engineDamage: 0,     // 0 pristine .. 1 wrecked engine (task 4.10.2.2)
    overheatStall: false, // latched power cut until coolant < 0.7 (4.10.2.2)
    overheatTimer: 0,    // seconds sustained at coolant >= 0.98
    prevAccel: 0,        // m/s^2 from previous substep (load transfer)
    axleLoadF: 0.5, axleLoadR: 0.5, // dynamic axle load fractions (sum 1)
    suspTravel: [0.07, 0.07, 0.07, 0.07], // per-wheel compression m (FL FR RL RR)
    suspVel: [0, 0, 0, 0],               // compression velocity m/s
    suspPitch: 0, suspRoll: 0,           // derived body angles (rad) for renderer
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
// Suspension targets (task 4.2.2.1 remainder, issue #10): per-wheel
// compression targets from dynamic axle loads plus optional per-wheel
// ground-height offsets (env.ground = [FL,FR,RL,RR] metres relative to
// the chassis centre plane; higher ground = more compression).
export const SUSP_REST = 0.07;   // m, static deflection at nominal load
export const SUSP_MAX = 0.24;    // m, bump-stop limit
export function suspensionTargets(state, spec, ground = null) {
  const staticF = spec.weightFront ?? (spec.drivetrain === 'FWD' ? 0.58 : spec.drivetrain === 'RWD' ? 0.50 : 0.54);
  const loadFrac = [state.axleLoadF / 2, state.axleLoadF / 2, state.axleLoadR / 2, state.axleLoadR / 2];
  const nominal = [staticF / 2, staticF / 2, (1 - staticF) / 2, (1 - staticF) / 2];
  return loadFrac.map((f, i) => {
    const bump = ground && Number.isFinite(ground[i]) ? ground[i] : 0;
    return Math.max(0, Math.min(SUSP_MAX, SUSP_REST * (f / Math.max(0.05, nominal[i])) + bump));
  });
}

/**
 * Step one vehicle. input: {throttle 0..1, brake 0..1, steer -1..1,
 * handbrake bool, shiftUp bool, shiftDown bool, manual bool, reverse bool}
 * assists: {abs, tcs, autoShift}
 * surface: SURFACES entry. dt seconds (caller substeps at 120 Hz).
 * env (optional): {ground: [FL,FR,RL,RR] relative wheel ground heights m,
 * damage: 0..1 impact damage derating grip/power (task 4.10.2.1)}
 */

// Tyre load sensitivity (task 4.2.2.1 remainder, issue #10): real tyres
// lose peak grip coefficient as vertical load rises (mu ~ load^-0.15),
// so an overloaded axle gains less than linear load transfer suggests.
// loadRatio = actual axle load / static axle load. 1.0 at rest.
export function tyreLoadSensitivity(loadRatio) {
  const r = Math.max(0.2, Math.min(3, Number.isFinite(loadRatio) ? loadRatio : 1));
  return Math.max(0.8, Math.min(1.08, Math.pow(r, -0.15)));
}

// Tyre temperature/wear + engine cooling (task 4.9.2.1): bounded arcade
// proxies, same style as brakeTemp. Tyres grip best in a warm window;
// cold or overheated rubber and worn tread all cost grip. Coolant above
// 0.8 derates engine power (limp protection) instead of failing outright.
export function tyreGripFactor(tyreTemp, tyreWear) {
  const t = Math.max(0, Math.min(1, Number.isFinite(tyreTemp) ? tyreTemp : 0.5));
  const w = Math.max(0, Math.min(1, Number.isFinite(tyreWear) ? tyreWear : 0));
  let windowF;
  if (t < 0.45) windowF = 0.88 + 0.12 * (t / 0.45);                 // cold rubber
  else if (t <= 0.7) windowF = 1;                                   // operating window
  else windowF = Math.max(0.82, 1 - (t - 0.7) * 0.6);               // overheated/greasy
  return Math.max(0.65, Math.min(1, windowF * (1 - 0.18 * w)));
}
export function engineTempFactor(coolantTemp) {
  const c = Math.max(0, Math.min(1, Number.isFinite(coolantTemp) ? coolantTemp : 0.3));
  return c <= 0.8 ? 1 : Math.max(0.7, 1 - (c - 0.8) * 1.5);
}

// Mechanical failures v1 (task 4.10.2.2, SPEC §6.12 "Engine overheating
// and failure" + "Over-revving damage"): sustained over-revving under
// throttle accumulates engine damage; sustained max coolant latches an
// overheat stall (near-zero power) until the engine cools. Other
// component failures (gearbox/diff/steering/brakes) remain deferred.
function clamp01v(v, dflt = 0) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : dflt));
}
export function overRevRate(rpm, spec, throttle) {
  if (!Number.isFinite(rpm) || !spec || !(throttle > 0.3)) return 0;
  const line = spec.redlineRpm * 1.02;
  if (!(line > 0) || rpm <= line) return 0;
  return Math.min(0.08, 0.015 + (rpm / line - 1) * 0.25);
}
export function engineDamageFactor(engineDamage) {
  return 1 - 0.5 * clamp01v(engineDamage);
}
export function overheatStallFactor(state) {
  return state && state.overheatStall ? 0.05 : 1;
}

export function stepVehicle(state, spec, input, dt, surface, assists = {}, env = null) {
  const abs = assists.abs !== false, tcs = assists.tcs !== false, auto = assists.autoShift !== false;
  // PHY-RDS: road grade (rise/run along travel, + = uphill), clamped sane.
  const gradeArg = env && env.grade;
  const gradeC = Number.isFinite(gradeArg) ? Math.max(-0.35, Math.min(0.35, gradeArg)) : 0;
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
  {
    const track = Math.max(1.2, spec.width * 0.83);
    const latA = state.yawRate * state.speed;
    const latShift = Math.max(-0.6, Math.min(0.6, (latA * cgHeight) / (track * 9.81)));
    const clampLoad = (w) => Math.max(0.02, Math.min(0.49, w));
    const sF = state.axleLoadF / 2, sR = state.axleLoadR / 2;
    const tF = state.axleLoadF * latShift, tR = state.axleLoadR * latShift;
    const rawL = {
      fl: clampLoad(sF - tF), fr: clampLoad(sF + tF),
      rl: clampLoad(sR - tR), rr: clampLoad(sR + tR),
    };
    // Renormalize so the four corners always sum to total weight (clamping breaks it).
    const sumL = rawL.fl + rawL.fr + rawL.rl + rawL.rr;
    state.wheelLoads = { fl: rawL.fl / sumL, fr: rawL.fr / sumL, rl: rawL.rl / sumL, rr: rawL.rr / sumL };
  }
  // Tyre load sensitivity: overloaded axle's mu falls (see helper), so
  // the driven axle keeps only part of its load-transfer grip gain.
  const sensF = tyreLoadSensitivity(state.axleLoadF / Math.max(0.05, staticF));
  const sensR = tyreLoadSensitivity(state.axleLoadR / Math.max(0.05, 1 - staticF));
  const weightedSens = state.axleLoadF * sensF + state.axleLoadR * sensR;
  state.tyreSensF = sensF; state.tyreSensR = sensR; state.tyreSens = weightedSens;
  const drivenSens = spec.drivetrain === 'FWD' ? sensF : spec.drivetrain === 'RWD' ? sensR : weightedSens;
  const drivenFactor = (spec.drivetrain === 'FWD' ? state.axleLoadF * 2
    : spec.drivetrain === 'RWD' ? state.axleLoadR * 2 : 1.0) * drivenSens;

  // Suspension travel/damping (task 4.2.2.1 remainder): spring-damper
  // toward load+bump targets; derived body pitch/roll feed the renderer
  // (replacing part of the old lean proxy in syncCarMesh).
  if (!Array.isArray(state.suspTravel)) { state.suspTravel = [SUSP_REST, SUSP_REST, SUSP_REST, SUSP_REST]; state.suspVel = [0, 0, 0, 0]; }
  if (!Number.isFinite(state.tyreTemp)) { state.tyreTemp = 0.4; state.tyreWear = 0; state.coolantTemp = 0.3; }
  if (!Number.isFinite(state.engineDamage)) { state.engineDamage = 0; state.overheatStall = false; state.overheatTimer = 0; }
  // Tyre grip factor from previous substep's thermal state (4.9.2.1).
  const tyreGF = tyreGripFactor(state.tyreTemp, state.tyreWear);
  state.tyreGripFactor = tyreGF;
  // Impact damage derates (task 4.10.2.1): env.damage 0..1 from caller.
  const dmgF = damageFactors(env && env.damage);
  state.damageGripFactor = dmgF.grip;
  {
    const targets = suspensionTargets(state, spec, env && env.ground);
    const K = 140, C = 18; // spring / damper rates (near-critical at 120 Hz)
    for (let i = 0; i < 4; i++) {
      const acc = (targets[i] - state.suspTravel[i]) * K - state.suspVel[i] * C;
      state.suspVel[i] = Math.max(-2, Math.min(2, state.suspVel[i] + acc * dt));
      state.suspTravel[i] = Math.max(0, Math.min(SUSP_MAX, state.suspTravel[i] + state.suspVel[i] * dt));
    }
    const wb2 = Math.max(2.2, spec.length * 0.58);
    const frontAvg = (state.suspTravel[0] + state.suspTravel[1]) / 2;
    const rearAvg = (state.suspTravel[2] + state.suspTravel[3]) / 2;
    const leftAvg = (state.suspTravel[0] + state.suspTravel[2]) / 2;
    const rightAvg = (state.suspTravel[1] + state.suspTravel[3]) / 2;
    state.suspPitch = Math.atan2(rearAvg - frontAvg, wb2);
    state.suspRoll = Math.atan2(leftAvg - rightAvg, Math.max(1.2, spec.width * 0.8));
  }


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
    const gripLimit = surface.mu * spec.grip * tyreGF * dmgF.grip * (spec.mass * 9.81) * 0.62 * (0.55 + 0.45 * drivenFactor);
    let slip = Math.max(0, Math.abs(driveForce) - gripLimit) / Math.max(1, gripLimit);
    slip = Math.min(1, slip);
    // Wheelspin wastes drive force; TCS cuts it harder (at the cost of the
    // same excess torque, but keeps slip small so more grip stays usable).
    driveForce *= (1 - slip * 0.55);
    if (tcs) { driveForce *= (1 - slip * 0.35); slip *= 0.35; }
    state.slip += (slip - state.slip) * Math.min(1, dt * 8);
    driveForce *= (spec.drivetrain === 'FWD' ? 0.92 : spec.drivetrain === 'AWD' ? 1.05 : 1.0);
    driveForce *= engineTempFactor(state.coolantTemp); // hot engine derates (4.9.2.1)
    driveForce *= dmgF.power; // collision damage saps power (4.10.2.1)
    driveForce *= engineDamageFactor(state.engineDamage); // worn engine (4.10.2.2)
    driveForce *= overheatStallFactor(state); // latched overheat cut (4.10.2.2)
  }

  // Brakes with simple fade + ABS modelled as force cap (no lock-up skid).
  const brakeHeat = Math.min(1, state.brakeTemp);
  let brakeForce = state.brake * spec.brakeForce * (1 - brakeHeat * 0.45);
  if (input.handbrake) brakeForce += spec.brakeForce * 0.55;
  if (abs) brakeForce = Math.min(brakeForce, surface.mu * spec.grip * tyreGF * dmgF.grip * spec.mass * 9.81 * 0.95 * weightedSens);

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

  // Tyre temperature/wear + engine coolant (task 4.9.2.1): relaxation
  // toward load-dependent targets. Slip and lateral scrub heat tyres;
  // rolling at speed settles them in the operating window. Wear grows
  // with slip/scrub/rolling and never decreases within a session.
  {
    const scrub = Math.min(1, Math.abs(state.yawRate * state.speed) / 30);
    const tTarget = Math.max(0, Math.min(1,
      0.35 + 0.25 * Math.min(1, speedAbsPre / 25) + state.slip * 0.45 + scrub * 0.3));
    state.tyreTemp += (tTarget - state.tyreTemp) * Math.min(1, dt * 0.35);
    state.tyreTemp = Math.max(0, Math.min(1, state.tyreTemp));
    const wearRate = state.slip * 0.8 + scrub * 0.5 + (speedAbsPre > 1 ? 0.02 : 0);
    state.tyreWear = Math.max(0, Math.min(1, state.tyreWear + wearRate * dt * 0.004));
    const rpmFrac = Math.max(0, Math.min(1, (state.rpm - spec.idleRpm) / Math.max(1, spec.redlineRpm - spec.idleRpm)));
    let cTarget = 0.3 + state.throttle * 0.35 * (0.4 + 0.6 * rpmFrac) - Math.min(1, speedAbsPre / 35) * 0.18;
    if (speedAbsPre < 3 && state.throttle > 0.5) cTarget += 0.6; // no airflow + stall/clutch heat: heat soak
    state.coolantTemp += (Math.max(0.15, Math.min(1, cTarget)) - state.coolantTemp) * Math.min(1, dt * 0.06);
    state.coolantTemp = Math.max(0, Math.min(1, state.coolantTemp));
    // Mechanical failures v1 (task 4.10.2.2), evaluated after this
    // substep's drive force, so effects bite from the next substep.
    state.engineDamage = clamp01v(state.engineDamage + overRevRate(state.rpm, spec, state.throttle) * dt);
    if (state.coolantTemp >= 0.98) state.overheatTimer += dt;
    else state.overheatTimer = Math.max(0, state.overheatTimer - dt * 2);
    if (!state.overheatStall && state.overheatTimer > 2) state.overheatStall = true;
    if (state.overheatStall && state.coolantTemp < 0.7) { state.overheatStall = false; state.overheatTimer = 0; }
  }
  return state;
}

export function speedKmh(s) { return s * 3.6; }
export function speedMph(s) { return s * 2.23694; }
