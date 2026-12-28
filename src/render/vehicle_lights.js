// Drive America — vehicle lights rendering (task 3.5.2.1).
// Headlight cones, emissive lamp positions, and signal light states,
// driven from the simulation state. DOM-free render data.
DA.renderVehicleLights = (function () {
  "use strict";

  // Physical lamp placements on the vehicle (body-local coordinates,
  // body axis along +x, forward -z).
  const LAMPS = {
    headlight_left: { position: [2.3, -0.5, -0.85], type: "spot", forward: true },
    headlight_right: { position: [2.3, -0.5, 0.85], type: "spot", forward: true },
    taillight_left: { position: [-2.3, -0.5, -0.85], type: "emissive", forward: false },
    taillight_right: { position: [-2.3, -0.5, 0.85], type: "emissive", forward: false },
    brake_left: { position: [-2.3, -0.3, -0.85], type: "emissive", forward: false },
    brake_right: { position: [-2.3, -0.3, 0.85], type: "emissive", forward: false },
    turn_left: { position: [2.3, 0.6, -0.9], type: "emissive", forward: false },
    turn_right: { position: [2.3, 0.6, 0.9], type: "emissive", forward: false },
  };

  const STATES = { off: "off", on: "on", brake: "brake", signal: "signal" };

  // Compute light render data from the simulation state.
  // state: { position, heading, dayFactor (0..1), brake (bool), turn (none/left/right) }
  function buildLights(state) {
    const dayFactor = state.dayFactor !== undefined ? state.dayFactor : 1;
    const brakeOn = !!state.brake;
    const turn = state.turn || "none";
    const lights = [];

    for (const [name, lamp] of Object.entries(LAMPS)) {
      let active = false;
      let color = [1.0, 0.95, 0.85]; // warm white
      let intensity = 0;
      if (name.startsWith("headlight")) {
        // Headlights activate at night.
        active = dayFactor < 0.5;
        intensity = active ? 1.0 : 0.0;
      } else if (name.startsWith("taillight")) {
        active = true;
        color = [0.8, 0.1, 0.1];
        intensity = 0.8;
      } else if (name.startsWith("brake")) {
        active = brakeOn;
        color = [0.85, 0.05, 0.05];
        intensity = brakeOn ? 1.0 : 0.0;
      } else if (name.startsWith("turn")) {
        const left = name.endsWith("left");
        active = (left && turn === "left") || (!left && turn === "right");
        color = [1.0, 0.5, 0.0];
        intensity = active ? 1.0 : 0.0;
      }
      lights.push({
        name,
        position: lamp.position.slice(),
        type: lamp.type,
        active,
        intensity,
        color,
      });
    }

    // Headlight cone parameters (only when headlights are on).
    const headlightsOn = lights.filter((l) => l.name.startsWith("headlight")).every((l) => l.active);
    const cones = headlightsOn ? [
      {
        name: "headlight_cone",
        position: LAMPS.headlight_left.position.slice(),
        direction: [1, -0.15, -1],
        angle: 0.35, // radians, cone half-angle
        range: 45,
        intensity: 0.9,
      },
      {
        name: "headlight_cone",
        position: LAMPS.headlight_right.position.slice(),
        direction: [1, -0.15, 1],
        angle: 0.35,
        range: 45,
        intensity: 0.9,
      },
    ] : [];

    return { lights, cones };
  }

  return { LAMPS, STATES, buildLights };
})();
