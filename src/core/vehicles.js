/*
 * core/vehicles.js — vehicle specification catalog.
 *
 * IMPORTANT (SPEC 4.1 / 6.15): real manufacturer figures must be labeled as
 * verified; everything else is an estimate. Where a number is a plausible
 * public figure it is marked `verified:false` unless explicitly sourced.
 * We never present estimated values as verified.
 *
 * Units: SI. Mass kg, torque Nm, power kW, lengths m, CdA m^2.
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});

  // Geometric gear set generator (keeps data compact, ratios plausible).
  function gears(count, first, last) {
    const arr = [];
    const r = Math.pow(last / first, 1 / (count - 1));
    for (let i = 0; i < count; i++) arr.push(+(first * Math.pow(r, i)).toFixed(3));
    return arr;
  }

  const CATALOG = [
    {
      id: 'mustang_gt', name: 'Mustang GT', cls: 'American muscle',
      drive: 'rwd', verified: false,
      mass: 1685, wheelRadius: 0.34, CdA: 0.74,
      a: 1.27, b: 1.45, track: 1.92,
      peakTorqueNm: 556, torqueRpm: 4600, powerKw: 343, redlineRpm: 7400,
      gearRatios: gears(6, 3.66, 0.85), finalDrive: 3.31,
      Cfront: 11.0, Crear: 12.5, brakeForce: 14000,
    },
    {
      id: 'camaro_ss', name: 'Camaro SS', cls: 'American muscle',
      drive: 'rwd', verified: false,
      mass: 1720, wheelRadius: 0.335, CdA: 0.71,
      a: 1.25, b: 1.47, track: 1.91,
      peakTorqueNm: 617, torqueRpm: 4400, powerKw: 339, redlineRpm: 6600,
      gearRatios: gears(6, 3.9, 0.82), finalDrive: 3.45,
      Cfront: 11.5, Crear: 13.0, brakeForce: 14500,
    },
    {
      id: 'civic_si', name: 'Civic Si', cls: 'Daily driver',
      drive: 'fwd', verified: false,
      mass: 1320, wheelRadius: 0.32, CdA: 0.62,
      a: 1.05, b: 1.20, track: 1.55,
      peakTorqueNm: 260, torqueRpm: 2200, powerKw: 149, redlineRpm: 6500,
      gearRatios: gears(6, 3.6, 0.72), finalDrive: 4.11,
      Cfront: 10.5, Crear: 9.5, brakeForce: 9000,
    },
    {
      id: 'porsche_911', name: 'Porsche 911', cls: 'German performance',
      drive: 'awd', verified: false,
      mass: 1585, wheelRadius: 0.335, CdA: 0.62,
      a: 1.18, b: 1.42, track: 1.60,
      peakTorqueNm: 530, torqueRpm: 2300, powerKw: 331, redlineRpm: 7500,
      gearRatios: gears(7, 3.9, 0.71), finalDrive: 3.44,
      Cfront: 12.0, Crear: 13.5, brakeForce: 14000,
    },
    {
      id: 'toyota_supra', name: 'Toyota Supra', cls: 'Japanese sports',
      drive: 'rwd', verified: false,
      mass: 1520, wheelRadius: 0.33, CdA: 0.64,
      a: 1.20, b: 1.40, track: 1.60,
      peakTorqueNm: 500, torqueRpm: 1600, powerKw: 250, redlineRpm: 7000,
      gearRatios: gears(8, 4.6, 0.68), finalDrive: 3.15,
      Cfront: 11.8, Crear: 13.2, brakeForce: 13000,
    },
    {
      id: 'ferrari_f8', name: 'Ferrari F8', cls: 'Supercar',
      drive: 'rwd', verified: false,
      mass: 1435, wheelRadius: 0.34, CdA: 0.58,
      a: 1.18, b: 1.40, track: 1.66,
      peakTorqueNm: 770, torqueRpm: 3250, powerKw: 530, redlineRpm: 8000,
      gearRatios: gears(7, 3.8, 0.86), finalDrive: 3.9,
      Cfront: 13.0, Crear: 14.5, brakeForce: 16000,
    },
    {
      id: 'mx5_miata', name: 'MX-5 Miata', cls: 'Japanese sports',
      drive: 'rwd', verified: false,
      mass: 1050, wheelRadius: 0.31, CdA: 0.55,
      a: 1.00, b: 1.10, track: 1.49,
      peakTorqueNm: 205, torqueRpm: 4600, powerKw: 135, redlineRpm: 7200,
      gearRatios: gears(6, 3.8, 0.84), finalDrive: 3.63,
      Cfront: 9.5, Crear: 10.5, brakeForce: 8000,
    },
    {
      id: 'f150', name: 'F-150 Pickup', cls: 'Truck / daily',
      drive: '4wd', verified: false,
      mass: 2150, wheelRadius: 0.37, CdA: 1.05,
      a: 1.45, b: 1.55, track: 1.78,
      peakTorqueNm: 672, torqueRpm: 3000, powerKw: 290, redlineRpm: 6000,
      gearRatios: gears(10, 4.7, 0.63), finalDrive: 3.55,
      Cfront: 10.0, Crear: 11.0, brakeForce: 15000,
    },
  ];

  function getVehicle(id) {
    return CATALOG.find((v) => v.id === id) || CATALOG[0];
  }

  const api = { CATALOG, getVehicle, gears };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.vehicles = api;
})(typeof window !== 'undefined' ? window : globalThis);
