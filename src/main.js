import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import modelUrl from '../Red-Bull-Studio-06.glb?url';

const canvas = document.getElementById('viewer-canvas');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingStatus = document.getElementById('loading-status');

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
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);
scene.add(keyLight.target);

const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.95);
fillLight.position.set(-8, 5, 4);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 1.35);
rimLight.position.set(-3, 6, -9);
scene.add(rimLight);

const shadowFloor = new THREE.Mesh(
  new THREE.CircleGeometry(30, 72),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = 0;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

const defaultView = {
  position: new THREE.Vector3(-4.5, 2.2, 5.2),
  target: new THREE.Vector3(0, 0.55, 0),
};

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

  const shadowExtent = radius * 1.65;
  keyLight.position.set(-radius * 1.4, radius * 2.2, radius * 1.5);
  keyLight.target.position.copy(updatedCenter);
  keyLight.shadow.camera.left = -shadowExtent;
  keyLight.shadow.camera.right = shadowExtent;
  keyLight.shadow.camera.top = shadowExtent;
  keyLight.shadow.camera.bottom = -shadowExtent;
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far = radius * 8;
  keyLight.shadow.camera.updateProjectionMatrix();

  shadowFloor.scale.setScalar(Math.max(radius / 4, 0.5));

  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const hFovRad = 2 * Math.atan(Math.tan(fovRad / 2) * camera.aspect);
  const fitVertical = radius / Math.sin(fovRad / 2);
  const fitHorizontal = radius / Math.sin(hFovRad / 2);
  const dist = Math.max(fitVertical, fitHorizontal) * 0.88;
  const direction = new THREE.Vector3(-0.76, 0.34, 0.84).normalize();

  camera.near = Math.max(radius * 0.01, 0.02);
  camera.far = radius * 60;
  camera.updateProjectionMatrix();

  defaultView.target.copy(updatedCenter);
  defaultView.position.copy(updatedCenter).addScaledVector(direction, dist);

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
    child.castShadow = true;
    child.receiveShadow = true;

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

const loader = new GLTFLoader();
loader.load(
  modelUrl,
  (gltf) => {
    const model = gltf.scene;
    configureLoadedModel(model);
    scene.add(model);

    fitCameraToObject(model);

    loadingBarFill.style.width = '100%';
    loadingStatus.textContent = 'Ready';
    setTimeout(() => {
      loadingOverlay.classList.add('hidden');
    }, 150);
  },
  (progress) => {
    if (progress.total > 0) {
      const pct = Math.min(99, Math.round((progress.loaded / progress.total) * 100));
      loadingBarFill.style.width = `${pct}%`;
      const loadedMb = (progress.loaded / (1024 * 1024)).toFixed(1);
      const totalMb = (progress.total / (1024 * 1024)).toFixed(1);
      loadingStatus.textContent = `Loading model (${loadedMb} / ${totalMb} MB)…`;
    } else {
      loadingStatus.textContent = 'Parsing 3D geometry & textures…';
    }
  },
  (error) => {
    console.error('Failed to load Red-Bull-Studio-06.glb:', error);
    loadingStatus.textContent = 'Failed to load Red-Bull-Studio-06.glb. Check console for details.';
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
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
