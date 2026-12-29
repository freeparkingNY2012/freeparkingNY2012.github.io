// DRIVE AMERICA — vehicle/specs.js
// Initial vehicle roster. Values are flagged verified vs estimated (SPEC §4.1, §6.15).
// Estimated values are procedurally derived and must never be presented as factual.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.specs = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // units: mass kg, wheelbase m, track m, etc.
  const VEHICLES = [
    {
      id: 'citycar',
      name: 'Commuter Sedan',
      verified: false, // estimated
      mass: 1400,
      wheelbase: 2.7,
      track: 1.55,
      cgHeight: 0.55,
      enginePower: 110000,   // W (peak)
      engineTorque: 190,     // N·m
      dragCoef: 0.32,
      frontArea: 2.2,
      tireGrip: 1.0,
      suspensionTravel: 0.18,
      springRate: 22000,
      damperRate: 1800,
      steerMax: 0.6,         // rad, steering lock
      steerRatio: 14,
      brakeForce: 26000,
      wheelInertia: 12,
    },
    {
      id: 'sportscar',
      name: 'Roadster',
      verified: false, // estimated
      mass: 1200,
      wheelbase: 2.5,
      track: 1.6,
      cgHeight: 0.45,
      enginePower: 220000,
      engineTorque: 300,
      dragCoef: 0.28,
      frontArea: 2.0,
      tireGrip: 1.25,
      suspensionTravel: 0.14,
      springRate: 26000,
      damperRate: 2400,
      steerMax: 0.7,
      steerRatio: 13,
      brakeForce: 30000,
      wheelInertia: 10,
    },
    {
      id: 'musclecar',
      name: 'Muscle Coupe',
      verified: false, // estimated
      mass: 1700,
      wheelbase: 2.7,
      track: 1.65,
      cgHeight: 0.58,
      enginePower: 260000,
      engineTorque: 420,
      dragCoef: 0.34,
      frontArea: 2.3,
      tireGrip: 1.1,
      suspensionTravel: 0.16,
      springRate: 24000,
      damperRate: 2200,
      steerMax: 0.62,
      steerRatio: 15,
      brakeForce: 32000,
      wheelInertia: 14,
    },
  ];

  function get(id) { return VEHICLES.find(function (v) { return v.id === id; }); }

  return { VEHICLES: VEHICLES, get: get };
});
