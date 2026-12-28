// Vehicle catalogue.
// IMPORTANT (SPEC §4.1): entries are *archetypes inspired by* real vehicle
// categories. Figures are gameplay parameters, NOT verified manufacturer
// specifications, and are labelled as such in-game. confidence < 1 always.
export const VEHICLES = [
  {
    id: 'muscle-rwd', name: 'Heritage Muscle Coupe (RWD)', category: 'American muscle',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 1570, weightFront: 0.52, powerKw: 330, torqueNm: 570, redlineRpm: 6800, idleRpm: 750,
    gears: [3.1, 2.1, 1.55, 1.15, 0.9, 0.72], finalDrive: 3.55, wheelRadius: 0.34,
    brakeForce: 9800, grip: 1.02, dragCd: 0.38, frontalArea: 2.2,
    length: 4.8, width: 1.92, height: 1.32, color: 0xb3202a, accent: 0x111111,
    drivetrain: 'RWD', engineSoundBase: 55,
  },
  {
    id: 'daily-awn', name: 'Family Daily Sedan (AWD)', category: 'Daily driver',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 1520, weightFront: 0.58, powerKw: 170, torqueNm: 320, redlineRpm: 6200, idleRpm: 700,
    gears: [3.6, 2.2, 1.6, 1.2, 0.95, 0.78], finalDrive: 3.4, wheelRadius: 0.32,
    brakeForce: 9000, grip: 1.0, dragCd: 0.30, frontalArea: 2.1,
    length: 4.75, width: 1.84, height: 1.45, color: 0x2a4d8f, accent: 0xd8d8d8,
    drivetrain: 'AWD', engineSoundBase: 45,
  },
  {
    id: 'supercar-rwd', name: 'Mid-Engine Supercar (RWD)', category: 'Supercar',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 1390, weightFront: 0.42, powerKw: 470, torqueNm: 600, redlineRpm: 8500, idleRpm: 950,
    gears: [3.4, 2.4, 1.8, 1.35, 1.05, 0.82, 0.65], finalDrive: 3.2, wheelRadius: 0.34,
    brakeForce: 11500, grip: 1.12, dragCd: 0.33, frontalArea: 2.0,
    length: 4.55, width: 1.98, height: 1.15, color: 0xf2a007, accent: 0x141414,
    drivetrain: 'RWD', engineSoundBase: 80,
  },
  {
    id: 'hot-hatch', name: 'Sport Compact Hatchback (FWD)', category: 'Japanese / EU sport compact',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 1390, weightFront: 0.60, powerKw: 235, torqueNm: 400, redlineRpm: 7000, idleRpm: 800,
    gears: [3.3, 2.15, 1.55, 1.18, 0.92, 0.74], finalDrive: 3.8, wheelRadius: 0.32,
    brakeForce: 9200, grip: 1.04, dragCd: 0.32, frontalArea: 2.05,
    length: 4.45, width: 1.85, height: 1.42, color: 0x1f8a4c, accent: 0x222222,
    drivetrain: 'FWD', engineSoundBase: 52,
  },
  {
    id: 'patrol-suv', name: 'Patrol SUV (AWD)', category: 'Law enforcement / utility',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 2250, weightFront: 0.54, powerKw: 300, torqueNm: 640, redlineRpm: 6000, idleRpm: 650,
    gears: [3.8, 2.4, 1.75, 1.3, 1.0, 0.8], finalDrive: 3.3, wheelRadius: 0.37,
    brakeForce: 12000, grip: 0.96, dragCd: 0.42, frontalArea: 2.9,
    length: 5.15, width: 2.05, height: 1.85, color: 0xf2f2f2, accent: 0x1b3a6b,
    drivetrain: 'AWD', engineSoundBase: 48,
  },
];
export function getVehicle(id) { return VEHICLES.find(v => v.id === id) || VEHICLES[0]; }
