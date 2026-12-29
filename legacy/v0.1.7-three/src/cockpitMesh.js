/**
 * Procedural 3D cockpit dashboard shell with real physics-driven instruments.
 * Uses src/cockpit.js (mapCockpitInstruments) — zero external assets.
 */

import * as THREE from 'three';
import { mapCockpitInstruments } from './cockpit.js';

export function createCockpitGroup() {
  const group = new THREE.Group();
  group.name = 'cockpit-dashboard';

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.82, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.55 });
  const dialFaceMat = new THREE.MeshBasicMaterial({ color: 0x0b1120 });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const rpmNeedleMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const redlineMat = new THREE.MeshBasicMaterial({ color: 0x3b0a0a });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0x3b0a0a });

  // Main dashboard cowl
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 0.42), dashMat);
  cowl.position.set(0, 0.92, -0.78);
  group.add(cowl);

  // Instrument cluster bezel
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.15, 0.06), trimMat);
  bezel.position.set(0, 1.03, -0.62);
  group.add(bezel);

  // Speedometer dial (left) & tachometer dial (right)
  const dialGeo = new THREE.CircleGeometry(0.056, 20);
  const speedDial = new THREE.Mesh(dialGeo, dialFaceMat);
  speedDial.position.set(-0.14, 1.03, -0.585);
  const rpmDial = new THREE.Mesh(dialGeo, dialFaceMat);
  rpmDial.position.set(0.14, 1.03, -0.585);
  group.add(speedDial, rpmDial);

  // Pivoting needles
  const needleGeo = new THREE.BoxGeometry(0.008, 0.048, 0.006);
  needleGeo.translate(0, 0.022, 0);

  const speedPivot = new THREE.Group();
  speedPivot.position.set(-0.14, 1.03, -0.58);
  speedPivot.add(new THREE.Mesh(needleGeo, needleMat));

  const rpmPivot = new THREE.Group();
  rpmPivot.position.set(0.14, 1.03, -0.58);
  rpmPivot.add(new THREE.Mesh(needleGeo, rpmNeedleMat));
  group.add(speedPivot, rpmPivot);

  // Warning lamps (redline + brake)
  const lampGeo = new THREE.CircleGeometry(0.012, 12);
  const redlineLamp = new THREE.Mesh(lampGeo, redlineMat);
  redlineLamp.position.set(0.02, 1.06, -0.582);
  const brakeLamp = new THREE.Mesh(lampGeo, brakeMat);
  brakeLamp.position.set(-0.02, 1.06, -0.582);
  group.add(redlineLamp, brakeLamp);

  function update(state) {
    const inst = mapCockpitInstruments(state);
    speedPivot.rotation.z = -inst.speedNeedleRad;
    rpmPivot.rotation.z = -inst.rpmNeedleRad;
    redlineMat.color.setHex(inst.redline ? 0xff2222 : 0x3b0a0a);
    brakeMat.color.setHex(inst.brakeOn ? 0xff8800 : 0x3b0a0a);
    return inst;
  }

  return { group, update };
}
