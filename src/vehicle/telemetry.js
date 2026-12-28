/**
 * DOM-free vehicle telemetry recording and invariant validation.
 *
 * A recorder stores immutable snapshots of every mutable runtime field. Vehicle
 * specifications are metadata (vehicleId), not duplicated in every sample.
 * Validators deliberately return violations instead of throwing so a bad
 * regression sample can be inspected without stopping the recording stream.
 */

export const DEFAULT_MAX_SAMPLES = 12000;
export const DEFAULT_TIME_STEP = 1 / 120;
export const DEFAULT_TOLERANCES = Object.freeze({
  speedKph: 1e-6,
  distanceM: 1e-9,
  time: 1e-9,
});

// The shipped physics state (src/js/physics.js) has these runtime fields. The
// snapshot also copies any future enumerable runtime fields automatically.
export const TELEMETRY_STATE_FIELDS = Object.freeze([
  'x', 'y', 'z', 'heading', 'u', 'v', 'yawRate', 'axSmooth', 'aySmooth',
  'rpm', 'gearIdx', 'reversing', 'shiftCooldown', 'steerAngle', 'steerSmooth',
  'wheelAngle', 'wheelOmega', 'suspension', 'groundY', 'tireTempC', 'tireWear',
  'brakeTempC', 'pitch', 'roll', 'throttleApplied', 'brakeApplied', 'slipRatio',
  'gLat', 'gLong', 'speedKph', 'distanceM', 'loads',
]);

function isObject(value) {
  return value !== null && typeof value === 'object';
}

function clone(value, seen = new Map()) {
  if (!isObject(value)) return value;
  if (seen.has(value)) return seen.get(value);
  if (Array.isArray(value)) {
    const result = [];
    seen.set(value, result);
    for (const item of value) result.push(clone(item, seen));
    return result;
  }
  const result = {};
  seen.set(value, result);
  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== 'function' && item !== undefined) result[key] = clone(item, seen);
  }
  return result;
}

/** Return a deep, JSON-friendly snapshot without the immutable spec object. */
export function snapshotVehicleState(state) {
  if (!isObject(state)) throw new TypeError('vehicle state must be an object');
  const snapshot = {};
  for (const key of Object.keys(state)) {
    if (key === 'def' || key === 'spec') continue;
    const value = state[key];
    if (typeof value !== 'function' && value !== undefined) snapshot[key] = clone(value);
  }
  const id = state.def?.id ?? state.spec?.id;
  if (id !== undefined) snapshot.vehicleId = id;
  return snapshot;
}

function violation(code, path, message) {
  return { code, path, message };
}

function checkFiniteTree(value, path, violations, seen = new Set()) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) violations.push(violation('non_finite', path, `${path} must be finite`));
    return;
  }
  if (!isObject(value) || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => checkFiniteTree(item, `${path}[${index}]`, violations, seen));
  } else {
    for (const [key, item] of Object.entries(value)) {
      checkFiniteTree(item, path ? `${path}.${key}` : key, violations, seen);
    }
  }
}

function requireField(state, field, violations) {
  if (!(field in state)) violations.push(violation('missing_field', field, `missing runtime field ${field}`));
}

function checkRange(state, field, min, max, violations) {
  if (!(field in state) || typeof state[field] !== 'number' || !Number.isFinite(state[field])) return;
  if (state[field] < min || (max !== undefined && state[field] > max)) {
    violations.push(violation('out_of_range', field, `${field} must be in [${min}, ${max ?? '∞'}]`));
  }
}

function checkFourArray(state, field, violations, range) {
  if (!(field in state)) {
    requireField(state, field, violations);
    return;
  }
  const value = state[field];
  if (!Array.isArray(value) || value.length !== 4) {
    violations.push(violation('invalid_array', field, `${field} must contain four values`));
    return;
  }
  if (range) {
    value.forEach((item, index) => {
      if (typeof item === 'number' && Number.isFinite(item) && (item < range[0] || item > range[1])) {
        violations.push(violation('out_of_range', `${field}[${index}]`, `${field}[${index}] is outside its physical range`));
      }
    });
  }
}

/**
 * Check finite values, required state fields, array shapes, and physical ranges.
 * Both the shipped state (`u`/`def`) and the smaller `src/vehicle/state.js`
 * state (`speed`/`spec`) are supported.
 */
export function validateVehicleState(state, { tolerances = DEFAULT_TOLERANCES } = {}) {
  const violations = [];
  if (!isObject(state)) return { valid: false, violations: [violation('invalid_state', 'state', 'state must be an object')] };

  checkFiniteTree(state, '', violations);
  const shipped = 'u' in state || 'def' in state;
  const compact = 'speed' in state || 'spec' in state;

  if (shipped) {
    for (const field of ['x', 'y', 'z', 'heading', 'u', 'v', 'yawRate', 'rpm', 'gearIdx', 'distanceM', 'speedKph']) {
      requireField(state, field, violations);
    }
    for (const field of ['wheelAngle', 'wheelOmega', 'suspension', 'groundY', 'tireTempC', 'tireWear', 'brakeTempC']) {
      checkFourArray(state, field, violations);
    }
    checkFourArray(state, 'suspension', violations, [0, 0.30]);
    checkFourArray(state, 'tireWear', violations, [0, 1]);
    checkFourArray(state, 'tireTempC', violations, [-100, 200]);
    checkFourArray(state, 'brakeTempC', violations, [0, 900]);
    checkRange(state, 'distanceM', 0, undefined, violations);
    checkRange(state, 'speedKph', 0, undefined, violations);
    checkRange(state, 'rpm', 0, undefined, violations);
    checkRange(state, 'throttleApplied', 0, 1, violations);
    checkRange(state, 'brakeApplied', 0, 1, violations);
    if ('gearIdx' in state && (!Number.isInteger(state.gearIdx) || state.gearIdx < 0)) {
      violations.push(violation('invalid_gear', 'gearIdx', 'gearIdx must be a non-negative integer'));
    }
    if ('loads' in state) {
      if (!isObject(state.loads)) {
        violations.push(violation('invalid_loads', 'loads', 'loads must be an object'));
      } else {
        for (const wheel of ['fl', 'fr', 'rl', 'rr']) {
          requireField(state.loads, wheel, violations);
          if (typeof state.loads[wheel] === 'number' && Number.isFinite(state.loads[wheel]) && state.loads[wheel] < 0) {
            violations.push(violation('negative_load', `loads.${wheel}`, `loads.${wheel} cannot be negative`));
          }
        }
      }
    } else requireField(state, 'loads', violations);
    if (typeof state.u === 'number' && typeof state.speedKph === 'number'
      && Number.isFinite(state.u) && Number.isFinite(state.speedKph)
      && Math.abs(state.speedKph - Math.abs(state.u) * 3.6) > tolerances.speedKph) {
      violations.push(violation('speed_mismatch', 'speedKph', 'speedKph must equal abs(u) * 3.6'));
    }
  }

  if (compact) {
    for (const field of ['x', 'y', 'z', 'yaw', 'speed', 'latSpeed', 'rpm', 'gear', 'distanceM']) requireField(state, field, violations);
    checkRange(state, 'throttle', 0, 1, violations);
    checkRange(state, 'brake', 0, 1, violations);
    checkRange(state, 'handbrake', 0, 1, violations);
    checkRange(state, 'distanceM', 0, undefined, violations);
    checkRange(state, 'rpm', 0, undefined, violations);
    if ('gear' in state && (!Number.isInteger(state.gear) || (state.gear !== -1 && state.gear < 1))) {
      violations.push(violation('invalid_gear', 'gear', 'gear must be -1 or a positive integer'));
    }
  }

  return { valid: violations.length === 0, violations };
}

/** Validate ordering and per-sample invariants across a recorded stream. */
export function validateTelemetryStream(samples, options = {}) {
  const violations = [];
  if (!Array.isArray(samples)) return { valid: false, count: 0, violations: [violation('invalid_stream', 'samples', 'samples must be an array')] };
  const tolerances = { ...DEFAULT_TOLERANCES, ...(options.tolerances ?? {}) };
  let previous = null;
  samples.forEach((sample, index) => {
    const state = isObject(sample) && 'state' in sample ? sample.state : sample;
    const result = validateVehicleState(state, { tolerances });
    for (const item of result.violations) {
      violations.push({ ...item, path: `samples[${index}].${item.path}`, sample: index });
    }
    if (!isObject(sample) || !('state' in sample)) return;
    if (previous) {
      if (Number.isFinite(sample.time) && Number.isFinite(previous.time) && sample.time < previous.time - tolerances.time) {
        violations.push(violation('time_regression', `samples[${index}].time`, 'telemetry time must be monotonic', index));
      }
      if (Number.isFinite(state?.distanceM) && Number.isFinite(previous.state?.distanceM)
        && state.distanceM < previous.state.distanceM - tolerances.distanceM) {
        violations.push(violation('distance_regression', `samples[${index}].state.distanceM`, 'distance must not decrease', index));
      }
    }
    previous = sample;
  });
  return { valid: violations.length === 0, count: samples.length, violations };
}

/** Create an in-memory telemetry stream with a bounded sample buffer. */
export function createTelemetryRecorder({ maxSamples = DEFAULT_MAX_SAMPLES, timeStep = DEFAULT_TIME_STEP } = {}) {
  if (!Number.isInteger(maxSamples) || maxSamples < 1) throw new Error('maxSamples must be a positive integer');
  if (!Number.isFinite(timeStep) || timeStep <= 0) throw new Error('timeStep must be positive');
  const samples = [];
  let sequence = 0;
  let dropped = 0;

  function record(state, metadata = {}) {
    const meta = typeof metadata === 'number' ? { time: metadata } : (metadata ?? {});
    const sample = {
      sequence,
      time: Number.isFinite(meta.time) ? meta.time : sequence * timeStep,
      step: Number.isFinite(meta.step) ? meta.step : sequence,
      vehicleId: state?.def?.id ?? state?.spec?.id ?? null,
      input: meta.input === undefined ? null : clone(meta.input),
      state: snapshotVehicleState(state),
    };
    samples.push(sample);
    if (samples.length > maxSamples) {
      samples.shift();
      dropped += 1;
    }
    sequence += 1;
    return sample;
  }

  return {
    record,
    sample: record,
    clear() { samples.length = 0; sequence = 0; dropped = 0; },
    get samples() { return samples; },
    get length() { return samples.length; },
    get dropped() { return dropped; },
    toJSON() { return clone(samples); },
    validate(options) { return validateTelemetryStream(samples, options); },
  };
}

/**
 * Run a fixed-step scenario through a caller-provided step function. The
 * initial state and every subsequent state are recorded with explicit time.
 */
export function runTelemetryScenario({ state, steps, step, input = () => ({}), dt = DEFAULT_TIME_STEP, recorder = createTelemetryRecorder({ timeStep: dt }) }) {
  if (!Number.isInteger(steps) || steps < 0) throw new Error('steps must be a non-negative integer');
  if (typeof step !== 'function') throw new TypeError('step must be a function');
  recorder.record(state, { time: 0, step: 0, input: null });
  for (let index = 0; index < steps; index += 1) {
    const currentInput = input(index, state) ?? {};
    step(state, currentInput, dt);
    recorder.record(state, { time: (index + 1) * dt, step: index + 1, input: currentInput });
  }
  return recorder;
}
