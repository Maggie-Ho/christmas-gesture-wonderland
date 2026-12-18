import type { AppState, GestureType } from '../gesture/types';

export class GestureCursor {
  private readonly element = document.createElement('div');
  private progress = 0;
  private point = { x: 0, y: 0 };

  constructor(parent: HTMLElement) {
    this.element.className = 'gesture-cursor';
    this.element.setAttribute('aria-hidden', 'true');
    this.element.innerHTML = '<span class="cursor-star"></span><span class="cursor-ring"></span>';
    parent.append(this.element);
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
