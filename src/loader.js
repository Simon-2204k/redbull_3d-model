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
  const appContainer = document.getElementById('app');
  const paperOverlay = document.getElementById('paperOverlay');
  const loaderOverlay = document.getElementById('loaderOverlay');
  const heroBackdrop = document.getElementById('heroBackdrop');
  const wordRed = document.getElementById('wordRed');
  const wordBull = document.getElementById('wordBull');
  const imageContainer = document.getElementById('imageContainer');
  const imageWrapper = document.getElementById('imageWrapper');
  const loadingLabel = document.getElementById('loadingLabel');
  const loadingPercent = document.getElementById('loadingPercent');

  // Mirror the exact REDBULL Changa One wordmark behind the 3D canvas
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
  let driveInCallback = null;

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

  const isVerticalLayout = window.matchMedia('(max-width: 1024px)').matches;

  // Initial state: REDBULL joined, #imageContainer collapsed at center, inner image at 1.5x, car off-screen below
  gsap.set([loadingLabel, loadingPercent], { opacity: 1 });
  gsap.set(
    imageContainer,
    isVerticalLayout
      ? {
        width: 'var(--frame-w)',
        height: 0,
        marginLeft: 0,
        marginRight: 0,
        marginTop: 'calc(var(--join-gap) / 2)',
        marginBottom: 'calc(var(--join-gap) / 2)',
        transformOrigin: 'center center',
      }
      : {
        width: 0,
        marginLeft: 'calc(var(--join-gap) / 2)',
        marginRight: 'calc(var(--join-gap) / 2)',
        transformOrigin: 'center center',
      }
  );
  gsap.set(imageWrapper, {
    scale: 1.5,
    transformOrigin: 'center center',
  });
  gsap.set(viewerCanvas, { yPercent: 0, opacity: 1 });
  updatePercentText();

  // Symmetric open/close timeline (horizontal on desktop, up-and-down on phone/tablet)
  const splitTl = gsap.timeline({ paused: true });
  splitTl.to(
    imageContainer,
    isVerticalLayout
      ? {
        height: 'var(--frame-h)',
        marginTop: 'var(--frame-gap)',
        marginBottom: 'var(--frame-gap)',
        duration: EXPAND_SECONDS,
        ease: 'power3.inOut',
      }
      : {
        width: 'var(--frame-w)',
        marginLeft: 'var(--frame-gap)',
        marginRight: 'var(--frame-gap)',
        duration: EXPAND_SECONDS,
        ease: 'power3.inOut',
      }
  );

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

  let heroRevealed = false;

  function computeHeroScaleY() {
    const heroRedText = heroBackdrop.querySelector('.word-red .word-text');
    if (!heroRedText) return 1.8;
    const prevTransform = heroBackdrop.style.transform;
    heroBackdrop.style.transform = 'none';
    const naturalHeight = heroRedText.getBoundingClientRect().height;
    heroBackdrop.style.transform = prevTransform;
    const isCompact = window.matchMedia('(max-width: 1024px)').matches;
    const targetHeight = isCompact
      ? Math.min(240, Math.max(110, window.innerHeight * 0.28))
      : Math.min(580, Math.max(220, window.innerHeight * 0.6));
    return naturalHeight > 0 ? targetHeight / naturalHeight : 1.8;
  }

  window.addEventListener('resize', () => {
    if (!heroRevealed) return;
    gsap.set(heroBackdrop, { scaleX: 1, scaleY: computeHeroScaleY(), y: 0 });
  });

  function playOutro() {
    if (outroPlayed) return;
    outroPlayed = true;

    splitTl.eventCallback('onReverseComplete', () => {
      // Match #heroBackdrop's initial downscaled width, height & center Y to loader's exact wordmark
      const wordRedRect = wordRed.getBoundingClientRect();
      const startY = wordRedRect.top - 5;
      const heroRedText = heroBackdrop.querySelector('.word-red .word-text');
      const heroRedRect = heroRedText ? heroRedText.getBoundingClientRect() : null;
      const startScaleX =
        wordRedRect.width > 0 && heroRedRect && heroRedRect.width > 0
          ? wordRedRect.width / heroRedRect.width
          : 0.65;
      const startScaleY =
        wordRedRect.height > 0 && heroRedRect && heroRedRect.height > 0
          ? wordRedRect.height / heroRedRect.height
          : 0.45;
      const targetScaleY = computeHeroScaleY();

      gsap.set(heroBackdrop, {
        visibility: 'visible',
        scaleX: startScaleX,
        scaleY: startScaleY,
        y: startY,
        color: '#EFEE32',
        transformOrigin: 'center top',
      });

      // Swap seamlessly to #heroBackdrop on the same blue #app background, then mount 3D scene
      loaderOverlay.classList.add('is-done');

      if (mountSceneCallback) {
        mountSceneCallback();
        mountSceneCallback = null;
      }

      // Wait two frames so WebGL shader/texture upload finishes before GSAP animates
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const revealTl = gsap.timeline({
            onComplete: () => {
              heroRevealed = true;
            },
          });

          revealTl
            .to(
              [document.documentElement, document.body, appContainer],
              {
                backgroundColor: '#0A4409',
                duration: 0.85,
                ease: 'power4.out',
              },
              0
            )
            .to(
              paperOverlay,
              {
                opacity: 0.72,
                duration: 0.85,
                ease: 'power4.out',
              },
              0
            )
            .to(
              heroBackdrop,
              {
                scaleX: 1,
                scaleY: targetScaleY,
                y: 0,
                color: '#B6FE00',
                duration: 0.85,
                ease: 'power4.out',
              },
              0
            )
            .call(() => {
              if (driveInCallback) {
                driveInCallback();
                driveInCallback = null;
              }
            }, null, 0.5);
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

  // Pre-decode all WebP images and load Changa One font before starting the sequence
  const fontReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.all([
    fontReady,
    ...images.map((img) => (img.decode ? img.decode().catch(() => { }) : Promise.resolve())),
  ]).then(() => {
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
      const nextPercent = Math.min(96, Math.max(72, modelPercent + 4));
      this.setProgress(nextPercent);
    },
    complete(onMountScene, onDriveIn) {
      modelLoaded = true;
      modelPercent = 100;
      mountSceneCallback = onMountScene || null;
      driveInCallback = onDriveIn || null;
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
