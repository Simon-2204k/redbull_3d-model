import * as THREE from 'three';
import gsap from 'gsap';
import Lenis from 'lenis';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import modelUrl from '../Red-Bull-Studio-06.glb?url';
import { createRedBullLoader } from './loader.js';

const lenis = new Lenis({
  smoothWheel: true,
});

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

const canvas = document.getElementById('viewer-canvas');
const redBullLoader = createRedBullLoader();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const studioEnvTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = studioEnvTexture;
scene.environmentIntensity = 0.85;
pmremGenerator.dispose();

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.05,
  500
);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enableRotate = true;
controls.enableZoom = true;
controls.enablePan = true;
controls.rotateSpeed = 0.8;
controls.zoomSpeed = 0.95;
controls.panSpeed = 0.75;
controls.maxPolarAngle = Math.PI * 0.92;

const hemiLight = new THREE.HemisphereLight(0xf6f9ff, 0x1b202b, 0.45);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.2);
keyLight.position.set(-6, 10, 7);
scene.add(keyLight);
scene.add(keyLight.target);

const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.95);
fillLight.position.set(-8, 5, 4);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 1.35);
rimLight.position.set(-3, 6, -9);
scene.add(rimLight);

const defaultView = {
  position: new THREE.Vector3(-4.5, 2.2, 5.2),
  target: new THREE.Vector3(0, 0.55, 0),
};
const defaultDirection = new THREE.Vector3(-0.76, 0.34, 0.84).normalize();
let modelSphereRadius = 0;

function computeResponsiveDistance(radius) {
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const hFovRad = 2 * Math.atan(Math.tan(fovRad / 2) * camera.aspect);
  const fitVertical = radius / Math.sin(fovRad / 2);
  const fitHorizontal = radius / Math.sin(hFovRad / 2);
  return Math.max(fitVertical, fitHorizontal) * 0.88;
}

function fitCameraToObject(object) {
  const box = new THREE.Box3().setFromObject(object);
  const center = box.getCenter(new THREE.Vector3());

  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= box.min.y;

  const updatedBox = new THREE.Box3().setFromObject(object);
  const updatedCenter = updatedBox.getCenter(new THREE.Vector3());
  const sphere = updatedBox.getBoundingSphere(new THREE.Sphere());
  const radius = Math.max(sphere.radius, 0.5);
  modelSphereRadius = radius;

  keyLight.position.set(-radius * 1.4, radius * 2.2, radius * 1.5);
  keyLight.target.position.copy(updatedCenter);

  const dist = computeResponsiveDistance(radius);

  camera.near = Math.max(radius * 0.01, 0.02);
  camera.far = radius * 60;
  camera.updateProjectionMatrix();

  defaultView.target.copy(updatedCenter);
  defaultView.position.copy(updatedCenter).addScaledVector(defaultDirection, dist);

  camera.position.copy(defaultView.position);
  controls.target.copy(defaultView.target);
  controls.minDistance = radius * 0.45;
  controls.maxDistance = radius * 7.5;
  controls.update();
}

function resetCamera() {
  camera.position.copy(defaultView.position);
  controls.target.copy(defaultView.target);
  controls.update();
}

function configureLoadedModel(root) {
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  root.traverse((child) => {
    if (!child.isMesh) return;

    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of materials) {
      if (!mat) continue;
      const textureSlots = [
        mat.map,
        mat.normalMap,
        mat.roughnessMap,
        mat.metalnessMap,
        mat.clearcoatMap,
        mat.clearcoatRoughnessMap,
        mat.aoMap,
      ];
      for (const tex of textureSlots) {
        if (tex) {
          tex.anisotropy = Math.min(8, maxAnisotropy);
        }
      }
    }
  });
}

const EXPECTED_GLB_BYTES = 15363832;
const loader = new GLTFLoader();
loader.load(
  modelUrl,
  (gltf) => {
    const model = gltf.scene;
    configureLoadedModel(model);
    redBullLoader.complete(() => {
      scene.add(model);
      fitCameraToObject(model);
      renderer.render(scene, camera);
    });
  },
  (progress) => {
    const total = progress.total > 0 ? progress.total : EXPECTED_GLB_BYTES;
    if (progress.loaded > 0 && total > 0) {
      const pct = Math.min(99, Math.round((progress.loaded / total) * 100));
      redBullLoader.setProgress(pct);
    } else {
      redBullLoader.setIndeterminate();
    }
  },
  (error) => {
    console.error('Failed to load Red-Bull-Studio-06.glb:', error);
    redBullLoader.setError('Failed to load Red-Bull-Studio-06.glb');
  }
);

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR') {
    resetCamera();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  if (modelSphereRadius > 0) {
    const dist = computeResponsiveDistance(modelSphereRadius);
    defaultView.position.copy(defaultView.target).addScaledVector(defaultDirection, dist);

    const orbitDir = camera.position.clone().sub(controls.target);
    if (orbitDir.lengthSq() > 0) {
      orbitDir.normalize();
      camera.position.copy(controls.target).addScaledVector(orbitDir, dist);
      controls.update();
    }
  }
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
