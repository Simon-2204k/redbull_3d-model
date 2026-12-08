import * as THREE from 'three';
import gsap from 'gsap';
import Lenis from 'lenis';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import modelUrl from '../Red-Bull-Studio-06.glb?url';
import { createRedBullLoader } from './loader.js';
import { createTyreSmokeEffect } from './smoke.js';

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
const tyreSmoke = createTyreSmokeEffect(scene);
const frameClock = new THREE.Clock();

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
controls.enabled = false;
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enableRotate = true;
controls.enableZoom = true;
controls.enablePan = true;
controls.rotateSpeed = 0.8;
controls.zoomSpeed = 0.95;
controls.panSpeed = 0.75;
controls.maxPolarAngle = Math.PI * 0.92;

let introSequenceDone = false;
canvas.style.pointerEvents = 'none';
canvas.style.cursor = 'default';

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
  position: new THREE.Vector3(0, 8, 1.12),
  target: new THREE.Vector3(0, 0, 0),
};
const defaultDirection = new THREE.Vector3(0, 1, 0.14).normalize();
const DIAGONAL_DEG = 38;
const DIAGONAL_RAD = THREE.MathUtils.degToRad(DIAGONAL_DEG);
const CAR_YAW = Math.PI - DIAGONAL_RAD;
const WHEEL_RADIUS = 0.36;
const WHEEL_NAMES = [
  'Front L | wheel assembly',
  'Front R | wheel assembly',
  'Rear L | wheel assembly',
  'Rear R | wheel assembly',
];
const moveDir = new THREE.Vector3(Math.cos(DIAGONAL_RAD), 0, Math.sin(DIAGONAL_RAD));
let modelSphereRadius = 0;

function computeResponsiveDistance(radius) {
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const hFovRad = 2 * Math.atan(Math.tan(fovRad / 2) * camera.aspect);
  const fitVertical = radius / Math.sin(fovRad / 2);
  const fitHorizontal = radius / Math.sin(hFovRad / 2);
  return Math.max(fitVertical, fitHorizontal) * 0.88;
}

function fitCameraToObject(carGroup, model) {
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());

  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;

  carGroup.rotation.y = CAR_YAW;
  carGroup.updateMatrixWorld(true);

  const updatedBox = new THREE.Box3().setFromObject(carGroup);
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

const sideDirection = new THREE.Vector3(0, 0.18, 1).normalize();
const REAR_WHEEL_NAMES = ['Rear L | wheel assembly', 'Rear R | wheel assembly'];

function findWheelNode(model, rawName) {
  return (
    model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(rawName)) ||
    model.getObjectByName(rawName)
  );
}

function getWheelGroup(model, names) {
  const wheels = [];
  for (const name of names) {
    const wheel = findWheelNode(model, name);
    if (wheel) wheels.push(wheel);
  }
  return wheels;
}

function getWheelAssemblies(model) {
  return getWheelGroup(model, WHEEL_NAMES);
}

function getSideEdgeDistance(radius) {
  const dist = computeResponsiveDistance(radius);
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const halfH = dist * Math.tan(fovRad / 2);
  const halfW = halfH * camera.aspect;
  return halfW + radius * 1.25;
}

function setLeftSideCamera(radius) {
  const dist = computeResponsiveDistance(radius);
  defaultDirection.copy(sideDirection);
  defaultView.target.set(0, radius * 0.14, 0);
  defaultView.position.copy(defaultView.target).addScaledVector(sideDirection, dist);

  camera.position.copy(defaultView.position);
  controls.target.copy(defaultView.target);
  controls.update();
}

function spinWheels(wheels, angleDelta) {
  for (const wheel of wheels) {
    wheel.rotation.z += angleDelta;
  }
}

const heroDirection = new THREE.Vector3(-0.76, 0.34, 0.84).normalize();

function setHeroCamera(radius) {
  const dist = computeResponsiveDistance(radius);
  defaultDirection.copy(heroDirection);
  defaultView.target.set(0, radius * 0.14, 0);
  defaultView.position.copy(defaultView.target).addScaledVector(heroDirection, dist);

  camera.position.copy(defaultView.position);
  controls.target.copy(defaultView.target);
  controls.update();
}

function getHeroEdgeDistance(radius) {
  const dist = computeResponsiveDistance(radius);
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const halfH = dist * Math.tan(fovRad / 2);
  const halfW = halfH * camera.aspect;
  return halfW * 2.1 + radius * 2.2;
}

function unlockUserInteraction() {
  introSequenceDone = true;
  controls.enabled = true;
  canvas.style.pointerEvents = 'auto';
  canvas.style.cursor = '';
}

function playFinalHeroArrival(carGroup, allWheels, radius) {
  setHeroCamera(radius);

  const startX = getHeroEdgeDistance(radius);
  const drive = { x: startX };
  let lastX = startX;

  carGroup.position.set(startX, 0, 0);
  carGroup.rotation.set(0, 0, 0);

  const tl = gsap.timeline();
  tl.to(drive, {
    x: 0,
    duration: 1.5,
    ease: 'power3.out',
    onUpdate: () => {
      const forwardDelta = Math.abs(drive.x - lastX);
      lastX = drive.x;
      carGroup.position.x = drive.x;
      spinWheels(allWheels, forwardDelta / WHEEL_RADIUS);
    },
  }).call(unlockUserInteraction, null, '+=1.0');

  return tl;
}

function playSideSpinAndExit(carGroup, model, allWheels, rearWheels, radius) {
  setLeftSideCamera(radius);

  const edgeX = getSideEdgeDistance(radius);
  const frontWheel = findWheelNode(model, 'Front L | wheel assembly');
  const frontAxleLocalX = frontWheel ? frontWheel.position.x + model.position.x : -radius * 0.65;
  // Stop so the front axle lands at x = 0 (center of viewport)
  const stopX = -frontAxleLocalX;

  const isCompactViewport = window.matchMedia('(max-width: 1024px)').matches;
  const drive = { x: edgeX };
  const drift = { angle: 0 };
  const driftScale = { value: 1 };
  const burnout = { angle: 0 };
  let lastX = edgeX;
  let lastDrift = 0;
  let lastBurnout = 0;

  carGroup.position.set(edgeX, 0, 0);
  carGroup.rotation.set(0, 0, 0);
  carGroup.scale.setScalar(1);

  const tl = gsap.timeline();

  // 1. Drive in from right until front axle reaches viewport center (x = 0)
  tl.to(drive, {
    x: stopX,
    duration: 1.4,
    ease: 'power2.out',
    onUpdate: () => {
      const forwardDelta = Math.abs(drive.x - lastX);
      lastX = drive.x;
      carGroup.position.x = drive.x;
      spinWheels(allWheels, forwardDelta / WHEEL_RADIUS);
    },
  })
    // 2. Real drift: front axle stays locked at center (0,0,0) while rear swings 360° around it
    .to(drift, {
      angle: Math.PI * 2,
      duration: 1.6,
      ease: 'power2.inOut',
      onUpdate: () => {
        const theta = drift.angle;
        const deltaTheta = theta - lastDrift;
        lastDrift = theta;
        const activeScale = driftScale.value;

        carGroup.scale.setScalar(activeScale);
        carGroup.rotation.y = theta;
        carGroup.position.x = stopX * activeScale * Math.cos(theta);
        carGroup.position.z = -stopX * activeScale * Math.sin(theta);

        // Front wheels stay fixed; only rear wheels spin as the tail drifts around
        spinWheels(rearWheels, deltaTheta * 2.8);
      },
    })
    .to(
      driftScale,
      {
        value: isCompactViewport ? 0.52 : 1,
        duration: 0.45,
        ease: 'power2.out',
      },
      '<'
    )
    .to(
      driftScale,
      {
        value: 1,
        duration: 0.45,
        ease: 'power2.inOut',
      },
      '>0.7'
    )
    // 3. Pause stopped at stopX, then spin only the rear wheels (burnout rev) + tyre smoke
    .to(
      burnout,
      {
        angle: Math.PI * 6,
        duration: 0.85,
        ease: 'power2.in',
        onStart: () => {
          tyreSmoke.play(rearWheels[0], { flipX: false });
        },
        onUpdate: () => {
          const delta = burnout.angle - lastBurnout;
          lastBurnout = burnout.angle;
          spinWheels(rearWheels, delta);
        },
      },
      '+=0.35'
    )
    // 4. Launch forward to the left off-screen
    .to(drive, {
      x: -edgeX,
      duration: 1.15,
      ease: 'power3.in',
      onUpdate: () => {
        const forwardDelta = Math.abs(drive.x - lastX);
        lastX = drive.x;
        carGroup.position.x = drive.x;
        spinWheels(allWheels, forwardDelta / WHEEL_RADIUS);
      },
    });

  return tl;
}

function getDiagonalEdgeDistance(radius) {
  const dist = computeResponsiveDistance(radius);
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const halfH = dist * Math.tan(fovRad / 2);
  const halfW = halfH * camera.aspect;
  return (
    Math.min(halfW / Math.cos(DIAGONAL_RAD), halfH / Math.sin(DIAGONAL_RAD)) +
    radius * 1.7
  );
}

function playDiagonalDriveIn(carGroup, wheels, radius) {
  const edgeDistance = getDiagonalEdgeDistance(radius);
  const startDistance = -edgeDistance;
  const endDistance = edgeDistance;
  const drive = { distance: startDistance };
  let lastDistance = startDistance;

  carGroup.position.copy(moveDir).multiplyScalar(startDistance);

  return gsap.to(drive, {
    distance: endDistance,
    duration: 1.5,
    ease: 'none',
    onUpdate: () => {
      const delta = drive.distance - lastDistance;
      lastDistance = drive.distance;

      carGroup.position.copy(moveDir).multiplyScalar(drive.distance);

      const wheelAngleDelta = delta / WHEEL_RADIUS;
      for (const wheel of wheels) {
        wheel.rotation.z += wheelAngleDelta;
      }
    },
  });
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

    const carGroup = new THREE.Group();
    carGroup.add(model);
    const wheels = getWheelAssemblies(model);
    const rearWheels = getWheelGroup(model, REAR_WHEEL_NAMES);

    redBullLoader.complete(
      () => {
        // Warm up shaders & textures at (0,0,0) while canvas is hidden so there is zero mid-drive stall
        canvas.style.visibility = 'hidden';
        scene.add(carGroup);
        fitCameraToObject(carGroup, model);
        renderer.compile(scene, camera);
        renderer.render(scene, camera);
        carGroup.position
          .copy(moveDir)
          .multiplyScalar(-getDiagonalEdgeDistance(modelSphereRadius));
        canvas.style.visibility = 'visible';
      },
      () => {
        playDiagonalDriveIn(carGroup, wheels, modelSphereRadius).eventCallback(
          'onComplete',
          () => {
            playSideSpinAndExit(
              carGroup,
              model,
              wheels,
              rearWheels,
              modelSphereRadius
            ).eventCallback('onComplete', () => {
              playFinalHeroArrival(carGroup, wheels, modelSphereRadius);
            });
          }
        );
      }
    );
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
  if (!introSequenceDone) return;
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
  const delta = Math.min(frameClock.getDelta(), 0.1);
  tyreSmoke.update(delta);
  controls.update();
  renderer.render(scene, camera);
}

animate();
