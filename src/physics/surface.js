export function computeSurfaceGrip(baseSurfaceGrip, weatherGrip, tireGrip, simGripMult = 1.0) {
  return Math.max(0.25, baseSurfaceGrip * weatherGrip * tireGrip * simGripMult);
}
