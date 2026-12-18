import type { AppState, SceneInputState } from '../gesture/types';

export interface DirectorHubOverride {
  orbitSpeed: number | null;
  focusIndex: number | null;
  braking: boolean;
  dampingOverride?: number;
}

export interface DirectorApi {
  ready: () => Promise<void>;
  step: (dt: number) => void;
  advanceScene: (seconds: number, stepDt?: number) => void;
  setNextScenePrewarm: (seconds: number) => void;
  setHubOrbit: (
    orbitSpeed: number | null,
    focusIndex?: number | null,
    braking?: boolean,
    dampingOverride?: number
  ) => void;
  setCarouselRotation: (angle: number, speed?: number) => void;
  setTransitionDurations: (enterSec: number, exitSec: number) => void;
  enterScene: (index: number) => boolean;
  exitScene: (bypassBeforeExit?: boolean) => boolean;
  setSceneInput: (partial: Partial<SceneInputState> | null) => void;
  sceneAction: (action: string) => void;
  setCaption: (numeral: string, title: string, opacity: number, liftPx?: number) => void;
  setFade: (opacity: number) => void;
  setEnding: (progress: number) => void;
  setCursorDemo?: (x: number | null, y: number | null, gesture: 'NONE' | 'OPEN_PALM' | 'FIST' | 'POINT' | 'PINCH', exitProgress?: number) => void;
  openBlessingDemo?: (baubleIndex: number, photoUrl?: string) => void;
  closeBlessingDemo?: () => void;
  capturePostcardDemo?: () => Promise<string | null>;
  getState: () => {
    state: AppState;
    activeSceneIndex: number | null;
    frontIndex: number;
    rotation: number;
  };
}

declare global {
  interface Window {
    __director?: DirectorApi;
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function createDirectorOverlay(parent: HTMLElement) {
  const caption = document.createElement('div');
  caption.className = 'director-caption';
  caption.setAttribute('aria-hidden', 'true');
  caption.innerHTML = `
    <span class="director-caption-numeral"></span>
    <span class="director-caption-sep">·</span>
    <span class="director-caption-title"></span>
  `;
  const numeralEl = caption.querySelector<HTMLElement>('.director-caption-numeral')!;
  const titleEl = caption.querySelector<HTMLElement>('.director-caption-title')!;

  const ending = document.createElement('div');
  ending.className = 'director-ending';
  ending.setAttribute('aria-hidden', 'true');
  ending.innerHTML = `
    <div class="director-ending-wrap">
      <span class="director-ending-star director-ending-star-a" aria-hidden="true"></span>
      <span class="director-ending-text">Merry Christmas</span>
      <span class="director-ending-star director-ending-star-b" aria-hidden="true"></span>
    </div>
  `;
  const endingWrap = ending.querySelector<HTMLElement>('.director-ending-wrap')!;
  const endingText = ending.querySelector<HTMLElement>('.director-ending-text')!;
  const starA = ending.querySelector<HTMLElement>('.director-ending-star-a')!;
  const starB = ending.querySelector<HTMLElement>('.director-ending-star-b')!;

  const fade = document.createElement('div');
  fade.className = 'director-fade';
  fade.setAttribute('aria-hidden', 'true');

  parent.append(caption, ending, fade);

  return {
    setCaption(numeral: string, title: string, opacity: number, liftPx = 0) {
      const clamped = Math.max(0, Math.min(1, opacity));
      numeralEl.textContent = numeral;
      titleEl.textContent = title;
      caption.style.opacity = String(clamped);
      caption.style.transform = `translateY(${liftPx.toFixed(2)}px)`;
    },
    setFade(opacity: number) {
      fade.style.opacity = String(Math.max(0, Math.min(1, opacity)));
    },
    setEnding(progress: number) {
      const canvas = parent.querySelector<HTMLCanvasElement>('canvas.world-canvas');
      if (progress <= 0.0001) {
        if (canvas) {
          canvas.style.filter = '';
          canvas.style.transform = '';
        }
        ending.style.opacity = '0';
        ending.style.visibility = 'hidden';
        return;
      }

      const p = Math.max(0, Math.min(1, progress));
      const blurU = smoothstep(0.0, 0.34, p);
      if (canvas) {
        const blurPx = blurU * 17.5;
        const brightness = 1.0 - blurU * 0.42;
        const saturate = 1.0 + blurU * 0.14;
        const canvasScale = 1.0 + blurU * 0.07;
        canvas.style.filter = `blur(${blurPx.toFixed(2)}px) brightness(${brightness.toFixed(3)}) saturate(${saturate.toFixed(3)})`;
        canvas.style.transform = `scale(${canvasScale.toFixed(4)})`;
      }

      const textIn = smoothstep(0.16, 0.42, p);
      const scale = 0.94 + textIn * 0.06 + Math.max(0, p - 0.35) * 0.055;
      const liftY = (1 - textIn) * 18;
      const textBlur = (1 - textIn) * 6.5;
      const shimmerPos = 120 - smoothstep(0.28, 0.84, p) * 140;

      ending.style.visibility = 'visible';
      ending.style.opacity = String(Math.min(1, blurU * 0.85 + textIn * 0.15));

      endingWrap.style.opacity = String(textIn);
      endingWrap.style.transform = `translateY(${liftY.toFixed(2)}px) scale(${scale.toFixed(4)})`;
      endingText.style.backgroundPosition = `${shimmerPos.toFixed(1)}% 50%`;
      endingText.style.filter =
        `blur(${textBlur.toFixed(2)}px) `
        + 'drop-shadow(0 8px 28px rgba(4, 5, 14, 0.76)) '
        + 'drop-shadow(0 0 26px rgba(255, 206, 128, 0.36))';

      const twinkleA = 0.55 + 0.45 * Math.sin(p * Math.PI * 3.5);
      const twinkleB = 0.55 + 0.45 * Math.cos(p * Math.PI * 3.5 + 0.8);
      starA.style.opacity = String(textIn * twinkleA);
      starA.style.transform = `scale(${(0.7 + 0.45 * twinkleA).toFixed(3)}) rotate(${(p * 45).toFixed(1)}deg)`;
      starB.style.opacity = String(textIn * twinkleB);
      starB.style.transform = `scale(${(0.7 + 0.45 * twinkleB).toFixed(3)}) rotate(${(-p * 40).toFixed(1)}deg)`;
    },
    dispose() {
      const canvas = parent.querySelector<HTMLCanvasElement>('canvas.world-canvas');
      if (canvas) {
        canvas.style.filter = '';
        canvas.style.transform = '';
      }
      caption.remove();
      ending.remove();
      fade.remove();
    }
  };
}
