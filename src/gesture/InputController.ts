import { classifyHands } from './GestureClassifier';
import type { GestureSnapshot, HandFrameData } from './types';

type Point = { x: number; y: number };

export interface InputFrame {
  hand: GestureSnapshot;
  handVelocity: Point;
  pointer: Point | null;
  clickPoint: Point | null;
  click: boolean;
  keyboardClick: boolean;
  keyboardSpace: boolean;
  navigate: number;
  replay: boolean;
  spinActive: boolean;
  spinSpeed: number;
  dragVelocity: Point;
  pointerDown: boolean;
  requestExit: boolean;
}

export class InputController {
  private readonly listeners = new AbortController();
  private hand = classifyHands();
  private handPoint: Point | null = null;
  private palmSteer = 0;
  private readonly handVelocity = { x: 0, y: 0 };
  private pointer: Point | null = null;
  private pressed: { id: number; x: number; y: number; lastX: number; lastY: number; dragged: boolean } | null = null;
  private readonly drag = { x: 0, y: 0 };
  private spin = 0;
  private wheelUntil = 0;
  private clickPoint: Point | null = null;
  private keyboardClick = false;
  private keyboardSpace = false;
  private navigate = 0;
  private replay = false;
  private exit = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly capturePostcard: () => void) {
    const options = { signal: this.listeners.signal };
    canvas.addEventListener('pointerdown', this.onDown, options);
    canvas.addEventListener('pointermove', this.onMove, options);
    canvas.addEventListener('pointerup', this.onUp, options);
    canvas.addEventListener('pointercancel', this.onCancel, options);
    canvas.addEventListener('lostpointercapture', this.onCancel, options);
    canvas.addEventListener('pointerleave', () => { if (!this.pressed) this.pointer = null; }, options);
    canvas.addEventListener('wheel', this.onWheel, { ...options, passive: false });
    window.addEventListener('keydown', this.onKey, options);
    window.addEventListener('blur', () => {
      this.pressed = this.pointer = this.clickPoint = null;
      this.spin = this.wheelUntil = 0;
    }, options);
  }

  setHandFrame(frame: HandFrameData) {
    this.hand = classifyHands(frame.landmarks);
  }

  requestExit() { this.exit = true; }
  requestNavigate(direction: number) { this.navigate += direction; }
  requestClick() { this.keyboardClick = true; }

  read(dt: number, now: number): InputFrame {
    const smoothing = 1 - Math.exp(-dt * 17);
    const raw = this.hand.cursorNdc;
    if (raw && this.handPoint) {
      const dx = (raw.x - this.handPoint.x) * smoothing;
      const dy = (raw.y - this.handPoint.y) * smoothing;
      this.handPoint.x += dx;
      this.handPoint.y += dy;
      this.handVelocity.x += (dx / Math.max(dt, 0.001) - this.handVelocity.x) * smoothing;
      this.handVelocity.y += (dy / Math.max(dt, 0.001) - this.handVelocity.y) * smoothing;
    } else {
      this.handPoint = raw ? { ...raw } : null;
      this.handVelocity.x = this.handVelocity.y = 0;
    }
    this.palmSteer += (this.hand.palmSteerX - this.palmSteer) * smoothing;
    const dragVelocity = { x: this.drag.x / Math.max(dt, 0.001), y: this.drag.y / Math.max(dt, 0.001) };
    this.drag.x = this.drag.y = 0;
    const dragging = Boolean(this.pressed?.dragged || dragVelocity.x || dragVelocity.y);
    const click = this.clickPoint !== null || this.keyboardClick;
    const data: InputFrame = {
      hand: { ...this.hand, cursorNdc: this.handPoint, palmSteerX: this.palmSteer },
      handVelocity: this.handVelocity,
      pointer: this.pointer, clickPoint: this.clickPoint, click, keyboardClick: this.keyboardClick,
      keyboardSpace: this.keyboardSpace,
      navigate: this.navigate, replay: this.replay, spinActive: dragging || now < this.wheelUntil,
      spinSpeed: Math.max(-6.5, Math.min(6.5, this.spin + dragVelocity.x * 1.45)),
      dragVelocity, pointerDown: dragging, requestExit: this.exit
    };
    this.spin *= Math.exp(-dt * (dragging ? 14 : 5));
    this.clickPoint = null;
    this.keyboardSpace = this.keyboardClick = this.exit = this.replay = false;
    this.navigate = 0;
    return data;
  }

  private position(event: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width * 2 - 1, y: 1 - (event.clientY - rect.top) / rect.height * 2 };
  }

  private readonly onDown = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary) return;
    this.pointer = this.position(event);
    this.pressed = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragged: false };
    this.canvas.setPointerCapture(event.pointerId);
  };

  private readonly onMove = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    this.pointer = this.position(event);
    const p = this.pressed;
    if (!p || event.pointerId !== p.id) return;
    if (Math.hypot(event.clientX - p.x, event.clientY - p.y) > 6) p.dragged = true;
    if (p.dragged) {
      this.drag.x += (event.clientX - p.lastX) / this.canvas.clientWidth * 2;
      this.drag.y -= (event.clientY - p.lastY) / this.canvas.clientHeight * 2;
    }
    p.lastX = event.clientX;
    p.lastY = event.clientY;
  };

  private readonly onUp = (event: PointerEvent) => {
    if (this.pressed?.id !== event.pointerId) return;
    if (!this.pressed.dragged) this.clickPoint = this.position(event);
    this.pressed = null;
    if (event.pointerType === 'touch') this.pointer = null;
  };

  private readonly onCancel = (event: PointerEvent) => {
    if (this.pressed?.id !== event.pointerId) return;
    this.pressed = null;
    this.pointer = null;
  };

  private readonly onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const delta = dominant * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 160 : 1);
    this.spin = Math.max(-6, Math.min(6, this.spin - delta * 0.036));
    this.wheelUntil = performance.now() + 340;
  };

  private readonly onKey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey
      || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape' && !event.repeat) this.requestExit();
    const target = event.composedPath()[0];
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]'))) return;

    const key = event.key.toLowerCase();
    if (key === 'p' || key === 'r') {
      event.preventDefault();
      if (!event.repeat) {
        if (key === 'p') this.capturePostcard();
        else this.replay = true;
      }
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.requestNavigate(event.key === 'ArrowRight' ? 1 : -1);
    }
    if (target instanceof Element && target.closest('button, label')) return;
    if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
      event.preventDefault();
      this.keyboardSpace = event.key === ' ';
      this.requestClick();
    }
  };

  dispose() { this.listeners.abort(); }
}
