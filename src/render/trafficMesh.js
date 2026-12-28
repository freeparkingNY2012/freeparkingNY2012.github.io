// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Lightweight procedural 3D meshes for AI traffic vehicles.
 */

import * as THREE from 'three';

export function createTrafficMeshes(cars, scene) {
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  const entries = cars.map((car) => {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: car.color, roughness: 0.38, metalness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(car.width, 0.62, car.length), bodyMat);
    body.position.y = 0.62;
    body.castShadow = true;
    grp.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(car.width * 0.84, 0.54, car.length * 0.52), glassMat);
    cabin.position.set(0, 1.16, 0.15);
    grp.add(cabin);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(car.width * 0.72, 0.12, 0.08), headMat);
    hl.position.set(0, 0.65, -car.length * 0.5 - 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(car.width * 0.72, 0.12, 0.08), tailMat);
    tl.position.set(0, 0.65, car.length * 0.5 + 0.02);
    grp.add(hl, tl);

    const wx = car.width * 0.5;
    const wz = car.length * 0.32;
    for (const [x, z] of [[-wx, -wz], [wx, -wz], [-wx, wz], [wx, wz]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, 0.32, z);
      grp.add(w);
    }

    scene.add(grp);
    return { car, grp };
  });

  function sync() {
    for (const { car, grp } of entries) {
      grp.position.set(car.x, car.y, car.z);
      grp.rotation.set(0, car.yaw, 0);
    }
  }

  function dispose() {
    for (const { grp } of entries) {
      scene.remove(grp);
      grp.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
  }

  return { sync, dispose };
}
