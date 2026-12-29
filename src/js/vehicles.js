// Vehicle roster + data schema (Tasks 7.1.x, 7.2.x, ADR-005).
// IMPORTANT (MASTER §12): every entry below is `confidence: "estimated"` — plausible class-level
// figures pending manufacturer-source validation (task 7.1.2.1). Nothing here is presented as
// verified. The garage UI displays this label. Do not raise confidence without a cited source.

const ESTIMATED_SOURCE =
  'Estimated from published class-level figures; pending manufacturer-source validation (task 7.1.2.1).';

function v(o) {
  return Object.assign(
    {
      confidence: 'estimated',
      specSource: ESTIMATED_SOURCE,
      // dynamics defaults shared unless overridden
      wheelRadius: 0.34,
      brakeMaxDecel: 9.5, // m/s^2 at full pedal, warm, before fade
      brakeBiasFront: 0.62,
      tire: { muPeak: 1.05, corneringStiffnessPerLoad: 12.0 },
      aero: { dragArea: 0.62, downforceArea: 1.1, aeroBalanceFront: 0.42 },
      suspension: { restDeflection: 0.09, travel: 0.22 },
      cogHeight: 0.48,
      idleRpm: 750,
      electric: false,
    },
    o
  );
}

export const VEHICLES = [
  v({
    id: 'mustang-gt',
    name: 'Ford Mustang GT',
    short: 'Mustang GT',
    classLabel: 'American muscle',
    year: '2024',
    drivetrain: 'RWD',
    massKg: 1630,
    wheelbase: 2.72,
    track: 1.60,
    frontWeightShare: 0.54,
    engine: { type: '5.0L V8 NA', redlineRpm: 7500, peakTorqueNm: 570, peakPowerHp: 486 },
    torqueCurve: [[1000, 380], [2500, 480], [4000, 545], [5300, 570], [6500, 540], [7500, 470]],
    gears: [3.66, 2.43, 1.69, 1.31, 1.0, 0.65],
    finalDrive: 3.55,
    dims: { length: 4.81, width: 1.92, bodyHeight: 0.62, cabinHeight: 0.42, hoodHeight: 0.30 },
    paint: '#c22430',
    taxiLike: false,
  }),
  v({
    id: 'corvette-c8',
    name: 'Chevrolet Corvette Stingray',
    short: 'Corvette C8',
    classLabel: 'American mid-engine sports',
    year: '2024',
    drivetrain: 'RWD',
    massKg: 1530,
    wheelbase: 2.70,
    track: 1.62,
    frontWeightShare: 0.40,
    cogHeight: 0.42,
    engine: { type: '6.2L V8 NA', redlineRpm: 6500, peakTorqueNm: 637, peakPowerHp: 495 },
    torqueCurve: [[1000, 430], [2500, 540], [4000, 610], [5200, 637], [6500, 560]],
    gears: [3.23, 2.29, 1.65, 1.22, 0.93, 0.71, 0.55, 0.43],
    finalDrive: 3.56,
    aero: { dragArea: 0.60, downforceArea: 2.0, aeroBalanceFront: 0.38 },
    dims: { length: 4.65, width: 1.94, bodyHeight: 0.55, cabinHeight: 0.36, hoodHeight: 0.22 },
    paint: '#e8b10e',
  }),
  v({
    id: 'challenger-hellcat',
    name: 'Dodge Challenger SRT Hellcat',
    short: 'Challenger Hellcat',
    classLabel: 'American muscle (supercharged)',
    year: '2023',
    drivetrain: 'RWD',
    massKg: 1905,
    wheelbase: 2.95,
    track: 1.66,
    frontWeightShare: 0.57,
    wheelRadius: 0.36,
    engine: { type: '6.2L V8 supercharged', redlineRpm: 7100, peakTorqueNm: 881, peakPowerHp: 717 },
    torqueCurve: [[1200, 560], [2800, 760], [4200, 881], [5500, 850], [7100, 720]],
    gears: [4.71, 3.13, 2.10, 1.67, 1.28, 1.0, 0.84, 0.67],
    finalDrive: 2.62,
    aero: { dragArea: 0.78, downforceArea: 1.2, aeroBalanceFront: 0.45 },
    dims: { length: 5.02, width: 2.01, bodyHeight: 0.66, cabinHeight: 0.40, hoodHeight: 0.34 },
    paint: '#1d4ed8',
  }),
  v({
    id: 'porsche-911',
    name: 'Porsche 911 Carrera',
    short: '911 Carrera',
    classLabel: 'German sports',
    year: '2024',
    drivetrain: 'RWD',
    massKg: 1505,
    wheelbase: 2.45,
    track: 1.56,
    frontWeightShare: 0.40,
    cogHeight: 0.44,
    engine: { type: '3.0L twin-turbo flat-6', redlineRpm: 7800, peakTorqueNm: 450, peakPowerHp: 394 },
    torqueCurve: [[1500, 300], [2500, 420], [4000, 450], [6000, 430], [7800, 360]],
    gears: [3.91, 3.04, 2.31, 1.77, 1.36, 1.05, 0.81, 0.63],
    finalDrive: 3.25,
    aero: { dragArea: 0.58, downforceArea: 1.4, aeroBalanceFront: 0.40 },
    dims: { length: 4.52, width: 1.85, bodyHeight: 0.52, cabinHeight: 0.36, hoodHeight: 0.24 },
    paint: '#9ca3af',
  }),
  v({
    id: 'gr-supra',
    name: 'Toyota GR Supra 3.0',
    short: 'GR Supra',
    classLabel: 'Japanese sports',
    year: '2024',
    drivetrain: 'RWD',
    massKg: 1540,
    wheelbase: 2.47,
    track: 1.58,
    frontWeightShare: 0.50,
    engine: { type: '3.0L turbo I6', redlineRpm: 7200, peakTorqueNm: 500, peakPowerHp: 382 },
    torqueCurve: [[1400, 350], [2600, 470], [4200, 500], [5800, 460], [7200, 380]],
    gears: [5.0, 3.2, 2.1, 1.7, 1.3, 1.0, 0.82, 0.67],
    finalDrive: 3.15,
    aero: { dragArea: 0.60, downforceArea: 1.3, aeroBalanceFront: 0.42 },
    dims: { length: 4.38, width: 1.85, bodyHeight: 0.54, cabinHeight: 0.34, hoodHeight: 0.26 },
    paint: '#dc2626',
  }),
  v({
    id: 'model3-performance',
    name: 'Tesla Model 3 Performance',
    short: 'Model 3 Perf.',
    classLabel: 'Electric performance sedan',
    year: '2024',
    drivetrain: 'AWD',
    massKg: 1845,
    wheelbase: 2.87,
    track: 1.64,
    frontWeightShare: 0.48,
    electric: true,
    idleRpm: 0,
    engine: { type: 'Dual electric motors', redlineRpm: 16000, peakTorqueNm: 639, peakPowerHp: 510 },
    torqueCurve: [[0, 639], [3000, 639], [7000, 520], [12000, 330], [16000, 210]],
    gears: [1.0],
    finalDrive: 9.0,
    aero: { dragArea: 0.56, downforceArea: 1.0, aeroBalanceFront: 0.44 },
    dims: { length: 4.72, width: 1.93, bodyHeight: 0.58, cabinHeight: 0.40, hoodHeight: 0.26 },
    paint: '#e5e7eb',
  }),
  v({
    id: 'ranger-2024',
    name: 'Ford Ranger (mid-size truck)',
    short: 'Ranger',
    classLabel: 'American mid-size pickup',
    year: '2024',
    drivetrain: 'RWD',
    massKg: 2090,
    wheelbase: 3.27,
    track: 1.71,
    frontWeightShare: 0.56,
    engine: { type: '2.3L turbo I4', redlineRpm: 6000, peakTorqueNm: 420, peakPowerHp: 270 },
    torqueCurve: [[1000, 250], [2200, 380], [3500, 420], [4500, 400], [6000, 300]],
    gears: [3.4, 2.1, 1.45, 1.1, 0.85, 0.67],
    finalDrive: 3.73,
    cogHeight: 0.72,
    suspension: { restDeflection: 0.11, travel: 0.26 },
    dims: { length: 5.36, width: 1.92, bodyHeight: 0.85, cabinHeight: 0.50, hoodHeight: 0.42 },
    paint: '#7c5a2e',
    taxiLike: false,
  }),
  v({
    id: 'charger-1969',
    name: 'Dodge Charger (1969, 440-class archetype)',
    short: 'Charger 1969',
    classLabel: 'Classic American muscle',
    year: '1969',
    drivetrain: 'RWD',
    massKg: 1740,
    wheelbase: 3.0,
    track: 1.5,
    frontWeightShare: 0.56,
    engine: { type: '7.2L V8', redlineRpm: 5500, peakTorqueNm: 650, peakPowerHp: 375 },
    torqueCurve: [[800, 420], [2000, 560], [3200, 650], [4200, 630], [5500, 520]],
    gears: [2.48, 1.48, 1.0, 0.73],
    finalDrive: 3.23,
    dims: { length: 5.17, width: 1.97, bodyHeight: 0.75, cabinHeight: 0.48, hoodHeight: 0.35 },
    paint: '#20406b',
    taxiLike: false,
  }),
  v({
    id: 'outback-2024',
    name: 'Subaru Outback-class wagon',
    short: 'Outback',
    classLabel: 'AWD wagon / crossover',
    year: '2024',
    drivetrain: 'AWD',
    massKg: 1660,
    wheelbase: 2.75,
    track: 1.6,
    frontWeightShare: 0.52,
    engine: { type: '2.4L turbo H4', redlineRpm: 6000, peakTorqueNm: 350, peakPowerHp: 260 },
    torqueCurve: [[1200, 220], [2400, 330], [4000, 350], [5200, 300], [6000, 240]],
    gears: [3.6, 2.1, 1.4, 1.0, 0.8, 0.65],
    finalDrive: 3.7,
    dims: { length: 4.86, width: 1.88, bodyHeight: 0.82, cabinHeight: 0.52, hoodHeight: 0.35 },
    paint: '#3d5a47',
    taxiLike: false,
  }),
];

export function getVehicle(id) {
  return VEHICLES.find((x) => x.id === id) || VEHICLES[0];
}

// Piecewise-linear torque lookup (Nm) at rpm. Pure.
export function torqueAt(def, rpm) {
  const c = def.torqueCurve;
  if (!c || c.length === 0) return 0;
  if (rpm <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (rpm <= c[i][0]) {
      const [x0, y0] = c[i - 1], [x1, y1] = c[i];
      const t = x1 === x0 ? 0 : (rpm - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return c[c.length - 1][1];
}
