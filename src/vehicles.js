// Vehicle catalogue.
// IMPORTANT (SPEC §4.1): most entries are *archetypes inspired by* real
// vehicle categories. Their figures are gameplay parameters, not verified
// manufacturer specifications. A sourced record must carry an explicit source
// URL, field list, and per-field confidence; unsourced fields stay estimated.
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
    // Manufacturer-sourced (task 7.1.2.1, #38). Headline figures verified against
    // cited press/manufacturers sources below; gearing/aero/brakes remain
    // gameplay estimates (labelled — aeroCd, finalDrive, brakeForce, grip, idleRpm).
    id: 'supercar-rwd', name: 'Chevrolet Corvette Stingray (2020 C8)', category: 'American supercar',
    confidence: 0.9,
    note: 'Factory headline specs (mass, power, torque, redline, weight split, dims, wheelbase) sourced; aero/gearing/brakes not verified against factory data.',
    mass: 1527, weightFront: 0.394, powerKw: 369, torqueNm: 637, redlineRpm: 6600, idleRpm: 950,
    gears: [3.4, 2.4, 1.8, 1.35, 1.05, 0.82, 0.65], finalDrive: 3.2, wheelRadius: 0.346,
    brakeForce: 11500, grip: 1.12, dragCd: 0.33, frontalArea: 2.0,
    length: 4.63, width: 1.93, height: 1.23, color: 0xf2a007, accent: 0x141414,
    drivetrain: 'RWD', engineSoundBase: 80,
    wheelbase: 2.72,
    sources: [
      'https://www.motortrend.com/news/2020-chevrolet-corvette-c8-specs-horsepower-dimensions-torque',
      'https://www.caranddriver.com/reviews/a29462701/2020-chevy-corvette-by-the-numbers/',
      'https://www.roadandtrack.com/new-cars/future-cars/a28437032/c8-mid-engine-corvette-stingray-2020-photos-specs/',
    ],
    verifiedFields: ['mass(dry 1,527 kg / 3,366 lb)', 'weightFront=0.394 (60.6% rear, MotorTrend)', 'powerKw=369 (495 hp @6450)', 'torqueNm=637 (470 lb-ft @5150)', 'redlineRpm=6600 (R&T rev limiter)', 'length=4.63 m width=1.93 m height=1.23 m (182.3/76.1/48.6 in)', 'wheelbase=2.72 m (107.2 in)', 'drivetrain=RWD, DCT 8-speed'],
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
    id: 'mustang-gt-2026', name: 'Ford Mustang GT Fastback (2026)', category: 'American muscle',
    manufacturer: 'Ford', model: 'Mustang', year: 2026, trim: 'GT Fastback automatic',
    bodyStyle: 'Fastback', transmission: '10-speed SelectShift automatic',
    confidence: 1,
    note: 'Ford-published 2026 GT fastback automatic specifications; SI conversions are documented in specSource. Unsourced handling/gameplay fields remain estimated.',
    specSource: 'Ford, 2026 Ford Mustang Technical Specifications, 07/20/26 v1.1 (US); SI values converted from the published US units below.',
    sourceUrl: 'https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2026/specs/2026_Mustang_Technical_Specs.pdf',
    sourceMarket: 'US',
    sourceConfiguration: 'Mustang GT fastback, automatic transmission, standard 3.15 final drive; GT Performance Package (67J) not included.',
    sourceValues: {
      curbWeightLb: 3766, powerHp: 480, torqueLbFt: 415,
      lengthIn: 189.4, widthMirrorsFoldedIn: 76.1, heightFastbackIn: 55.0, wheelbaseIn: 107.0,
      reverseRatio: 4.86,
    },
    conversion: 'kg = lb × 0.45359237; kW = hp × 0.745699872; Nm = lb-ft × 1.355817948; m = in × 0.0254',
    sourceFields: ['manufacturer', 'model', 'year', 'trim', 'bodyStyle', 'transmission', 'mass', 'length', 'width', 'height', 'wheelbase', 'powerKw', 'torqueNm', 'gears', 'finalDrive', 'drivetrain'],
    sourceTables: {
      manufacturer: 'Drivetrain', model: 'Body information', year: 'Document title',
      trim: 'Engine specifications / automatic transmission / exterior dimensions',
      bodyStyle: 'Body information — fastback', transmission: 'Automatic transmission — 10-speed SelectShift',
      mass: 'Exterior dimensions — curb weight, fastback automatic',
      length: 'Exterior dimensions — overall length', width: 'Exterior dimensions — width, mirrors folded',
      height: 'Exterior dimensions — overall height, fastback', wheelbase: 'Exterior dimensions — wheelbase',
      powerKw: 'Engine specifications — 5.0L Coyote V8 (Mustang GT), standard output',
      torqueNm: 'Engine specifications — 5.0L Coyote V8 (Mustang GT), standard output',
      gears: 'Automatic transmission — GT ratios (reverse 4.86)', finalDrive: 'Automatic transmission — standard 3.15; optional 3.55 excluded',
      drivetrain: 'Drivetrain — front engine, rear-wheel drive',
    },
    confidenceByField: {
      manufacturer: 1, model: 1, year: 1, trim: 1, bodyStyle: 1, transmission: 1,
      mass: 1, length: 1, width: 1, height: 1, wheelbase: 1,
      powerKw: 1, torqueNm: 1, gears: 1, finalDrive: 1, drivetrain: 1,
      weightFront: 0.35, redlineRpm: 0.35, idleRpm: 0.35, wheelRadius: 0.35,
      brakeForce: 0.35, grip: 0.35, dragCd: 0.35, frontalArea: 0.35, engineSoundBase: 0.35,
      category: 0.35, color: 0.35, accent: 0.35,
    },
    mass: 1708.23, weightFront: 0.54, powerKw: 357.94, torqueNm: 562.66, redlineRpm: 7000, idleRpm: 750,
    gears: [4.70, 2.99, 2.15, 1.77, 1.52, 1.28, 1.00, 0.85, 0.69, 0.64], finalDrive: 3.15, wheelRadius: 0.34,
    brakeForce: 11500, grip: 1.02, dragCd: 0.38, frontalArea: 2.2,
    length: 4.81076, width: 1.93294, height: 1.397, wheelbase: 2.7178,
    color: 0xc22430, accent: 0x111111,
    drivetrain: 'RWD', engineSoundBase: 55,
  },
  {
    id: 'full-size-pickup', name: 'Full-Size Pickup (AWD)', category: 'Truck / utility',
    bodyStyle: 'pickup', confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 2600, weightFront: 0.58, powerKw: 290, torqueNm: 640, redlineRpm: 6000, idleRpm: 650,
    gears: [3.8, 2.2, 1.5, 1.1, 0.85, 0.7], finalDrive: 3.73, wheelRadius: 0.39,
    brakeForce: 13500, grip: 0.96, dragCd: 0.43, frontalArea: 3.1,
    length: 5.65, width: 2.05, height: 1.95, color: 0x38536b, accent: 0x171717,
    drivetrain: 'AWD', engineSoundBase: 48,
  },
  {
    id: 'classic-muscle', name: 'Classic Muscle Coupe (RWD)', category: 'Classic American muscle',
    bodyStyle: 'classic-muscle', confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 1650, weightFront: 0.55, powerKw: 300, torqueNm: 540, redlineRpm: 6200, idleRpm: 700,
    gears: [3.0, 2.0, 1.4, 1.0, 0.8, 0.65], finalDrive: 3.55, wheelRadius: 0.33,
    brakeForce: 9500, grip: 1.0, dragCd: 0.39, frontalArea: 2.25,
    length: 4.9, width: 1.9, height: 1.35, color: 0x8b1e1e, accent: 0x111111,
    drivetrain: 'RWD', engineSoundBase: 52,
  },
  {
    id: 'family-wagon', name: 'Family Wagon (AWD)', category: 'Wagon / family',
    bodyStyle: 'wagon', confidence: 0.35, note: 'Stylised archetype — not verified factory data.',
    mass: 1750, weightFront: 0.58, powerKw: 180, torqueNm: 350, redlineRpm: 6000, idleRpm: 750,
    gears: [3.5, 2.1, 1.5, 1.1, 0.85, 0.7], finalDrive: 3.4, wheelRadius: 0.33,
    brakeForce: 10000, grip: 1.0, dragCd: 0.32, frontalArea: 2.35,
    length: 4.85, width: 1.85, height: 1.5, color: 0x5b6f52, accent: 0x222222,
    drivetrain: 'AWD', engineSoundBase: 45,
  },
];
export function getVehicle(id) { return VEHICLES.find(v => v.id === id) || VEHICLES[0]; }

export function isManufacturerSourced(vehicle) {
  if (!vehicle || vehicle.confidence !== 1 || typeof vehicle.sourceUrl !== 'string' ||
      !vehicle.sourceUrl.startsWith('https://') || typeof vehicle.specSource !== 'string' ||
      !Array.isArray(vehicle.sourceFields) || vehicle.sourceFields.length === 0 ||
      !vehicle.confidenceByField || typeof vehicle.confidenceByField !== 'object' ||
      !vehicle.sourceTables || typeof vehicle.sourceTables !== 'object') return false;
  return vehicle.sourceFields.every((field) =>
    typeof field === 'string' && vehicle.sourceFields.includes(field) &&
    typeof vehicle.sourceTables[field] === 'string' &&
    confidenceForField(vehicle, field) === 1);
}
export function confidenceForField(vehicle, field) {
  if (vehicle?.confidenceByField && typeof vehicle.confidenceByField === 'object') {
    // A sourced entry must opt in to confidence for every field. Never let an
    // unlisted gameplay/visual field inherit the entry-level sourced confidence.
    return vehicle.confidenceByField[field] ?? 0;
  }
  return vehicle?.confidence ?? 0;
}
