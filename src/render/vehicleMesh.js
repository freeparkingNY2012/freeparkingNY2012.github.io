// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Procedural vehicle mesh (chassis, cabin, lights, 4 rotating/steering wheels).
 */

import * as THREE from 'three';

export function createVehicleMesh(spec) {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.color ?? 0xc93b2b,
    metalness: 0.45,
    roughness: 0.32,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.15,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.8, roughness: 0.25 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0x550000 });

  // Lower body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.58, 4.45), bodyMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  root.add(chassis);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.25), bodyMat);
  cabin.position.set(0, 1.15, 0.22);
  cabin.castShadow = true;
  root.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 2.02), glassMat);
  windshield.position.set(0, 1.13, 0.22);
  root.add(windshield);

  // Headlights (-Z front)
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headMat);
  hl.position.set(-0.62, 0.66, -2.23);
  const hr = hl.clone();
  hr.position.x = 0.62;
  root.add(hl, hr);

  // Brake lights (+Z rear)
  const bl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.08), brakeMat);
  bl.position.set(-0.6, 0.68, 2.23);
  const br = bl.clone();
  br.position.x = 0.6;
  root.add(bl, br);

  // Wheels (front pair steered)
  const wheelGeo = new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.26, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(spec.wheelRadius * 0.58, spec.wheelRadius * 0.58, 0.28, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const halfW = 0.96;
  const halfL = spec.wheelbase * 0.5;
  const positions = [
    [-halfW, spec.wheelRadius, -halfL, true],
    [halfW, spec.wheelRadius, -halfL, true],
    [-halfW, spec.wheelRadius, halfL, false],
    [halfW, spec.wheelRadius, halfL, false],
  ];

  const wheels = [];
  for (const [x, y, z, front] of positions) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const spinGroup = new THREE.Group();
    spinGroup.add(new THREE.Mesh(wheelGeo, wheelMat));
    spinGroup.add(new THREE.Mesh(rimGeo, rimMat));
    pivot.add(spinGroup);
    root.add(pivot);
    wheels.push({ pivot, spinGroup, front });
  }

  function sync(state) {
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(state.pitchRad || 0, state.yaw, state.rollRad || 0);
    for (const w of wheels) {
      if (w.front) w.pivot.rotation.y = state.steerAngle;
      w.spinGroup.rotation.x = -state.wheelSpin;
    }
    brakeMat.color.setHex(state.brake > 0.05 || state.handbrake > 0.05 ? 0xff2222 : 0x550000);
  }

  function setColor(hex) {
    bodyMat.color.setHex(hex);
  }

  return { root, sync, setColor };
}
