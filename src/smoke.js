import * as THREE from 'three';
import smokeSheetUrl from './assets/smoke-spritesheet.png?url';

const GRID_COLS = 4;
const GRID_ROWS = 4;
const TOTAL_FRAMES = GRID_COLS * GRID_ROWS;
const ANIMATION_DURATION = 1.0;

const originVec = new THREE.Vector3();

/**
 * Creates a reusable, preloaded 4x4 sprite-sheet tyre smoke effect.
 * Zero per-frame allocations; updates UV offsets with delta time.
 */


export function createTyreSmokeEffect(scene) {
  const textureLoader = new THREE.TextureLoader();
  const smokeTexture = textureLoader.load(smokeSheetUrl);
  smokeTexture.colorSpace = THREE.SRGBColorSpace;
  smokeTexture.wrapS = THREE.RepeatWrapping;
  smokeTexture.wrapT = THREE.RepeatWrapping;
  smokeTexture.minFilter = THREE.LinearFilter;
  smokeTexture.magFilter = THREE.LinearFilter;
  smokeTexture.generateMipmaps = false;
  smokeTexture.repeat.set(1 / GRID_COLS, 1 / GRID_ROWS);

  const material = new THREE.SpriteMaterial({
    map: smokeTexture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    opacity: 1,
  });

  const sprite = new THREE.Sprite(material);
  sprite.visible = false;
  sprite.renderOrder = 10;
  // Ground baseline sits ~22% up from cell bottom; origin tail sits toward left side
  sprite.center.set(0.25, 0.22);
  scene.add(sprite);

  let active = false;
  let elapsed = 0;
  let lastFrame = -1;
  let mirrorX = false;
  let activeScaleFactor = 1;
  let startX = 0;
  let startY = 0;

  function applyFrameUV(frameIndex) {
    const col = frameIndex % GRID_COLS;
    const row = Math.floor(frameIndex / GRID_COLS);
    const stepX = 1 / GRID_COLS;
    const stepY = 1 / GRID_ROWS;

    smokeTexture.repeat.x = mirrorX ? -stepX : stepX;
    smokeTexture.offset.x = mirrorX ? (col + 1) * stepX : col * stepX;
    smokeTexture.offset.y = 1 - (row + 1) * stepY;
  }

  
  return {
    play(rearWheelNode, { flipX = false, scaleFactor = 1 } = {}) {
      if (rearWheelNode) {
        rearWheelNode.getWorldPosition(originVec);
      } else {
        originVec.set(1.9, 0.36, 0.8);
      }

      mirrorX = flipX;
      activeScaleFactor = scaleFactor;
      active = true;
      elapsed = 0;
      lastFrame = -1;

      const directionSign = mirrorX ? -1 : 1;
      startX = originVec.x + directionSign * 0.16 * activeScaleFactor;
      startY = 0.06 * activeScaleFactor;

      sprite.position.set(startX, startY, originVec.z + 0.25 * activeScaleFactor);
      sprite.scale.setScalar(1.05 * activeScaleFactor);
      material.opacity = 0.95;
      applyFrameUV(0);
      lastFrame = 0;
      sprite.visible = true;
    },

    update(delta) {
      if (!active) return;

      elapsed += delta;
      const progress = Math.min(1, elapsed / ANIMATION_DURATION);
      const frameIndex = Math.min(TOTAL_FRAMES - 1, Math.floor(progress * TOTAL_FRAMES));

      if (frameIndex !== lastFrame) {
        lastFrame = frameIndex;
        applyFrameUV(frameIndex);
      }

      // Gradually expand and drift smoke away from the rear wheel
      const directionSign = mirrorX ? -1 : 1;
      const easedScale = THREE.MathUtils.lerp(1.05, 2.25, progress) * activeScaleFactor;
      sprite.scale.setScalar(easedScale);
      sprite.position.x = startX + directionSign * progress * 0.85 * activeScaleFactor;
      sprite.position.y = startY + progress * 0.1 * activeScaleFactor;

      material.opacity = progress > 0.7 ? ((1 - progress) / 0.3) * 0.95 : 0.95;

      if (progress >= 1) {
        active = false;
        sprite.visible = false;
      }
    },
  };
}
