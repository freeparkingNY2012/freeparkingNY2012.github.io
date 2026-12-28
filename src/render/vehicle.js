// Drive America — vehicle body, wheels, and glass rendering (task 3.5.1.1).
// Parametric vehicle body mesh data, wheel rotation, glass shading parameters,
// and mechanical animation hooks driven from simulation state.
// DOM-free mesh data; the GL upload happens in the renderer.
DA.renderVehicle = (function () {
  "use strict";

  // Parametric body dimensions (meters).
  const BODY = {
    length: 4.6,
    width: 1.9,
    height: 1.4,
    wheelRadius: 0.34,
    wheelBase: 2.7,
    trackWidth: 1.6,
    cabinLength: 2.4,
    cabinHeight: 0.9,
    glassOpacity: 0.35,
    glassReflectivity: 0.6,
  };

  // Build the body box geometry as a set of quads (positions + normals).
  // Returns { positions: Float32Array, normals: Float32Array, indices: Uint32Array }
  // for a centered box at the origin, body axis along +x.
  function buildBody() {
    const L = BODY.length, W = BODY.width, H = BODY.height;
    const hw = W / 2, hh = H / 2;
    // Six faces, each with two triangles.
    const faces = [
      // +x front
      [[L / 2, -hh, -hw], [L / 2, hh, -hw], [L / 2, hh, hw], [L / 2, -hh, hw], [1, 0, 0]],
      // -x rear
      [[-L / 2, -hh, hw], [-L / 2, hh, hw], [-L / 2, hh, -hw], [-L / 2, -hh, -hw], [-1, 0, 0]],
      // +z right
      [[-L / 2, -hh, hw], [L / 2, -hh, hw], [L / 2, hh, hw], [-L / 2, hh, hw], [0, 0, 1]],
      // -z left
      [[L / 2, -hh, -hw], [-L / 2, -hh, -hw], [-L / 2, hh, -hw], [L / 2, hh, -hw], [0, 0, -1]],
      // +y top
      [[-L / 2, hh, -hw], [L / 2, hh, -hw], [L / 2, hh, hw], [-L / 2, hh, hw], [0, 1, 0]],
      // -y bottom
      [[-L / 2, -hh, hw], [L / 2, -hh, hw], [L / 2, -hh, -hw], [-L / 2, -hh, -hw], [0, -1, 0]],
    ];
    const positions = [];
    const normals = [];
    const indices = [];
    for (let f = 0; f < faces.length; f++) {
      const base = f * 4;
      const [p0, p1, p2, p3, n] = faces[f];
      for (const p of [p0, p1, p2, p3]) {
        positions.push(p[0], p[1], p[2]);
        normals.push(n[0], n[1], n[2]);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint32Array(indices),
      material: "body",
    };
  }

  // Cabin (glass) box, positioned on top of the body toward the front.
  function buildCabin() {
    const L = BODY.cabinLength, W = BODY.width * 0.9, H = BODY.cabinHeight;
    const hw = W / 2, hh = H / 2;
    const fx = BODY.length / 2 - L / 2 - 0.3;
    const baseY = BODY.height / 2 + hh; // cabin bottom rests on the body top
    const faces = [
      [[fx, -hh + baseY, -hw], [fx, hh + baseY, -hw], [fx, hh + baseY, hw], [fx, -hh + baseY, hw], [1, 0, 0]],
      [[fx - L, -hh + baseY, hw], [fx - L, hh + baseY, hw], [fx - L, hh + baseY, -hw], [fx - L, -hh + baseY, -hw], [-1, 0, 0]],
      [[fx - L, -hh + baseY, hw], [fx, -hh + baseY, hw], [fx, hh + baseY, hw], [fx - L, hh + baseY, hw], [0, 0, 1]],
      [[fx, -hh + baseY, -hw], [fx - L, -hh + baseY, -hw], [fx - L, hh + baseY, -hw], [fx, hh + baseY, -hw], [0, 0, -1]],
      [[fx - L, hh + baseY, -hw], [fx, hh + baseY, -hw], [fx, hh + baseY, hw], [fx - L, hh + baseY, hw], [0, 1, 0]],
      [[fx - L, -hh + baseY, hw], [fx, -hh + baseY, hw], [fx, -hh + baseY, -hw], [fx - L, -hh + baseY, -hw], [0, -1, 0]],
    ];
    const positions = [];
    const normals = [];
    const indices = [];
    for (let f = 0; f < faces.length; f++) {
      const base = f * 4;
      const [p0, p1, p2, p3, n] = faces[f];
      for (const p of [p0, p1, p2, p3]) {
        positions.push(p[0], p[1], p[2]);
        normals.push(n[0], n[1], n[2]);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint32Array(indices),
      material: "glass",
    };
  }

  // Wheel placement: four wheels at the corners of the wheelbase.
  function wheelPositions() {
    const hw = BODY.trackWidth / 2;
    const hb = BODY.wheelBase / 2;
    return [
      { x: hb, y: -BODY.wheelRadius, z: hw, name: "front_left" },
      { x: hb, y: -BODY.wheelRadius, z: -hw, name: "front_right" },
      { x: -hb, y: -BODY.wheelRadius, z: hw, name: "rear_left" },
      { x: -hb, y: -BODY.wheelRadius, z: -hw, name: "rear_right" },
    ];
  }

  // Compute the wheel rotation angle (radians) from the simulation state.
  // speed: meters per second.
  function wheelAngle(speed, dt) {
    const omega = speed / BODY.wheelRadius; // rad/s
    return omega * (dt === undefined ? 1 : dt);
  }

  // Build the complete render state for a vehicle at a given state.
  // state: { position: [x,y,z], heading: yaw, speed }.
  function buildRenderState(state) {
    const heading = state.heading || 0;
    const speed = state.speed || 0;
    // Forward is -z in our convention; body axis is +x, so rotate the mesh
    // by (heading + PI/2) around y to align +x with the heading direction.
    const meshRotation = heading + Math.PI / 2;
    const angle = wheelAngle(speed, 1);
    return {
      body: buildBody(),
      cabin: buildCabin(),
      wheels: wheelPositions().map((w) => Object.assign({}, w, { angle })),
      transform: {
        position: state.position.slice(),
        rotationY: meshRotation,
      },
      glass: {
        opacity: BODY.glassOpacity,
        reflectivity: BODY.glassReflectivity,
      },
    };
  }

  return { BODY, buildBody, buildCabin, wheelPositions, wheelAngle, buildRenderState };
})();
