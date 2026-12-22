import { Color, Group } from 'three';
import { AppStateMachine } from './core/AppStateMachine';
import { createDirectorOverlay, type DirectorHubOverride } from './core/DirectorMode';
import { Engine } from './core/Engine';
import { PhotoStore } from './core/PhotoStore';
import { SoundEngine } from './core/SoundEngine';
import { TransitionController } from './core/TransitionController';
import { HandTracker } from './gesture/HandTracker';
import { InputController } from './gesture/InputController';
import { computeHandOrbitSpeed } from './gesture/orbitMath';
import type { AppState, SceneInputState } from './gesture/types';
import { AuroraNightScene } from './scenes/AuroraNightScene';
import { CarouselScene } from './scenes/CarouselScene';
import { GiftWorkshopScene } from './scenes/GiftWorkshopScene';
import { restingInput } from './scenes/LookAround';
import { MusicBoxScene } from './scenes/MusicBoxScene';
import { ParticleTreeScene } from './scenes/ParticleTreeScene';
import { hubTheme, portals, type ISceneModule, type SceneContext } from './scenes/SceneRegistry';
import { SnowGlobeScene } from './scenes/SnowGlobeScene';
import { GestureCursor } from './ui/GestureCursor';
import { HudOverlay } from './ui/HudOverlay';
import { PhotoModal } from './ui/PhotoModal';
import { CardCarousel } from './world/CardCarousel';
import { preloadCardArtworks } from './world/CardTextureFactory';
import './styles/main.css';

const hubFocusThemes = portals.map(({ theme }) => {
  const tint = { ...hubTheme };
  const base = new Color();
  const accent = new Color();
  for (const key of ['zenith', 'horizon', 'fog', 'glow', 'accent'] as const) {
    tint[key] = `#${base.set(hubTheme[key]).lerp(accent.set(theme[key]), 0.28).getHexString()}`;
  }
  return tint;
});

interface ChristmasApp {
  getState: () => AppState;
  enterScene: (index: number) => boolean;
  returnToHub: () => void;
  getCardCount: () => number;
}

declare global {
  interface Window { __christmasApp?: ChristmasApp; }
}

function boot(root: HTMLElement) {
  const params = new URLSearchParams(window.location.search);
  const directorMode = params.get('director') === '1';
  const directorHud = directorMode && params.get('hud') === '1';
  if (directorMode && !directorHud) document.body.classList.add('director-mode');

  let engine: Engine;
  try {
    engine = new Engine(root, directorMode);
  } catch (error) {
    console.error(error);
    root.innerHTML = '<main class="fallback"><h1>星环圣诞</h1><p>此设备无法启动 WebGL 2。请在支持 WebGL 2 的浏览器中打开星环。</p></main>';
    return () => undefined;
  }

  const machine = new AppStateMachine();
  const sound = new SoundEngine();
  const carousel = new CardCarousel(engine.scene);
  const transition = new TransitionController(engine.scene, engine.camera, engine.reducedMotion);
  const input = new InputController(engine.renderer.domElement, capturePostcard);
  const cursor = new GestureCursor(root);
  const photoStore = new PhotoStore();
  void photoStore.init();
  const modal = new PhotoModal(
    root,
    photoStore,
    () => input.requestExit(),
    () => { window.setTimeout(() => engine.renderer.domElement.focus({ preventScroll: true }), 0); }
  );
  const unsubscribePhotoCount = photoStore.onChange(() => hud.setPhotoCount(photoStore.getCustomCount()));
  const directorOverlay = directorMode ? createDirectorOverlay(root) : null;
  let started = directorMode;
  let desktopIndex: number | null = null;
  let lastPointer: { x: number; y: number } | null = null;
  let directEnter: number | null = null;
  let pendingReturn = false;
  let directorBypassBeforeExit = false;
  let directorNextPrewarm = 0;
  let directorHubOverride: DirectorHubOverride | null = null;
  let directorSceneInput: Partial<SceneInputState> | null = null;
  let directorCursor: { x: number | null; y: number | null; gesture: 'NONE' | 'OPEN_PALM' | 'FIST' | 'POINT' | 'PINCH'; exitProgress: number } | null = null;
  let previousState: AppState = 'HUB_IDLE';
  let scene: ISceneModule | null = null;
  let sceneGroup: Group | null = null;
  let sceneTime = 0;
  let sceneFade: Animation | null = null;
  let savingPostcard = false;
  let zoomedSlotIndex: number | null = null;

  async function capturePostcard() {
    if (!started || savingPostcard || modal.isOpen) return;
    savingPostcard = true;
    const index = machine.getActiveSceneIndex();
    const saved = Boolean(await engine.capturePostcard(index === null ? undefined : portals[index].title));
    savingPostcard = false;
    hud.showPostcardResult(saved);
  }

  const start = (camera: boolean) => {
    if (started) return;
    started = true;
    sound.start();
    hud.dismissIntro();
    engine.renderer.domElement.focus({ preventScroll: true });
    if (camera) void tracker.start();
  };
  const hud = new HudOverlay(root, {
    start,
    camera: () => tracker.toggle(),
    postcard: capturePostcard,
    photos: () => modal.openManager(),
    mute: () => sound.toggle(),
    exit: () => input.requestExit(),
    editZoomedPhoto: () => { if (zoomedSlotIndex !== null) modal.open(zoomedSlotIndex); },
    navigate: direction => input.requestNavigate(direction),
    select: () => { directEnter = machine.getFocusedCardIndex() ?? desktopIndex ?? carousel.frontIndex; }
  });
  hud.setPhotoCount(photoStore.getCustomCount());
  const tracker = new HandTracker(hud.preview, frame => input.setHandFrame(frame), (status, text) => hud.setCamera(status, text));

  function activate(index: number) {
    const portal = portals[index];
    if (scene) {
      scene.dispose();
      sceneFade?.cancel();
      zoomedSlotIndex = null;
      hud.setZoomedSlot(null);
      if (!portal.entryView) transition.resetHubView();
      if (!directorMode && !engine.reducedMotion) {
        sceneFade = engine.renderer.domElement.animate(
          [{ opacity: 0.3 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' }
        );
      }
    }
    carousel.group.visible = false;
    transition.finish();
    engine.theme = portal.theme;
    sound.setAmbience(portal.ambience);
    const group = new Group();
    sceneGroup = group;
    engine.scene.add(group);
    const context: SceneContext = {
      group, camera: engine.camera, portal, reducedMotion: engine.reducedMotion,
      openBlessing: bauble => modal.open(bauble), photoStore, playCue: cue => sound.play(cue),
      setBackLabel: label => hud.setBackLabel(label),
      setZoomedSlot: slot => { zoomedSlotIndex = slot; hud.setZoomedSlot(slot); }
    };
    if (index === 0) scene = new ParticleTreeScene(context);
    else if (index === 1) scene = new SnowGlobeScene(context);
    else if (index === 2) scene = new GiftWorkshopScene(context);
    else if (index === 3) scene = new AuroraNightScene(context);
    else if (index === 4) scene = new MusicBoxScene(context);
    else if (index === 5) scene = new CarouselScene(context);
    sceneTime = 0;
    if (directorMode && directorNextPrewarm > 0 && scene) {
      const prewarm = directorNextPrewarm;
      directorNextPrewarm = 0;
      const steps = Math.max(1, Math.round(prewarm * 60));
      const chunk = prewarm / steps;
      for (let i = 0; i < steps; i++) {
        sceneTime += chunk;
        scene.update(chunk, restingInput);
      }
    }
  }

  window.__christmasApp = {
    getState: () => machine.getState(),
    enterScene: index => {
      if (!Number.isInteger(index) || index < 0 || index >= portals.length || !machine.getState().startsWith('HUB')) return false;
      start(false);
      directEnter = index;
      return true;
    },
    returnToHub: () => {
      if (machine.getState() === 'PORTAL_ENTERING' || directEnter !== null) pendingReturn = true;
      if (machine.getState() === 'SCENE_ACTIVE') input.requestExit();
    },
    getCardCount: () => portals.length
  };

  const stepFrame = (dt: number, now: number) => {
    const currentState = machine.getState();
    const hubMode = currentState.startsWith('HUB');
    if (hubMode) transition.resetHubView();
    const frameInput = input.read(dt, now);
    if (hubMode && started && frameInput.navigate !== 0) {
      desktopIndex = ((desktopIndex ?? carousel.frontIndex) + frameInput.navigate % portals.length + portals.length) % portals.length;
      carousel.snapTo(desktopIndex);
    } else if (frameInput.pointer !== lastPointer || frameInput.spinActive) {
      desktopIndex = null;
    }
    lastPointer = frameInput.pointer;

    const pointerRay = frameInput.clickPoint ?? frameInput.pointer;
    const pointerHit = hubMode && started ? carousel.pick(pointerRay, engine.camera) : null;
    const hand = frameInput.hand;
    if (hubMode && hand.gesture === 'POINT') carousel.cancelSnap();
    const handRay = hubMode && started && hand.gesture === 'POINT'
      ? carousel.pickHand(hand.cursorNdc, engine.camera, machine.getFocusedCardIndex())
      : null;
    const fallbackFocus = frameInput.keyboardClick
      ? desktopIndex ?? pointerHit ?? carousel.frontIndex
      : frameInput.click ? pointerHit : desktopIndex ?? (hand.handCount ? null : pointerHit);
    const activeIndex = machine.getActiveSceneIndex();
    const sceneStep = frameInput.navigate % portals.length;
    const switchScene = sceneStep !== 0 || frameInput.replay;
    const switchSceneIndex = currentState === 'SCENE_ACTIVE' && activeIndex !== null && switchScene && !modal.isOpen
      ? (activeIndex + sceneStep + portals.length) % portals.length
      : null;
    const returning = pendingReturn && currentState === 'SCENE_ACTIVE';
    if (returning) pendingReturn = false;
    const bypassExitCheck = directorBypassBeforeExit;
    directorBypassBeforeExit = false;
    const frame = machine.step({
      dt, snapshot: hand, pointedCardIndex: handRay, frontCardIndex: carousel.frontIndex,
      mouseSpinActive: started && frameInput.spinActive, mouseHoverCardIndex: started ? fallbackFocus : null,
      mousePinchOrClick: started && frameInput.click && !modal.isOpen,
      requestExit: frameInput.requestExit || returning,
      onBeforeExit: () => (bypassExitCheck ? false : (scene?.handleBack?.() ?? false)),
      directEnterCardIndex: directEnter,
      switchSceneIndex
    });
    directEnter = null;

    if (frame.justEnteredPortal && frame.activeSceneIndex !== null) {
      desktopIndex = null;
      const index = frame.activeSceneIndex;
      transition.startEntry(carousel, index);
      engine.theme = portals[index].theme;
      sound.setAmbience(portals[index].ambience);
      sound.play('portal');
    }
    if (frame.justActivatedScene && frame.activeSceneIndex !== null) activate(frame.activeSceneIndex);
    if (frame.state === 'PORTAL_EXITING' && previousState === 'SCENE_ACTIVE' && frame.activeSceneIndex !== null) {
      pendingReturn = false;
      sceneFade?.cancel();
      sceneFade = null;
      zoomedSlotIndex = null;
      hud.setZoomedSlot(null);
      modal.close();
      engine.theme = hubTheme;
      sound.setAmbience('hub');
      transition.startExit(carousel, frame.activeSceneIndex);
      sound.play('return');
    }
    if (frame.justExitedPortal) {
      scene?.dispose();
      scene = sceneGroup = null;
      transition.finish();
      transition.resetHubView();
    }

    if (frame.state.startsWith('HUB')) {
      const hubFocus = directorMode && directorHubOverride ? directorHubOverride.focusIndex : frame.focusedCardIndex;
      engine.theme = hubFocus === null ? hubTheme : hubFocusThemes[hubFocus];
      let speed: number | null = null;
      let braking = frame.state === 'HUB_FOCUSED';
      let dampingOverride: number | undefined;
      if (directorMode && directorHubOverride) {
        speed = directorHubOverride.orbitSpeed;
        braking = directorHubOverride.braking;
        dampingOverride = directorHubOverride.dampingOverride;
      } else {
        if (!started) speed = engine.reducedMotion ? 0 : 0.047;
        else if (frameInput.spinActive) speed = frameInput.spinSpeed;
        else if (frame.state === 'HUB_ORBITING') speed = computeHandOrbitSpeed(hand, frameInput.handVelocity.x).speed;
      }
      carousel.update(
        dt, speed, hubFocus, engine.reducedMotion ? 0 : 1, braking, dampingOverride, frame.dwellProgress
      );
      if (frame.justFocusedCard) sound.play('hover');
    } else if (frame.state === 'PORTAL_ENTERING' && frame.activeSceneIndex !== null) {
      carousel.update(0, null, null, 0);
      transition.enter(carousel, frame.activeSceneIndex, frame.transitionProgress);
    } else if (frame.state === 'PORTAL_EXITING' && frame.activeSceneIndex !== null && sceneGroup) {
      carousel.update(0, null, null, 0);
      transition.exit(carousel, frame.activeSceneIndex, frame.transitionProgress, sceneGroup);
    } else if (frame.state === 'SCENE_ACTIVE' && scene) {
      const baseSceneInput: SceneInputState = {
        gesture: frame.debouncedGesture, handCount: hand.handCount,
        cursorNdc: frameInput.clickPoint ?? (!frameInput.click && !frameInput.pointerDown && hand.gesture !== 'NONE'
          ? hand.cursorNdc : frameInput.pointer ?? hand.cursorNdc),
        handVelocity: frameInput.pointerDown ? frameInput.dragVelocity : frameInput.handVelocity,
        justPinched: frame.justPinched && !modal.isOpen, pointerDown: frameInput.pointerDown,
        keyboardClick: frameInput.keyboardClick,
        keyboardSpace: frameInput.keyboardSpace, interactionBlocked: modal.isOpen
      };
      const sceneInput: SceneInputState = directorMode && directorSceneInput
        ? { ...baseSceneInput, ...directorSceneInput }
        : baseSceneInput;
      if (directorMode && directorSceneInput) {
        directorSceneInput.justPinched = false;
        directorSceneInput.keyboardClick = false;
        directorSceneInput.keyboardSpace = false;
      }
      sceneTime += dt;
      scene.update(dt, sceneInput);
      if (sceneInput.justPinched && frame.activeSceneIndex !== null && frame.activeSceneIndex < 2) sound.play('sparkle');
    }

    const activeDwell = frame.state === 'SCENE_ACTIVE'
      ? (scene?.getSceneDwellProgress?.() ?? 0)
      : frame.dwellProgress;
    if (started && (!directorMode || directorHud)) {
      if (directorHud && directorCursor) {
        const pt = directorCursor.x !== null && directorCursor.y !== null ? { x: directorCursor.x, y: directorCursor.y } : null;
        cursor.update(dt, pt, directorCursor.gesture, frame.state, directorCursor.exitProgress);
      } else {
        cursor.update(dt, hand.cursorNdc, hand.gesture, frame.state, frame.exitHoldProgress, activeDwell);
        if (frame.justPinched || frame.justEnteredPortal) cursor.triggerPinch();
      }
    }
    engine.renderer.domElement.classList.toggle('over-card', !directorMode && pointerHit !== null && !frameInput.spinActive);
    if (!directorMode || directorHud) {
      hud.update(started, frame, carousel.frontIndex, sceneTime, hand.handCount, hand.bothOpenPalm, activeDwell);
    }
    previousState = frame.state;
  };

  if (directorMode) {
    hud.intro.close();
    const manualStep = engine.startManual(stepFrame);
    window.__director = {
      ready: async () => {
        await Promise.all([
          document.fonts?.ready ?? Promise.resolve(),
          preloadCardArtworks(),
          engine.preloadBackdrops([hubTheme.backdrop, ...portals.map(p => p.theme.backdrop)])
        ]);
        for (let i = 0; i < 4; i++) manualStep(1 / 60);
      },
      step: dt => manualStep(dt),
      advanceScene: (seconds, stepDt = 1 / 60) => {
        if (!scene || machine.getState() !== 'SCENE_ACTIVE') return;
        const steps = Math.max(1, Math.round(seconds / stepDt));
        const chunk = seconds / steps;
        for (let i = 0; i < steps; i++) {
          sceneTime += chunk;
          scene.update(chunk, restingInput);
        }
      },
      setNextScenePrewarm: seconds => {
        directorNextPrewarm = Math.max(0, seconds);
      },
      setHubOrbit: (orbitSpeed, focusIndex = null, braking = false, dampingOverride) => {
        directorHubOverride = { orbitSpeed, focusIndex, braking, dampingOverride };
      },
      setCarouselRotation: (angle, speed = 0) => carousel.setRotationImmediate(angle, speed),
      setTransitionDurations: (enterSec, exitSec) => machine.setTransitionDurations(enterSec, exitSec),
      enterScene: index => {
        if (!Number.isInteger(index) || index < 0 || index >= portals.length || !machine.getState().startsWith('HUB')) return false;
        directEnter = index;
        return true;
      },
      exitScene: (bypassBeforeExit = true) => {
        if (machine.getState() !== 'SCENE_ACTIVE') return false;
        pendingReturn = true;
        directorBypassBeforeExit = bypassBeforeExit;
        return true;
      },
      setSceneInput: partial => {
        directorSceneInput = partial ? { ...partial } : null;
      },
      sceneAction: action => scene?.directorAction?.(action),
      setCaption: (numeral, title, opacity, liftPx = 0) => directorOverlay?.setCaption(numeral, title, opacity, liftPx),
      setFade: opacity => directorOverlay?.setFade(opacity),
      setEnding: progress => directorOverlay?.setEnding(progress),
      setCursorDemo: (x, y, gesture, exitProgress = 0) => {
        directorCursor = x === null || y === null ? null : { x, y, gesture, exitProgress };
      },
      openBlessingDemo: (baubleIndex, photoUrl) => {
        modal.open(baubleIndex);
        if (photoUrl) modal.setDemoPhoto(photoUrl);
      },
      closeBlessingDemo: () => modal.close(),
      capturePostcardDemo: async () => {
        const idx = machine.getActiveSceneIndex();
        const data = await engine.capturePostcard(idx === null ? undefined : portals[idx].title, true);
        if (typeof data === 'string') {
          hud.showPostcardResult(true);
          return data;
        }
        return null;
      },
      getState: () => ({
        state: machine.getState(),
        activeSceneIndex: machine.getActiveSceneIndex(),
        frontIndex: carousel.frontIndex,
        rotation: carousel.currentRotation
      })
    };
  } else {
    engine.start(stepFrame);
  }

  return () => {
    delete window.__christmasApp;
    delete window.__director;
    directorOverlay?.dispose();
    unsubscribePhotoCount();
    sceneFade?.cancel();
    tracker.dispose();
    input.dispose();
    sound.dispose();
    scene?.dispose();
    transition.dispose();
    carousel.dispose();
    cursor.dispose();
    modal.dispose();
    hud.dispose();
    engine.dispose();
  };
}

const cleanup = boot(document.querySelector<HTMLElement>('#app')!);
const onPageHide = (event: PageTransitionEvent) => { if (!event.persisted) cleanup(); };
window.addEventListener('pagehide', onPageHide);
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener('pagehide', onPageHide);
    cleanup();
  });
}
