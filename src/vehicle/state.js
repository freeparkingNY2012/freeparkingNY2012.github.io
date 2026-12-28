// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Vehicle specifications and runtime state.
 * Every spec is honestly tagged: 'verified' | 'estimated' | 'procedural' (ADR-007).
 */

export const VEHICLES = {
  'sedan-gt': {
    id: 'sedan-gt',
    name: 'Apex GT Sedan',
    class: 'Sport Sedan',
    provenance: 'procedural',
    massKg: 1580,
    wheelbase: 2.78,
    maxPowerKw: 235,
    maxBrakeForceN: 16500,
    maxSteerRad: 0.46,
    dragCoeff: 0.30,
    frontalArea: 2.28,
    gearRatios: [3.6, 2.2, 1.5, 1.15, 0.9, 0.72],
    finalDrive: 3.42,
    wheelRadius: 0.34,
    redlineRpm: 6800,
    idleRpm: 850,
    color: 0xc93b2b,
  },
  'muscle-v8': {
    id: 'muscle-v8',
    name: 'Liberty V8 Coupe',
    class: 'American Muscle',
    provenance: 'procedural',
    massKg: 1740,
    wheelbase: 2.86,
    maxPowerKw: 340,
    maxBrakeForceN: 17500,
    maxSteerRad: 0.44,
    dragCoeff: 0.35,
    frontalArea: 2.42,
    gearRatios: [3.3, 2.1, 1.45, 1.1, 0.85, 0.68],
    finalDrive: 3.73,
    wheelRadius: 0.35,
    redlineRpm: 6400,
    idleRpm: 750,
    color: 0x1e56a0,
  },
  'pickup-4x4': {
    id: 'pickup-4x4',
    name: 'Sierra Ridge Pickup',
    class: 'Full-Size Truck',
    provenance: 'procedural',
    massKg: 2380,
    wheelbase: 3.56,
    maxPowerKw: 295,
    maxBrakeForceN: 20500,
    maxSteerRad: 0.42,
    dragCoeff: 0.44,
    frontalArea: 3.15,
    gearRatios: [4.1, 2.5, 1.65, 1.2, 0.92, 0.74],
    finalDrive: 3.55,
    wheelRadius: 0.41,
    redlineRpm: 5800,
    idleRpm: 700,
    color: 0x3b6e52,
  },
};

export function createVehicleState(spec, spawn = { x: 0, y: 0, z: 0, yaw: 0 }) {
  return {
    spec,
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    yaw: spawn.yaw, // 0 faces -Z
    speed: 0,       // m/s signed (positive forward)
    latSpeed: 0,
    steerAngle: 0,
    gear: 1,        // -1 reverse, 1..N forward
    rpm: spec.idleRpm,
    throttle: 0,
    brake: 0,
    handbrake: 0,
    wheelSpin: 0,
    surface: 'asphalt',
    accelG: 0,
    latG: 0,
    pitchRad: 0,
    rollRad: 0,
    distanceM: 0,
  };
}
