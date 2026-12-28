// Vehicle catalogue (shipped schema; see ADR-005 and ADR-012).
// Unless a record explicitly lists sourceFields, it is a stylised archetype:
// figures are gameplay parameters, NOT verified manufacturer specifications.
// The source-backed entry keeps its stable id for existing saves. Its numeric
// confidence is entry-level only; sourceFields and estimatedFields are the
// authoritative per-field provenance labels.
export const VEHICLES = [
  {
    id: 'muscle-rwd', name: 'Ford Mustang GT Fastback (2024)', category: 'American muscle',
    confidence: 0.9, confidenceLabel: 'manufacturer for sourceFields only',
    note: 'Manufacturer reference with game adaptations; unlisted gameplay fields are not verified factory data.',
    specSource: 'https://media.ford.com/content/dam/fordmedia/Europe/en/2024/01/NewMustang/2024_Ford_Mustang_technical_specification_EU.pdf',
    sourceAccessed: '2026-12-28',
    sourceVariant: 'Ford Mustang GT fastback, 6-speed manual, European specification; 3.55 final-drive option',
    sourceFields: {
      mass: '1808 kg: Ford estimated fastback-manual kerbweight (75 kg driver, full fluids, 90% fuel); used as the game mass approximation',
      powerKw: '328 kW (446 PS) at 7250 rpm; rounded kW equivalent used by the game',
      torqueNm: '540 Nm at 5100 rpm',
      gears: '3.237, 2.104, 1.422, 1.000, 0.814, 0.622 — Ford six-speed manual ratios',
      finalDrive: '3.55:1 — selected from the published GT options',
      length: '4810 mm', width: '1916 mm excluding mirrors', wheelbase: '2719 mm',
      height: '1394–1414 mm fastback range; game uses the 1394 mm lower bound as a visual-envelope choice',
      drivetrain: 'front-engine, rear-wheel drive',
    },
    estimatedFields: ['weightFront', 'redlineRpm', 'idleRpm', 'wheelRadius', 'brakeForce', 'grip', 'dragCd', 'frontalArea', 'engineSoundBase'],
    mass: 1808, weightFront: 0.52, powerKw: 328, torqueNm: 540, redlineRpm: 7500, idleRpm: 750,
    gears: [3.237, 2.104, 1.422, 1.0, 0.814, 0.622], finalDrive: 3.55, wheelRadius: 0.34, wheelbase: 2.719,
    brakeForce: 9800, grip: 1.02, dragCd: 0.38, frontalArea: 2.2,
    length: 4.81, width: 1.916, height: 1.394, color: 0xb3202a, accent: 0x111111,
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
  {
    id: 'full-size-pickup', name: 'Full-Size Pickup (4x4)', category: 'Full-size pickup / utility',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.', bodyStyle: 'pickup',
    mass: 2650, weightFront: 0.56, powerKw: 290, torqueNm: 650, redlineRpm: 6000, idleRpm: 650,
    gears: [3.8, 2.3, 1.55, 1.15, 0.85, 0.65], finalDrive: 3.55, wheelRadius: 0.39,
    brakeForce: 14000, grip: 0.98, dragCd: 0.43, frontalArea: 3.3,
    length: 5.65, width: 2.08, height: 1.95, color: 0x6b7280, accent: 0x202020,
    drivetrain: 'AWD', engineSoundBase: 42,
  },
  {
    id: 'classic-muscle', name: 'Classic Muscle Coupe (RWD)', category: 'Classic American muscle',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.', bodyStyle: 'classic-muscle',
    mass: 1720, weightFront: 0.53, powerKw: 300, torqueNm: 540, redlineRpm: 6500, idleRpm: 700,
    gears: [3.2, 2.0, 1.35, 1.0], finalDrive: 3.55, wheelRadius: 0.35,
    brakeForce: 10500, grip: 1.0, dragCd: 0.40, frontalArea: 2.25,
    length: 4.95, width: 1.95, height: 1.35, color: 0x3d5a40, accent: 0xd8d8d8,
    drivetrain: 'RWD', engineSoundBase: 58,
  },
  {
    id: 'wagon-suv', name: 'Family Wagon / SUV (AWD)', category: 'Wagon / family SUV',
    confidence: 0.35, note: 'Stylised archetype — not verified factory data.', bodyStyle: 'wagon',
    mass: 1950, weightFront: 0.56, powerKw: 190, torqueNm: 360, redlineRpm: 6000, idleRpm: 700,
    gears: [3.7, 2.25, 1.6, 1.2, 0.95, 0.75], finalDrive: 3.4, wheelRadius: 0.35,
    brakeForce: 11000, grip: 1.0, dragCd: 0.36, frontalArea: 2.65,
    length: 4.85, width: 1.90, height: 1.65, color: 0x8a6f4d, accent: 0x222222,
    drivetrain: 'AWD', engineSoundBase: 46,
  },
];
export function getVehicle(id) { return VEHICLES.find(v => v.id === id) || VEHICLES[0]; }

// Human-readable, inert provenance text for the garage. The URL is deliberately
// text rather than a link: the shipped game must not load external resources.
export function vehicleProvenanceText(v) {
  if (!v.specSource) return `${v.note} Confidence ${v.confidence}.`;
  const sourced = Object.keys(v.sourceFields || {}).join(', ');
  const estimated = (v.estimatedFields || []).join(', ');
  return `${v.note} Confidence ${v.confidence} (${v.confidenceLabel || 'entry-level'}). Source: ${v.specSource} (accessed ${v.sourceAccessed}). Sourced fields: ${sourced}. Estimated gameplay fields: ${estimated}.`;
}
