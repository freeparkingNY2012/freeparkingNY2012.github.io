// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
// Fixed-timestep vehicle simulation (Phase 4, ADR-003).
// Planar bicycle model + per-wheel loads/suspension vs world surface. Pure + deterministic:
// no RNG, no wall-clock. Pacejka-inspired saturated tire curve with friction-circle limits.

import { torqueAt } from './vehicles.js';
import { clamp, lerp, wrapAngle } from './rng.js';

export const G = 9.81;
export const WHEEL = { FL: 0, FR: 1, RL: 2, RR: 3 };

export const PROFILES = {
  arcade: { abs: true, tc: true, esc: true, steeringAssist: true, autoTrans: true, gripScale: 1.12, tireThermal: false, brakeFade: false, label: 'Arcade' },
  assisted: { abs: true, tc: true, esc: true, steeringAssist: true, autoTrans: true, gripScale: 1.0, tireThermal: true, brakeFade: false, label: 'Assisted' },
  simulation: { abs: true, tc: false, esc: false, steeringAssist: false, autoTrans: true, gripScale: 1.0, tireThermal: true, brakeFade: true, label: 'Simulation' },
  hardcore: { abs: false, tc: false, esc: false, steeringAssist: false, autoTrans: false, gripScale: 1.0, tireThermal: true, brakeFade: true, label: 'Hardcore' },
};

export function staticAxleLoads(def) {
  const W = def.massKg * G;
  const front = W * def.frontWeightShare;
  return { front, rear: W - front, frontPerWheel: front / 2, rearPerWheel: (W - front) / 2, total: W };
}

export function createVehicleState(def, spawn) {
  const m = def.massKg;
  const L = def.wheelbase;
  const bDist = L * def.frontWeightShare; // CoG -> rear axle
  const aDist = L - bDist; // CoG -> front axle
  const Iz = m * (aDist * bDist + 0.35 * L * L * 0.28) * 1.15; // plausible yaw inertia estimate
  return {
    def, m, L, aDist, bDist, Iz,
    x: spawn.x, z: spawn.z, y: spawn.y, heading: spawn.heading,
    u: 0, v: 0, yawRate: 0,
    axSmooth: 0, aySmooth: 0,
    rpm: def.electric ? 0 : def.idleRpm,
    gearIdx: 0, reversing: false, shiftCooldown: 0,
    steerAngle: 0, steerSmooth: 0,
    wheelAngle: [0, 0, 0, 0], wheelOmega: [0, 0, 0, 0],
    suspension: [0, 0, 0, 0], // compression m per wheel (visual/loads)
    groundY: [spawn.y, spawn.y, spawn.y, spawn.y],
    tireTempC: [25, 25, 25, 25], tireWear: [0, 0, 0, 0], brakeTempC: [20, 20, 20, 20],
    pitch: 0, roll: 0,
    throttleApplied: 0, brakeApplied: 0,
    slipRatio: 0, gLat: 0, gLong: 0,
    speedKph: 0,
    distanceM: 0,
    // per-axle loads (N) updated each step — exposed for HUD/tests
    loads: { fl: 0, fr: 0, rl: 0, rr: 0 },
  };
}

function forwardOf(h) { return { x: Math.sin(h), z: Math.cos(h) }; }
function rightOf(h) { return { x: Math.cos(h), z: -Math.sin(h) }; }

export function wheelWorldPos(state, wi) {
  const f = forwardOf(state.heading), r = rightOf(state.heading);
  const ax = wi < 2 ? state.aDist : -state.bDist;
  const lat = wi % 2 === 0 ? -state.def.track / 2 : state.def.track / 2; // FL,FR,RL,RR (right +)
  return {
    x: state.x + f.x * ax + r.x * lat,
    z: state.z + f.z * ax + r.z * lat,
    ax, lat,
  };
}

// One fixed step. input: {throttle 0..1, brake 0..1, steer -1..1, handbrake, shiftUp, shiftDown}
// env: {wet 0..1, windX, windZ} world: World-like with surfaceAt.
export function stepVehicle(state, input, world, profile, dt) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) _substep(state, input, world, profile, h);
  const f = forwardOf(state.heading);
  state.x += (f.x * state.u + Math.cos(state.heading) * state.v) * dt;
  state.z += (f.z * state.u - Math.sin(state.heading) * state.v) * dt;
  state.heading = wrapAngle(state.heading + state.yawRate * dt);
  state.distanceM += Math.abs(state.u) * dt;
  state.speedKph = Math.abs(state.u) * 3.6;
  // body ground pose (visuals + HUD) from wheel ground samples
  const g = state.groundY;
  const targetY = (g[0] + g[1] + g[2] + g[3]) / 4;
  state.y += (targetY - state.y) * Math.min(1, dt * 14); // small smoothing, deterministic
  const frontG = (g[0] + g[1]) / 2, rearG = (g[2] + g[3]) / 2;
  const leftG = (g[0] + g[2]) / 2, rightG = (g[1] + g[3]) / 2;
  const targetPitch = Math.atan2(frontG - rearG, state.L) + clamp(state.axSmooth, -8, 8) * -0.004;
  const targetRoll = Math.atan2(leftG - rightG, state.def.track) + clamp(state.aySmooth, -10, 10) * -0.010;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 10);
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 10);
  // keep in world bounds softly (rim mountains will slow the car via slope mu, hard clamp far out)
  state.x = clamp(state.x, -1450, 1450);
  state.z = clamp(state.z, -1450, 1450);
  return state;
}

function _substep(st, input, world, profile, dt) {
  const def = st.def;
  const m = st.m, L = st.L, a = st.aDist, b = st.bDist;
  const u = st.u, v = st.v, r = st.yawRate;
  const wet = world.__wetness ?? 0; // set by caller each frame (deterministic given env)
  const envWet = wet;

  // --- surfaces per wheel ---
  const surf = [];
  for (let i = 0; i < 4; i++) {
    const wp = wheelWorldPos(st, i);
    const s = world.surfaceAt(wp.x, wp.z);
    st.groundY[i] = s.y;
    surf.push(s);
  }

  // --- steering ---
  const steerTarget = clamp(input.steer || 0, -1, 1);
  st.steerSmooth += (steerTarget - st.steerSmooth) * Math.min(1, dt * (profile.steeringAssist ? 7 : 11));
  const speedFac = clamp(Math.abs(u) / 55, 0, 1);
  const maxLock = profile.steeringAssist ? lerp(0.62, 0.10, speedFac) : 0.62;
  const delta = st.steerSmooth * maxLock;
  st.steerAngle = delta;

  // --- loads (axle + lateral transfer) ---
  const aeroSpeed2 = u * u;
  const downforce = 0.5 * 1.225 * def.aero.downforceArea * aeroSpeed2;
  const fzFrontAero = downforce * def.aero.aeroBalanceFront;
  const fzRearAero = downforce * (1 - def.aero.aeroBalanceFront);
  const ax = st.axSmooth, ay = st.aySmooth;
  let Fzf = (m * (G * b - ax * def.cogHeight)) / L + fzFrontAero;
  let Fzr = (m * (G * a + ax * def.cogHeight)) / L + fzRearAero;
  Fzf = Math.max(0, Fzf); Fzr = Math.max(0, Fzr);
  const latTransferF = clamp((m * ay * def.cogHeight) / def.track, -Fzf / 2, Fzf / 2);
  const latTransferR = clamp((m * ay * def.cogHeight) / def.track, -Fzr / 2, Fzr / 2);
  const Fz = [
    Fzf / 2 - latTransferF, Fzf / 2 + latTransferF,
    Fzr / 2 - latTransferR, Fzr / 2 + latTransferR,
  ].map((x) => Math.max(0, x));
  st.loads = { fl: Fz[0], fr: Fz[1], rl: Fz[2], rr: Fz[3] };

  // suspension compression (for visuals/debug): static deflection ~7cm at per-corner load
  const cornerK = (m * G * 0.25) / 0.07;
  for (let i = 0; i < 4; i++) st.suspension[i] = clamp(Fz[i] / cornerK, 0, 0.30);

  // --- gearbox / engine ---
  const throttle = clamp(input.throttle || 0, 0, 1);
  const brakeIn = clamp(input.brake || 0, 0, 1);
  st.throttleApplied = throttle;
  st.brakeApplied = brakeIn;
  st.shiftCooldown = Math.max(0, st.shiftCooldown - dt);
  if (brakeIn > 0.05 && throttle < 0.05 && u < 0.4 && u > -0.5) st.reversing = true;
  if (throttle > 0.05) st.reversing = false;
  if (input.handbrake) st.reversing = st.reversing; // handbrake never reverses

  const gears = def.gears;
  const coupledRpmForShift = (Math.abs(u) / def.wheelRadius) * (gears[st.gearIdx] * def.finalDrive) * (60 / (Math.PI * 2));
  if (profile.autoTrans) {
    if (!st.reversing) {
      // Shift on the higher of indicated vs wheel-coupled RPM (clutch-engaged speed).
      const shiftRpm = Math.max(st.rpm, coupledRpmForShift);
      if (shiftRpm > def.engine.redlineRpm * 0.90 && st.gearIdx < gears.length - 1 && st.shiftCooldown <= 0) {
        st.gearIdx++; st.shiftCooldown = 0.7;
      } else if (st.rpm < def.engine.redlineRpm * 0.30 && st.gearIdx > 0 && throttle > 0.25 && st.shiftCooldown <= 0) {
        st.gearIdx--; st.shiftCooldown = 0.5;
      }
    }
  } else {
    if (input.shiftUp && st.gearIdx < gears.length - 1 && !st.reversing) st.gearIdx++;
    if (input.shiftDown && st.gearIdx > 0 && !st.reversing) st.gearIdx--;
  }
  // Consume shift edges so repeated substeps/steps in one frame shift only once.
  input.shiftUp = false;
  input.shiftDown = false;
  const ratio = st.reversing ? -(gears[0] * 0.92) : gears[st.gearIdx];
  const totalRatio = Math.abs(ratio) * def.finalDrive;
  const coupledRpm = (Math.abs(u) / def.wheelRadius) * totalRatio * (60 / (Math.PI * 2));
  let rpmTarget;
  if (def.electric) {
    rpmTarget = Math.max(coupledRpm, throttle > 0.02 ? 900 : 0);
  } else if (!st.reversing && coupledRpm < def.idleRpm + 500 && throttle > 0.02) {
    rpmTarget = def.idleRpm + throttle * (def.engine.redlineRpm * 0.42 - def.idleRpm); // clutch slip flare
  } else {
    rpmTarget = clamp(coupledRpm, def.idleRpm, def.engine.redlineRpm * 1.06);
  }
  const rate = rpmTarget > st.rpm ? 2.4 : 8.0;
  st.rpm += (rpmTarget - st.rpm) * Math.min(1, dt * rate);
  if (st.rpm < 0) st.rpm = 0;

  let engineTorque = torqueAt(def, st.rpm);
  if (!def.electric && st.rpm >= def.engine.redlineRpm) engineTorque = 0; // rev limiter
  if (st.reversing) engineTorque *= 0.55;
  const driveForceTotal = (engineTorque * throttle * totalRatio * Math.sign(ratio || 1)) / def.wheelRadius;

  // brake fade (state variable when enabled)
  let fade = 1;
  if (profile.brakeFade) {
    const t = (st.brakeTempC[0] + st.brakeTempC[2]) / 2;
    fade = clamp(1 - Math.max(0, t - 420) / 700, 0.55, 1);
  }
  const brakeForceTotal = brakeIn * def.brakeMaxDecel * m * fade;

  // --- per-wheel tire forces ---
  const denom = Math.abs(u) > 0.6 ? u : (u >= 0 ? 0.6 : -0.6);
  const alphaF = Math.atan2(v + a * r, denom) - delta;
  const alphaR = Math.atan2(v - b * r, denom);
  const driveSplit = def.drivetrain === 'FWD' ? [0.5, 0.5, 0, 0]
    : def.drivetrain === 'AWD' ? [0.225, 0.225, 0.275, 0.275]
    : [0, 0, 0.5, 0.5]; // RWD

  let FxTotal = 0, FyTotal = 0, yawMoment = 0;
  const cornerRate = def.tire.corneringStiffnessPerLoad;
  let slipProxySum = 0;
  for (let i = 0; i < 4; i++) {
    const front = i < 2;
    const s = surf[i];
    let mu = s.mu;
    // wetness reduces road mu, terrain less affected proportionally
    if (s.onRoad) mu *= 1 - 0.34 * envWet;
    mu *= profile.gripScale;
    // tire temperature/wear factors
    if (profile.tireThermal) {
      const t = st.tireTempC[i];
      const tempFac = t < 40 ? lerp(0.82, 1.0, clamp((t - 0) / 40, 0, 1))
        : t > 130 ? clamp(1 - (t - 130) / 220, 0.78, 1) : 1.0;
      mu *= tempFac;
    }
    mu *= 1 - clamp(st.tireWear[i], 0, 1) * 0.35;
    // load sensitivity: peak mu falls slightly with load
    mu *= 1 - 0.000012 * Math.max(0, Fz[i] - 4000);

    const alpha = front ? alphaF : alphaR;
    let Fy = -mu * Fz[i] * Math.sin(1.6 * Math.atan(cornerRate * 0.55 * alpha));
    // small-angle stiffness cap so Fy doesn't exceed plausible per-rad values at huge alpha
    Fy = clamp(Fy, -mu * Fz[i], mu * Fz[i]);

    let FxDrive = driveForceTotal * driveSplit[i];
    let FxBrake = -Math.sign(u || 1) * brakeForceTotal * (front ? def.brakeBiasFront / 2 : (1 - def.brakeBiasFront) / 2);
    if (Math.abs(u) < 0.25 && throttle < 0.02) FxBrake = 0; // hold at standstill handled by rolling/static below
    if (input.handbrake && !front) FxBrake -= Math.sign(u || 1) * 0.35 * brakeForceTotal;

    // ABS: cap brake+drive demand at friction limit per wheel
    let Fx = FxDrive + FxBrake;
    const muFz = Math.max(1, mu * Fz[i]);
    if (profile.abs && front !== null) {
      if (Math.abs(FxBrake) > muFz * 0.92 && brakeIn > 0) {
        const scale = (muFz * 0.92) / Math.abs(FxBrake);
        FxBrake *= scale;
        Fx = FxDrive + FxBrake;
      }
    }
    // TC: limit driven-wheel longitudinal demand
    if (profile.tc && driveSplit[i] > 0 && Math.abs(FxDrive) > muFz * 0.95 && throttle > 0) {
      const cut = (muFz * 0.95) / Math.abs(FxDrive);
      FxDrive *= cut;
      Fx = FxDrive + FxBrake;
    }
    // friction circle
    const latCap = Math.sqrt(Math.max(0, muFz * muFz - Fx * Fx));
    if (Math.abs(Fy) > latCap) Fy = Math.sign(Fy) * latCap;
    if (Math.abs(Fx) > muFz) Fx = Math.sign(Fx) * muFz;

    // rolling resistance opposes motion
    const FxRR = -s.rolling * Fz[i] * Math.sign(u);
    Fx += Math.abs(u) > 0.05 ? FxRR : 0;

    FxTotal += Fx;
    FyTotal += Fy;
    yawMoment += (front ? a : -b) * Fy + (i % 2 === 0 ? -1 : 1) * Fx * 0.0; // track moment negligible planar
    slipProxySum += Math.abs(alpha) + Math.abs(Fx) / muFz;

    // thermal/wear state updates (only when profile enables them; still integrate gently in sim)
    const slipEnergy = Math.abs(Fy * v * 0) + Math.abs(Fx * u) * 0.004 + Math.abs(alpha) * Math.abs(u) * 8;
    if (profile.tireThermal) {
      const target = 32 + clamp(slipEnergy * 0.11, 0, 115);
      st.tireTempC[i] += (target - st.tireTempC[i]) * Math.min(1, dt * 0.25);
      st.tireWear[i] = clamp(st.tireWear[i] + Math.abs(alpha) * Math.abs(u) * dt * 0.00002 * (profile.label === 'Hardcore' ? 3 : 1), 0, 1);
    }
    if (profile.brakeFade) {
      const heat = Math.abs(FxBrake * u) * dt * 0.0016;
      const cool = clamp(Math.abs(u) * 0.05, 0, 3) * dt;
      st.brakeTempC[i] = clamp(st.brakeTempC[i] + heat - cool * (st.brakeTempC[i] - 40) * 0.02, 20, 900);
    }
    // wheel spin visual speed
    st.wheelOmega[i] = u / def.wheelRadius + (driveSplit[i] > 0 ? clamp(FxDrive, -muFz, muFz) / Math.max(1, Fz[i]) * 2 : 0);
  }
  st.slipRatio = slipProxySum / 4;

  // aero drag (+ crosswind from env if provided)
  const drag = 0.5 * 1.225 * def.aero.dragArea * aeroSpeed2;
  const wind = world.__windX ?? 0;
  FxTotal += -Math.sign(u) * drag - wind * 2.0 * Math.abs(u) * 0.05;

  // ESC: yaw-error corrective moment
  if (profile.esc && Math.abs(u) > 4) {
    const desR = clamp((u * Math.tan(delta)) / L, -1.1, 1.1);
    const err = desR - r;
    yawMoment += clamp(err * st.Iz * 2.4, -st.Iz * 1.8, st.Iz * 1.8);
  }

  const axInst = FxTotal / m + v * r;
  const ayInst = FyTotal / m - u * r;
  st.u += axInst * dt;
  st.v += ayInst * dt;
  st.yawRate += (yawMoment / st.Iz) * dt;
  st.yawRate = clamp(st.yawRate, -3.2, 3.2);
  if (Math.abs(st.u) < 0.06 && throttle < 0.03 && !st.reversing) { st.u = 0; }
  st.v *= Math.max(0, 1 - dt * 0.35); // mild lateral damping for stability at crawl speeds
  st.axSmooth += (axInst - st.axSmooth) * Math.min(1, dt * 10);
  st.aySmooth += (ayInst - st.aySmooth) * Math.min(1, dt * 10);
  st.gLong = st.axSmooth / G;
  st.gLat = st.aySmooth / G;
  for (let i = 0; i < 4; i++) st.wheelAngle[i] += st.wheelOmega[i] * dt;
}
