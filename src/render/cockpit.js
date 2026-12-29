// Drive America — cockpit rendering (task 3.5.2.1).
// Dashboard and instrument render data driven from simulation values
// (speed, RPM, gear, fuel). DOM-free render data.
DA.renderCockpit = (function () {
  "use strict";

  // Instrument geometry parameters (dashboard panel and gauges).
  const PANEL = {
    width: 1.6,
    height: 0.35,
    depth: 0.6,
    x: 1.4,        // dashboard plane position (body-local, forward)
    y: 0.95,       // top of the dashboard
    z: 0,
  };

  // Gauges: each has a value domain and a mapping to an angle.
  const GAUGES = {
    speed: { min: 0, max: 220, label: "km/h", unit: "km/h" },
    rpm: { min: 0, max: 7000, label: "RPM", unit: "rpm" },
    fuel: { min: 0, max: 100, label: "Fuel", unit: "%" },
    gear: { min: 0, max: 6, label: "Gear", unit: "" },
  };

  // Map a value into the gauge's angular range [-0.9, 0.9] radians.
  function gaugeAngle(gaugeKey, value) {
    const g = GAUGES[gaugeKey];
    if (!g) return 0;
    const t = Math.max(0, Math.min(1, (value - g.min) / (g.max - g.min)));
    return -0.9 + t * 1.8;
  }

  // Normalize a raw simulation value for a gauge.
  function normalizeValue(gaugeKey, raw) {
    const g = GAUGES[gaugeKey];
    if (!g) return 0;
    return Math.max(g.min, Math.min(g.max, raw));
  }

  // Build the cockpit render state from simulation values.
  // sim: { speedKmh, rpm, fuel, gear }
  function buildCockpit(sim) {
    const values = {
      speed: normalizeValue("speed", sim.speedKmh || 0),
      rpm: normalizeValue("rpm", sim.rpm || 0),
      fuel: normalizeValue("fuel", sim.fuel || 0),
      gear: Math.max(0, Math.min(6, sim.gear || 0)),
    };
    return {
      panel: {
        width: PANEL.width,
        height: PANEL.height,
        depth: PANEL.depth,
        position: [PANEL.x, PANEL.y, PANEL.z],
      },
      gauges: Object.keys(GAUGES).map((key) => ({
        name: key,
        label: GAUGES[key].label,
        unit: GAUGES[key].unit,
        min: GAUGES[key].min,
        max: GAUGES[key].max,
        value: values[key],
        angle: gaugeAngle(key, values[key]),
      })),
      values,
    };
  }

  return { PANEL, GAUGES, gaugeAngle, normalizeValue, buildCockpit };
})();
