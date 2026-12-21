import type { AppState, GestureType } from '../gesture/types';

export class GestureCursor {
  private readonly element = document.createElement('div');
  private readonly pulse = document.createElement('span');
  private progress = 0;
  private point = { x: 0, y: 0 };

  constructor(parent: HTMLElement) {
    this.element.className = 'gesture-cursor';
    this.element.setAttribute('aria-hidden', 'true');
    this.element.innerHTML = '<span class="cursor-star"></span><span class="cursor-ring"></span>';
    this.pulse.className = 'cursor-pulse';
    this.element.append(this.pulse);
    parent.append(this.element);
  }

  triggerPinch() {
    this.pulse.classList.remove('is-pulsing');
    void this.pulse.offsetWidth;
    this.pulse.classList.add('is-pulsing');
  }

  update(
    dt: number, point: { x: number; y: number } | null,
    gesture: GestureType, state: AppState, exitProgress: number
  ) {
    const inScene = state === 'SCENE_ACTIVE' || state === 'PORTAL_EXITING';
    const hold = gesture === 'FIST' && inScene;
    const visible = !!point && (hold || gesture === 'PINCH' || gesture === 'POINT');
    this.element.classList.toggle('is-visible', visible);
    this.element.classList.toggle('is-holding', hold);
    if (point) this.point = point;
    this.progress += (exitProgress - this.progress) * (1 - Math.exp(-dt * 17));
    this.element.style.setProperty('--x', `${(this.point.x + 1) * 50}%`);
    this.element.style.setProperty('--y', `${(1 - this.point.y) * 50}%`);
    this.element.style.setProperty('--progress', `${this.progress * 360}deg`);
  }

  dispose() { this.element.remove(); }
}
