import gsap from 'gsap';

const imageModules = import.meta.glob('./assets/loader/*.webp', {
  eager: true,
  import: 'default',
});

const LOADER_IMAGES = Object.keys(imageModules)
  .sort()
  .map((key) => imageModules[key]);

// Timing constants
const HOLD_SECONDS = 0.3;
const EXPAND_SECONDS = 0.75;
const TIMER_SECONDS = 2.0;

/**
 * GSAP REDBULL preloader:
 * 1. Pre-decodes all WebP images before animating so there is zero frame lag.
 * 2. Holds REDBULL joined in center at 0%.
 * 3. Expands #imageContainer symmetrically from center while scaling #imageWrapper 1.5 -> 1.
 * 4. Runs the 0-100% timer after expand/scale, switching images in sync with the timer.
 * 5. Calls splitTl.reverse() with symmetric power3.inOut so closing mirrors opening smoothly.
 */
export function createRedBullLoader() {
  const loaderOverlay = document.getElementById('loaderOverlay');
  const heroBackdrop = document.getElementById('heroBackdrop');
  const wordRed = document.getElementById('wordRed');
  const wordBull = document.getElementById('wordBull');
  const imageContainer = document.getElementById('imageContainer');
  const imageWrapper = document.getElementById('imageWrapper');
  const loadingLabel = document.getElementById('loadingLabel');
  const loadingPercent = document.getElementById('loadingPercent');
  const viewerCanvas = document.getElementById('viewer-canvas');

  // Mirror the exact REDBULL wordmark behind the 3D canvas
  if (heroBackdrop && wordRed && wordBull) {
    const redClone = wordRed.cloneNode(true);
    const bullClone = wordBull.cloneNode(true);
    redClone.removeAttribute('id');
    bullClone.removeAttribute('id');
    heroBackdrop.append(redClone, bullClone);
  }

  const images = LOADER_IMAGES.map((src, index) => {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.loading = 'eager';
    img.decoding = 'sync';
    img.className = 'loader-image';
    if (index === 0) {
      img.classList.add('is-active');
    }
    imageWrapper.appendChild(img);
    return img;
  });

  let activeImageIndex = 0;
  let modelLoaded = false;
  let modelPercent = 0;
  let timerFinished = false;
  let outroPlayed = false;
  let mountSceneCallback = null;

  const counter = { value: 0 };
  const timer = { value: 0 };

  function updatePercentText() {
    loadingPercent.textContent = `${Math.round(counter.value)}%`;
  }

  function showImageAtPercent(percent) {
    if (images.length === 0) return;
    const nextIndex = Math.min(
      images.length - 1,
      Math.floor((percent / 100) * images.length)
    );
    if (nextIndex === activeImageIndex) return;
    images[activeImageIndex]?.classList.remove('is-active');
    activeImageIndex = nextIndex;
    images[activeImageIndex]?.classList.add('is-active');
  }

  // Initial state: REDBULL joined, #imageContainer at width 0 in center, inner image at 1.5x, car off-screen below
  gsap.set([loadingLabel, loadingPercent], { opacity: 1 });
  gsap.set(viewerCanvas, { yPercent: 100, opacity: 1 });
  gsap.set(imageContainer, {
    width: 0,
    marginLeft: 'calc(var(--join-gap) / 2)',
    marginRight: 'calc(var(--join-gap) / 2)',
    transformOrigin: 'center center',
  });
  gsap.set(imageWrapper, {
    scale: 1.5,
    transformOrigin: 'center center',
  });
  updatePercentText();

  // Symmetric open/close timeline (play() opens from center, reverse() closes to center)
  const splitTl = gsap.timeline({ paused: true });
  splitTl.to(imageContainer, {
    width: 'var(--frame-w)',
    marginLeft: 'var(--frame-gap)',
    marginRight: 'var(--frame-gap)',
    duration: EXPAND_SECONDS,
    ease: 'power3.inOut',
  });

  // Inner image scales from 1.5 -> 1 while container expands (before images swap)
  const imageScaleTween = gsap.to(imageWrapper, {
    scale: 1,
    duration: EXPAND_SECONDS,
    ease: 'power3.out',
    paused: true,
  });

  // 0-100% timer timeline (starts right after expand + 1.5 -> 1 scale finish)
  const timerTl = gsap.timeline({ paused: true });
  timerTl.to(timer, {
    value: 100,
    duration: TIMER_SECONDS,
    ease: 'none',
    onUpdate: () => {
      const current = modelLoaded
        ? timer.value
        : Math.min(timer.value, modelPercent, 99);
      counter.value = current;
      updatePercentText();
      showImageAtPercent(current);
    },
    onComplete: () => {
      timerFinished = true;
      if (modelLoaded) {
        counter.value = 100;
        updatePercentText();
        showImageAtPercent(100);
        playOutro();
      }
    },
  });

  function playOutro() {
    if (outroPlayed) return;
    outroPlayed = true;

    splitTl.eventCallback('onReverseComplete', () => {
      // Match #heroBackdrop's initial downscaled transform to loader's exact wordmark height
      const loaderSvgHeight = wordRed.getBoundingClientRect().height;
      const heroSvg = heroBackdrop.querySelector('.word-svg');
      const heroSvgHeight = heroSvg ? heroSvg.getBoundingClientRect().height : 0;
      const startBackdropScale =
        loaderSvgHeight > 0 && heroSvgHeight > 0 ? loaderSvgHeight / heroSvgHeight : 0.65;

      gsap.set(heroBackdrop, {
        scale: startBackdropScale,
        transformOrigin: 'center center',
      });

      // Swap seamlessly to #heroBackdrop, then mount 3D scene while off-screen below
      loaderOverlay.classList.add('is-done');

      if (mountSceneCallback) {
        mountSceneCallback();
        mountSceneCallback = null;
      }

      // Wait two frames so WebGL shader/texture upload finishes before GSAP animates to sharp 1:1 scale
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const revealTl = gsap.timeline();

          revealTl
            .to(
              heroBackdrop,
              {
                scale: 1,
                duration: 0.85,
                ease: 'power4.out',
                clearProps: 'transform',
              },
              0
            )
            .to(
              viewerCanvas,
              {
                yPercent: 0,
                duration: 1.0,
                ease: 'power4.out',
              },
              '>'
            );
        });
      });
    });

    gsap.to([loadingLabel, loadingPercent], {
      opacity: 0,
      duration: 0.25,
      ease: 'power3.out',
    });

    splitTl.reverse();
  }

  // Pre-decode all WebP images before starting the sequence
  Promise.all(
    images.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()))
  ).then(() => {
    gsap.delayedCall(HOLD_SECONDS, () => {
      splitTl.eventCallback('onComplete', () => {
        timerTl.play();
      });
      splitTl.play();
      imageScaleTween.play();
    });
  });

  return {
    setProgress(percent) {
      modelPercent = Math.max(modelPercent, Math.min(99, percent));
      if (timerFinished && !modelLoaded && modelPercent > counter.value) {
        gsap.to(counter, {
          value: modelPercent,
          duration: 0.2,
          ease: 'power1.out',
          overwrite: 'auto',
          onUpdate: () => {
            updatePercentText();
            showImageAtPercent(counter.value);
          },
        });
      }
    },
    setIndeterminate() {
      modelPercent = Math.max(modelPercent, 72);
    },
    complete(onMountScene) {
      modelLoaded = true;
      modelPercent = 100;
      mountSceneCallback = onMountScene || null;
      if (timerFinished) {
        gsap.to(counter, {
          value: 100,
          duration: 0.25,
          ease: 'power2.out',
          overwrite: 'auto',
          onUpdate: () => {
            updatePercentText();
            showImageAtPercent(counter.value);
          },
          onComplete: playOutro,
        });
      }
    },
    setError(message) {
      splitTl.pause();
      imageScaleTween.pause();
      timerTl.pause();
      loadingLabel.textContent = `(ERROR) ${message}`;
      loadingLabel.style.color = '#dc2626';
    },
  };
}
