// Pure longitudinal + bicycle-yaw vehicle model. No three.js, no DOM —
// fully unit-testable. Angles in radians, speeds m/s, forces/impluse in SI.
// This is a coherent arcade-sim model (SPEC §10): same model across depth
// profiles; profiles change assists (ABS/TCS), steering smoothing and damage.
import { createSuspensionState, ensureSuspensionState, stepSuspension } from './suspension.js';

export const SURFACES = {
  asphalt: { mu: 1.0, rolling: 0.012, label: 'Asphalt' },
  wet: { mu: 0.55, rolling: 0.016, label: 'Wet asphalt' },
  gravel: { mu: 0.6, rolling: 0.05, label: 'Gravel shoulder' },
  grass: { mu: 0.45, rolling: 0.09, label: 'Grass' },
  desert: { mu: 0.55, rolling: 0.06, label: 'Desert sand' },
};

const AMBIENT_TEMP_C = 18;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const finiteOr = (v, d) => (Number.isFinite(v) ? v : d);

// Lazily initialise condition fields so states created by older code/tests
// (or plain-object fakes in the renderer) remain safe to step.
export function ensureConditionState(state) {
  ensureSuspensionState(state);
  if (state.tyreTempF === undefined) state.tyreTempF = AMBIENT_TEMP_C;
  if (state.tyreTempR === undefined) state.tyreTempR = AMBIENT_TEMP_C;
  if (state.tyreWearF === undefined) state.tyreWearF = 0;
  if (state.tyreWearR === undefined) state.tyreWearR = 0;
  if (state.tyrePressureF === undefined) state.tyrePressureF = 1;
  if (state.tyrePressureR === undefined) state.tyrePressureR = 1;
  if (state.coolantTempC === undefined) state.coolantTempC = AMBIENT_TEMP_C;
  if (state.oilTempC === undefined) state.oilTempC = AMBIENT_TEMP_C;
  if (state.dirtLevel === undefined) state.dirtLevel = 0;
  if (state.brakeTemp === undefined) state.brakeTemp = 0.25;
  for (const k of ['damageBody','damageSuspension','damageSteering','damageTyres','damageBrakes','damageEngine','damageCooling','damageOverall']) {
    if (state[k] === undefined) state[k] = 0;
  }
  if (state.overheated === undefined) state.overheated = false;
  return state;
}

function recomputeDamageOverall(state) {
  state.damageOverall = clamp01(
    state.damageBody * 0.42 + state.damageSuspension * 0.14 + state.damageSteering * 0.10 +
    state.damageTyres * 0.10 + state.damageBrakes * 0.06 + state.damageEngine * 0.11 + state.damageCooling * 0.07);
  return state.damageOverall;
}

// Cold tyres grip less, optimal band ~70-105 C, overheated tyres fall off.
export function tyreTemperatureGripFactor(tempC) {
  const t = finiteOr(tempC, AMBIENT_TEMP_C);
  if (t < 35) return 0.86 + 0.14 * clamp01((t + 10) / 45);
  if (t <= 105) return 1;
  if (t <= 135) return 1 - 0.12 * ((t - 105) / 30);
  return Math.max(0.68, 0.88 - 0.20 * ((t - 135) / 40));
}

export function tyreGripFactor(state, axle = 'avg') {
  ensureConditionState(state);
  const temp = axle === 'F' ? state.tyreTempF : axle === 'R' ? state.tyreTempR
    : (state.tyreTempF + state.tyreTempR) / 2;
  const wear = axle === 'F' ? state.tyreWearF : axle === 'R' ? state.tyreWearR
    : (state.tyreWearF + state.tyreWearR) / 2;
  const pressure = axle === 'F' ? state.tyrePressureF : axle === 'R' ? state.tyrePressureR
    : (state.tyrePressureF + state.tyrePressureR) / 2;
  const pressureFactor = clamp01(0.82 + 0.18 * pressure) * 1.0;
  return Math.max(0.35, Math.min(1.12,
    tyreTemperatureGripFactor(temp) * (1 - clamp01(wear) * 0.16) *
    (1 - clamp01(state.damageTyres) * 0.22) * (0.9 + 0.1 * pressureFactor)));
}

// Engine output derate from coolant temperature and engine damage.
export function engineOutputFactor(state) {
  ensureConditionState(state);
  const c = finiteOr(state.coolantTempC, AMBIENT_TEMP_C);
  let thermal = 1;
  if (c > 104) thermal = c <= 118 ? 1 - 0.45 * ((c - 104) / 14) : Math.max(0.42, 0.55 - 0.13 * ((c - 118) / 17));
  return Math.max(0.1, Math.min(1, thermal * (1 - clamp01(state.damageEngine) * 0.45)));
}

/**
 * Accumulate component damage from an impact speed (m/s). Parking taps
 * below 2.5 m/s do no damage; severity grows super-linearly with speed.
 * opts.frontFactor (0..1) scales engine/cooling damage (frontal impacts).
 * Returns the normalised energy severity applied (0 when no damage).
 */
export function applyImpactDamage(state, impactSpeedMps, opts = {}) {
  ensureConditionState(state);
  const v = Math.abs(finiteOr(impactSpeedMps, 0));
  if (v < 2.5) return 0;
  const front = clamp01(finiteOr(opts.frontFactor, 0.65));
  const energy = clamp01(Math.pow((v - 2.5) / 17.5, 1.55));
  const add = (key, amt) => { state[key] = clamp01((state[key] || 0) + amt); };
  add('damageBody', energy * 0.50);
  add('damageSuspension', energy * (0.12 + 0.30 * energy));
  add('damageSteering', energy * (0.08 + 0.28 * energy));
  add('damageTyres', energy * (0.10 + 0.30 * energy));
  add('damageBrakes', energy * 0.18 * energy);
  add('damageEngine', energy * 0.30 * energy * front);
  add('damageCooling', energy * 0.26 * energy * front);
  state.tyreWearF = clamp01(state.tyreWearF + energy * 0.05);
  state.tyreWearR = clamp01(state.tyreWearR + energy * 0.05);
  state.dirtLevel = clamp01(state.dirtLevel + energy * 0.12);
  recomputeDamageOverall(state);
  return energy;
}

export function conditionSummary(state) {
  ensureConditionState(state);
  const warnings = [];
  if (state.coolantTempC > 106) warnings.push('Engine overheating — power limited');
  if (state.damageOverall > 0.45) warnings.push('Severe vehicle damage');
  else if (state.damageOverall > 0.18) warnings.push('Vehicle damage — handling affected');
  if ((state.tyreWearF + state.tyreWearR) / 2 > 0.65) warnings.push('Tyres worn — grip reduced');
  if (state.brakeTemp > 0.8) warnings.push('Brakes overheated — fade');
  return {
    coolantTempC: state.coolantTempC,
    oilTempC: state.oilTempC,
    tyreTempF: state.tyreTempF,
    tyreTempR: state.tyreTempR,
    tyreWear: (state.tyreWearF + state.tyreWearR) / 2,
    brakeTemp: state.brakeTemp,
    damageOverall: state.damageOverall,
    dirtLevel: state.dirtLevel,
    overheated: state.coolantTempC > 106,
    warnings,
  };
}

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
    tyreTempF: AMBIENT_TEMP_C, tyreTempR: AMBIENT_TEMP_C, // per-axle tyre temps (C)
    tyreWearF: 0, tyreWearR: 0,       // 0 new .. 1 worn out
    tyrePressureF: 1, tyrePressureR: 1, // relative to nominal
    coolantTempC: AMBIENT_TEMP_C, oilTempC: AMBIENT_TEMP_C,
    dirtLevel: 0,        // 0 clean .. 1 filthy (visual + offroad accumulation)
    damageBody: 0, damageSuspension: 0, damageSteering: 0, damageTyres: 0,
    damageBrakes: 0, damageEngine: 0, damageCooling: 0, damageOverall: 0,
    overheated: false,
    prevAccel: 0,        // m/s^2 from previous substep (load transfer)
    axleLoadF: 0.5, axleLoadR: 0.5, // dynamic axle load fractions (sum 1)
    distance: 0,
    topSpeedSeen: 0,
    suspension: createSuspensionState(),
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
export function stepVehicle(state, spec, input, dt, surface, assists = {}) {
  ensureConditionState(state);
  const abs = assists.abs !== false, tcs = assists.tcs !== false, auto = assists.autoShift !== false;
  state.throttle = input.throttle || 0;
  state.brake = input.brake || 0;

  // Steering smoothing + speed-sensitive lock (helps stability at speed).
  const speedAbsPre = Math.abs(state.speed);
  const steerTarget = Math.max(-1, Math.min(1, input.steer || 0));
  const steerRate = 6.0;
  state.steering += Math.max(-steerRate * dt, Math.min(steerRate * dt, steerTarget - state.steering));
  const lockAtSpeed = 0.55 / (1 + speedAbsPre * 0.045); // rad road-wheel
  const steeringAuthority = 1 - clamp01(state.damageSteering) * 0.35;
  const alignmentPull = clamp01(state.damageSteering) * 0.035; // bent steering pulls to one side
  const roadWheel = state.steering * lockAtSpeed * steeringAuthority + alignmentPull;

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
  state.axleLoadF = Math.max(0.2, Math.min(0.8, staticF - lonTransfer));
  state.axleLoadR = 1 - state.axleLoadF;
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
    const drivenAxle = spec.drivetrain === 'FWD' ? 'F' : spec.drivetrain === 'RWD' ? 'R' : 'avg';
    const gripLimit = surface.mu * spec.grip * (spec.mass * 9.81) * 0.62 * (0.55 + 0.45 * drivenFactor)
      * tyreGripFactor(state, drivenAxle) * (1 - clamp01(state.damageSuspension) * 0.12);
    let slip = Math.max(0, Math.abs(driveForce) - gripLimit) / Math.max(1, gripLimit);
    slip = Math.min(1, slip);
    // Wheelspin wastes drive force; TCS cuts it harder (at the cost of the
    // same excess torque, but keeps slip small so more grip stays usable).
    driveForce *= (1 - slip * 0.55);
    if (tcs) { driveForce *= (1 - slip * 0.35); slip *= 0.35; }
    state.slip += (slip - state.slip) * Math.min(1, dt * 8);
    driveForce *= (spec.drivetrain === 'FWD' ? 0.92 : spec.drivetrain === 'AWD' ? 1.05 : 1.0);
    driveForce *= engineOutputFactor(state); // overheating / engine damage derate
  }

  // Brakes with simple fade + ABS modelled as force cap (no lock-up skid).
  const brakeHeat = Math.min(1, state.brakeTemp);
  let brakeForce = state.brake * spec.brakeForce * (1 - brakeHeat * 0.45) * (1 - clamp01(state.damageBrakes) * 0.35);
  if (input.handbrake) brakeForce += spec.brakeForce * 0.55;
  if (abs) brakeForce = Math.min(brakeForce, surface.mu * spec.grip * spec.mass * 9.81 * 0.95 * tyreGripFactor(state, 'avg'));

  // Resistances: aero drag + rolling + grade ignored (flat follow terrain in renderer).
  const v = state.speed;
  const aero = 0.5 * 1.225 * spec.dragCd * spec.frontalArea * v * Math.abs(v);
  const rolling = surface.rolling * spec.mass * 9.81 * Math.sign(v || 1) * (v !== 0 ? 1 : 0);
  let net = driveForce - aero - rolling;
  // Brake opposes motion (or prevents reverse creep when in D).
  if (v > 0.05) net -= brakeForce;
  else if (v < -0.05) net += brakeForce;
  else if (state.throttle < 0.05) net = 0;

  state.prevAccel = net / spec.mass;
  state.speed += (net / spec.mass) * dt;
  if (Math.abs(state.speed) < 0.06 && state.throttle < 0.05 && state.gear !== -1) state.speed = 0;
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

  // Four-corner spring/damper travel follows the current axle/lateral loads.
  stepSuspension(state, spec, dt, surface);

  // Brake cooling/heating proxy.
  const heatIn = state.brake * Math.min(1, speedAbsPre / 30) * dt * 0.12;
  const heatOut = dt * 0.05 * (0.3 + Math.min(1, speedAbsPre / 40));
  state.brakeTemp = Math.max(0.12, Math.min(1, state.brakeTemp + heatIn - heatOut));

  // --- Engine thermal model (coolant + oil) ---
  // Heat in scales with throttle/RPM; cooling scales with airflow speed and
  // is degraded by cooling-system damage. Bounded; overheating derates
  // output via engineOutputFactor on the next substep.
  {
    const rpmF = clamp01(state.rpm / Math.max(1, spec.redlineRpm));
    const heatRate = (0.25 + state.throttle * 1.5 + rpmF * 0.7) * (state.gear !== 0 ? 1 : 0.35);
    // Thermostat: radiator mostly closed below ~82 C, fully open by ~92 C.
    const thermo = clamp01((state.coolantTempC - 82) / 10);
    const radiatorF = 0.18 + 0.82 * thermo;
    const coolCoef = (0.012 + Math.abs(state.speed) * 0.0011) * radiatorF * (1 - clamp01(state.damageCooling) * 0.55);
    state.coolantTempC += heatRate * dt - coolCoef * (state.coolantTempC - AMBIENT_TEMP_C) * dt;
    state.coolantTempC = Math.max(-10, Math.min(140, state.coolantTempC));
    const oilTarget = state.coolantTempC + state.throttle * 18;
    state.oilTempC += (oilTarget - state.oilTempC) * Math.min(1, dt * 0.08);
    state.oilTempC = Math.max(-10, Math.min(165, state.oilTempC));
    state.overheated = state.coolantTempC > 106;
  }

  // --- Tyre temperature / wear / pressure (per axle) ---
  {
    const speedF = clamp01(Math.abs(state.speed) / 30);
    const brakeF = state.brake * clamp01(speedAbsPre / 25);
    const corner = clamp01(Math.abs(state.yawRate * state.speed) / 18);
    const rough = surface.rolling > 0.04 ? speedF : 0;
    const driveF = spec.drivetrain === 'FWD' || spec.drivetrain === 'AWD' ? state.slip * state.throttle : 0;
    const driveR = spec.drivetrain === 'RWD' || spec.drivetrain === 'AWD' ? state.slip * state.throttle : 0;
    const heatF = clamp01(driveF + brakeF * 0.75 * (0.5 + state.axleLoadF) + corner * state.axleLoadF * 1.6 + rough * 0.5);
    const heatR = clamp01(driveR + brakeF * 0.75 * (0.5 + state.axleLoadR) + corner * state.axleLoadR * 1.6 + rough * 0.5);
    const approach = (cur, heat) => {
      const target = AMBIENT_TEMP_C + 88 * heat;
      const rate = target > cur ? 0.10 : 0.03;
      return Math.max(-5, Math.min(165, cur + (target - cur) * Math.min(1, rate * dt)));
    };
    state.tyreTempF = approach(state.tyreTempF, heatF);
    state.tyreTempR = approach(state.tyreTempR, heatR);
    const wearMul = 1 + state.slip * 7 + corner * 1.5 + (surface.rolling > 0.04 ? 1.5 : 0) + clamp01(state.damageTyres) * 0.5;
    const dWear = Math.abs(state.speed) * dt * 6e-7 * wearMul;
    state.tyreWearF = clamp01(state.tyreWearF + dWear * (0.6 + state.axleLoadF));
    state.tyreWearR = clamp01(state.tyreWearR + dWear * (0.6 + state.axleLoadR));
    state.tyrePressureF = Math.max(0.6, Math.min(1.18, 1 + (state.tyreTempF - 20) * 0.0018 - clamp01(state.damageTyres) * 0.22 - state.tyreWearF * 0.03));
    state.tyrePressureR = Math.max(0.6, Math.min(1.18, 1 + (state.tyreTempR - 20) * 0.0018 - clamp01(state.damageTyres) * 0.22 - state.tyreWearR * 0.03));
    // Dirt accumulates off-road, slowly washes off in the wet.
    if (surface.rolling >= 0.05) state.dirtLevel = clamp01(state.dirtLevel + Math.abs(state.speed) * dt * 4e-4);
    else if (surface === SURFACES.wet) state.dirtLevel = clamp01(state.dirtLevel - dt * 0.002);
  }
  return state;
}

export function speedKmh(s) { return s * 3.6; }
export function speedMph(s) { return s * 2.23694; }
