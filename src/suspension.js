// Four-corner, gameplay-scale suspension model. Pure JS: no DOM or three.js.
// Travel is metres of compression from static equilibrium (positive down).
// The model is deliberately bounded and stable at the game's 120 Hz substep.

export const SUSPENSION_CORNERS = ['fl', 'fr', 'rl', 'rr'];
const G = 9.81;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;

export function suspensionParameters(spec = {}) {
  const mass = Math.max(500, finite(spec.mass, 1500));
  const quarterMass = mass / 4;
  const springRate = clamp(22000 + mass * 7, 26000, 42000); // N/m per corner
  const omega = Math.sqrt(springRate / quarterMass);
  const dampingRatio = 0.34;
  return {
    mass,
    springRate,
    omega,
    damping: 2 * dampingRatio * omega,
    compliance: 1.15e-5, // metres of equilibrium travel per newton of load change
    bumpStop: 0.105,
    droopStop: 0.055,
  };
}

export function createSuspensionState() {
  return Object.fromEntries(SUSPENSION_CORNERS.map((key) => [key, { travel: 0, velocity: 0, load: 0 }]));
}

export function ensureSuspensionState(state) {
  if (!state.suspension || typeof state.suspension !== 'object') state.suspension = createSuspensionState();
  for (const key of SUSPENSION_CORNERS) {
    const corner = state.suspension[key];
    if (!corner || typeof corner !== 'object') state.suspension[key] = { travel: 0, velocity: 0, load: 0 };
    else {
      corner.travel = clamp(finite(corner.travel, 0), -0.055, 0.105);
      corner.velocity = finite(corner.velocity, 0);
      corner.load = Math.max(0, finite(corner.load, 0));
    }
  }
  return state.suspension;
}

function cornerLoad(state, spec, key, params) {
  const front = key[0] === 'f';
  const left = key[1] === 'l';
  const frontShare = clamp(finite(state.axleLoadF, spec.weightFront ?? 0.54), 0.2, 0.8);
  const axleLoad = front ? frontShare : 1 - frontShare;
  let load = params.mass * G * axleLoad / 2;
  const track = Math.max(1.2, finite(spec.width, 1.8));
  const cgHeight = 0.42 + Math.max(0.8, finite(spec.height, 1.4)) * 0.25;
  const lateralAcceleration = finite(state.yawRate, 0) * finite(state.speed, 0);
  const lateralTransfer = clamp(params.mass * lateralAcceleration * cgHeight / track, -params.mass * G * 0.22, params.mass * G * 0.22);
  // Positive yaw/speed is a right turn: the outside (left) corners gain load.
  load += (left ? 1 : -1) * lateralTransfer / 2;
  return Math.max(0, load);
}

function roadExcitation(state, surface, key, params) {
  const rolling = Math.max(0, finite(surface?.rolling, 0.012));
  const speed = Math.abs(finite(state.speed, 0));
  if (rolling < 0.04 || speed < 0.5) return 0;
  const phase = { fl: 0.0, fr: 1.7, rl: 3.1, rr: 4.9 }[key];
  const distance = Math.max(0, finite(state.distance, 0));
  const amplitude = clamp((rolling - 0.035) * speed * 0.00075, 0, 0.009);
  return amplitude * (Math.sin(distance * 1.73 + phase) * 0.7 + Math.sin(distance * 3.17 + phase * 1.3) * 0.3);
}

/** Advance all four corners with semi-implicit integration and hard stops. */
export function stepSuspension(state, spec, dt, surface = { rolling: 0.012 }) {
  ensureSuspensionState(state);
  const params = suspensionParameters(spec);
  const stepDt = clamp(finite(dt, 0), 0, 0.1);
  if (stepDt <= 0) return state.suspension;
  // Cap integration slices so a slow frame cannot make the spring unstable.
  const slices = Math.max(1, Math.ceil(stepDt / (1 / 240)));
  const h = stepDt / slices;
  for (const key of SUSPENSION_CORNERS) {
    const corner = state.suspension[key];
    const load = cornerLoad(state, spec, key, params);
    corner.load = load;
    const staticLoad = params.mass * G * (key[0] === 'f' ? clamp(finite(spec.weightFront, 0.54), 0.2, 0.8) : 1 - clamp(finite(spec.weightFront, 0.54), 0.2, 0.8)) / 2;
    const equilibrium = clamp((load - staticLoad) * params.compliance + roadExcitation(state, surface, key, params), -params.droopStop, params.bumpStop);
    for (let i = 0; i < slices; i++) {
      const acceleration = (equilibrium - corner.travel) * params.omega * params.omega - params.damping * corner.velocity;
      corner.velocity += acceleration * h;
      corner.travel += corner.velocity * h;
      if (corner.travel > params.bumpStop) { corner.travel = params.bumpStop; corner.velocity = Math.min(0, corner.velocity) * 0.12; }
      if (corner.travel < -params.droopStop) { corner.travel = -params.droopStop; corner.velocity = Math.max(0, corner.velocity) * 0.12; }
    }
  }
  return state.suspension;
}

/** Renderer-friendly body motion derived from the same corner state. */
export function suspensionVisual(state) {
  const suspension = ensureSuspensionState(state);
  const c = suspension;
  const average = (c.fl.travel + c.fr.travel + c.rl.travel + c.rr.travel) / 4;
  const front = (c.fl.travel + c.fr.travel) / 2;
  const rear = (c.rl.travel + c.rr.travel) / 2;
  const left = (c.fl.travel + c.rl.travel) / 2;
  const right = (c.fr.travel + c.rr.travel) / 2;
  return {
    height: clamp(-average, -0.105, 0.055),
    pitch: clamp((front - rear) * 1.65, -0.085, 0.085),
    roll: clamp((left - right) * 1.65, -0.085, 0.085),
    corners: Object.fromEntries(SUSPENSION_CORNERS.map((key) => [key, c[key].travel])),
  };
}
