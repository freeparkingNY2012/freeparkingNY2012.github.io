/**
 * Three.js WebGL2 renderer wrapper (ADR-002).
 * Handles scene, lighting, fog, quality tiers, and chase/hood/cockpit cameras.
 */

import * as THREE from 'three';

const QUALITY_TIERS = {
  low: { pixelRatio: 0.85, shadows: false, fogFar: 260 },
  medium: { pixelRatio: 1.0, shadows: true, fogFar: 380 },
  high: { pixelRatio: Math.min(window?.devicePixelRatio || 1, 2), shadows: true, fogFar: 500 },
};

export function createRenderer(container, initialQuality = 'medium') {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8bb8e8);
  const fog = new THREE.Fog(0x9ec4ea, 60, 380);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.2, 650);

  // Lighting: bright American afternoon sun + hemisphere fill
  const hemi = new THREE.HemisphereLight(0xdceeff, 0x5c6e46, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4dc, 1.85);
  sun.position.set(80, 120, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  const s = 70;
  sun.shadow.camera.left = -s;
  sun.shadow.camera.right = s;
  sun.shadow.camera.top = s;
  sun.shadow.camera.bottom = -s;
  scene.add(sun);
  scene.add(sun.target);

  function setQuality(tierName) {
    const t = QUALITY_TIERS[tierName] || QUALITY_TIERS.medium;
    renderer.setPixelRatio(t.pixelRatio);
    renderer.shadowMap.enabled = t.shadows;
    fog.far = t.fogFar;
    sun.castShadow = t.shadows;
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  setQuality(initialQuality);
  resize();

  const camTarget = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();

  function updateCamera(vehicleState, mode = 'chase', dt = 0.016) {
    const sinY = Math.sin(vehicleState.yaw);
    const cosY = Math.cos(vehicleState.yaw);

    if (mode === 'hood') {
      camera.position.set(
        vehicleState.x - sinY * 1.15,
        vehicleState.y + 1.18,
        vehicleState.z - cosY * 1.15
      );
      camTarget.set(
        vehicleState.x - sinY * 25,
        vehicleState.y + 1.0,
        vehicleState.z - cosY * 25
      );
      camera.lookAt(camTarget);
    } else if (mode === 'cockpit') {
      camera.position.set(
        vehicleState.x - sinY * 0.15,
        vehicleState.y + 1.28,
        vehicleState.z - cosY * 0.15
      );
      camTarget.set(
        vehicleState.x - sinY * 30,
        vehicleState.y + 1.15,
        vehicleState.z - cosY * 30
      );
      camera.lookAt(camTarget);
    } else {
      // Smooth chase camera
      const dist = 7.4 + Math.min(2.2, Math.abs(vehicleState.speed) * 0.04);
      desiredPos.set(
        vehicleState.x + sinY * dist,
        vehicleState.y + 3.05,
        vehicleState.z + cosY * dist
      );
      camera.position.lerp(desiredPos, Math.min(1, dt * 8));
      camTarget.set(
        vehicleState.x - sinY * 9,
        vehicleState.y + 1.15,
        vehicleState.z - cosY * 9
      );
      camera.lookAt(camTarget);
    }

    // Keep shadow frustum centered near vehicle
    sun.position.set(vehicleState.x + 55, vehicleState.y + 85, vehicleState.z + 40);
    sun.target.position.set(vehicleState.x, vehicleState.y, vehicleState.z - 15);
    sun.target.updateMatrixWorld();
  }

  function render() {
    renderer.render(scene, camera);
  }

  function destroy() {
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return { renderer, scene, camera, setQuality, resize, updateCamera, render, destroy };
}
