import type { AppState, GestureSnapshot, GestureType } from '../gesture/types.ts';

export interface StateMachineFrameInput {
  dt: number;
  snapshot: GestureSnapshot;
  pointedCardIndex: number | null;
  frontCardIndex: number;
  mouseSpinActive: boolean;
  mouseHoverCardIndex: number | null;
  mousePinchOrClick: boolean;
  requestExit: boolean;
  onBeforeExit?: () => boolean;
  directEnterCardIndex?: number | null;
  switchSceneIndex?: number | null;
}

export interface StateMachineOutput {
  state: AppState;
  debouncedGesture: GestureType;
  focusedCardIndex: number | null;
  activeSceneIndex: number | null;
  dwellProgress: number;
  transitionProgress: number;
  exitHoldProgress: number;
  justFocusedCard: boolean;
  justEnteredPortal: boolean;
  justActivatedScene: boolean;
  justExitedPortal: boolean;
  justPinched: boolean;
}

export interface StateMachineConfig {
  gestureDebounceSec?: number;
  pinchDebounceSec?: number;
  pinchCooldownSec?: number;
  enterDurationSec?: number;
  exitDurationSec?: number;
  fistExitHoldSec?: number;
  focusGraceSec?: number;
  pointDwellSec?: number;
  dwellGraceSec?: number;
}

export class AppStateMachine {
  private state: AppState = 'HUB_IDLE';
  private focusedCardIndex: number | null = null;
  private graceCardIndex: number | null = null;
  private graceRemaining = 0;
  private dwellCardIndex: number | null = null;
  private dwellTime = 0;
  private dwellMissTime = 0;
  private activeSceneIndex: number | null = null;
  private candidateGesture: GestureType = 'NONE';
  private candidateTime = 0;
  private debouncedGesture: GestureType = 'NONE';
  private pinchLatched = false;
  private pinchCooldown = 0;
  private transitionTime = 0;
  private fistTime = 0;
  private fistLatched = false;
  private readonly cfg: Required<StateMachineConfig>;

  constructor(config: StateMachineConfig = {}) {
    this.cfg = {
      gestureDebounceSec: config.gestureDebounceSec ?? 0.14,
      pinchDebounceSec: config.pinchDebounceSec ?? 0.065,
      pinchCooldownSec: config.pinchCooldownSec ?? 0.4,
      enterDurationSec: config.enterDurationSec ?? 1.15,
      exitDurationSec: config.exitDurationSec ?? 0.85,
      fistExitHoldSec: config.fistExitHoldSec ?? 0.6,
      focusGraceSec: config.focusGraceSec ?? 0.65,
      pointDwellSec: config.pointDwellSec ?? 1.15,
      dwellGraceSec: config.dwellGraceSec ?? 0.22
    };
  }

  public getState(): AppState { return this.state; }
  public getFocusedCardIndex(): number | null { return this.focusedCardIndex; }
  public getActiveSceneIndex(): number | null { return this.activeSceneIndex; }

  public setTransitionDurations(enterSec: number, exitSec: number): void {
    this.cfg.enterDurationSec = Math.max(0.05, enterSec);
    this.cfg.exitDurationSec = Math.max(0.05, exitSec);
  }

  public reset(): void {
    this.state = 'HUB_IDLE';
    this.focusedCardIndex = this.graceCardIndex = this.dwellCardIndex = null;
    this.activeSceneIndex = null;
    this.candidateGesture = this.debouncedGesture = 'NONE';
    this.candidateTime = this.pinchCooldown = this.transitionTime = this.fistTime = this.graceRemaining = 0;
    this.dwellTime = this.dwellMissTime = 0;
    this.pinchLatched = false;
    this.fistLatched = false;
  }

  private updateGesture(dt: number, gesture: GestureType): boolean {
    this.pinchCooldown = Math.max(0, this.pinchCooldown - dt);
    if (gesture !== this.candidateGesture) {
      this.candidateGesture = gesture;
      this.candidateTime = 0;
    }
    this.candidateTime += dt;
    if (this.candidateTime + 1e-8 >= this.cfg.gestureDebounceSec) this.debouncedGesture = gesture;

    if (gesture !== 'PINCH') {
      this.pinchLatched = false;
      return false;
    }
    if (this.pinchLatched || this.candidateTime + 1e-8 < this.cfg.pinchDebounceSec) return false;

    this.pinchLatched = true;
    if (this.pinchCooldown > 1e-8) return false;
    this.pinchCooldown = this.cfg.pinchCooldownSec;
    return true;
  }

  public step(input: StateMachineFrameInput): StateMachineOutput {
    const dt = Math.max(0, Math.min(0.1, input.dt));
    const raw = input.snapshot.gesture;
    if (raw !== 'FIST') this.fistLatched = false;
    const handPinched = this.updateGesture(dt, raw);
    const prevFocused = this.focusedCardIndex;
    let dwellProgress = 0;
    let transitionProgress = 0;
    let exitHoldProgress = 0;
    let justEnteredPortal = false;
    let justActivatedScene = false;
    let justExitedPortal = false;
    let justPinched = false;

    if (this.state === 'PORTAL_ENTERING' || this.state === 'PORTAL_EXITING') {
      const entering = this.state === 'PORTAL_ENTERING';
      const duration = entering ? this.cfg.enterDurationSec : this.cfg.exitDurationSec;
      this.transitionTime += dt;
      transitionProgress = this.transitionTime + 1e-8 >= duration ? 1 : this.transitionTime / duration;
      if (transitionProgress === 1) {
        this.transitionTime = 0;
        if (entering) {
          this.state = 'SCENE_ACTIVE';
          this.fistTime = 0;
          justActivatedScene = true;
        } else {
          this.state = 'HUB_IDLE';
          this.activeSceneIndex = this.focusedCardIndex = null;
          justExitedPortal = true;
        }
      }
    } else if (this.state === 'SCENE_ACTIVE') {
      this.fistTime = raw === 'FIST' && !this.fistLatched ? this.fistTime + dt : 0;
      exitHoldProgress = Math.min(1, this.fistTime / this.cfg.fistExitHoldSec);
      const fistExit = !this.fistLatched && this.debouncedGesture === 'FIST'
        && this.fistTime + 1e-8 >= this.cfg.fistExitHoldSec;
      if (input.requestExit || fistExit) {
        this.fistTime = 0;
        if (input.onBeforeExit?.()) {
          this.fistLatched = raw === 'FIST';
          exitHoldProgress = 0;
        } else {
          if (fistExit) exitHoldProgress = 1;
          this.state = 'PORTAL_EXITING';
          this.transitionTime = 0;
        }
      } else if (input.switchSceneIndex != null) {
        this.activeSceneIndex = this.focusedCardIndex = input.switchSceneIndex;
        this.fistTime = exitHoldProgress = 0;
        justActivatedScene = true;
      } else {
        justPinched = handPinched || input.mousePinchOrClick;
      }
    } else {
      const pointing = raw === 'POINT' && this.debouncedGesture === 'POINT';
      const pinching = raw === 'PINCH';
      const orbiting = input.mouseSpinActive || this.debouncedGesture === 'OPEN_PALM';

      if (orbiting) {
        this.focusedCardIndex = this.graceCardIndex = this.dwellCardIndex = null;
        this.graceRemaining = this.dwellTime = this.dwellMissTime = 0;
        this.state = 'HUB_ORBITING';
      } else {
        this.graceRemaining = Math.max(0, this.graceRemaining - dt);
        if (this.graceRemaining <= 1e-8) this.graceCardIndex = null;
        if (pointing) {
          this.focusedCardIndex = input.pointedCardIndex;
          if (input.pointedCardIndex !== null && this.cfg.focusGraceSec > 0) {
            this.graceCardIndex = input.pointedCardIndex;
            this.graceRemaining = this.cfg.focusGraceSec;
          }
        } else if (!(pinching && this.graceCardIndex !== null && this.focusedCardIndex === this.graceCardIndex)) {
          this.focusedCardIndex = input.mouseHoverCardIndex;
        }

        if (pointing && input.pointedCardIndex !== null) {
          if (input.pointedCardIndex === this.dwellCardIndex) {
            this.dwellTime += dt;
          } else {
            this.dwellCardIndex = input.pointedCardIndex;
            this.dwellTime = dt;
          }
          this.dwellMissTime = 0;
        } else if (this.dwellCardIndex !== null) {
          if (raw === 'OPEN_PALM' || raw === 'FIST') {
            this.dwellCardIndex = null;
            this.dwellTime = 0;
            this.dwellMissTime = 0;
          } else {
            this.dwellMissTime += dt;
            if (this.dwellMissTime > this.cfg.dwellGraceSec) {
              this.dwellCardIndex = null;
              this.dwellTime = 0;
              this.dwellMissTime = 0;
            } else if (pointing) {
              this.focusedCardIndex = this.dwellCardIndex;
            }
          }
        }

        dwellProgress = this.dwellCardIndex !== null && this.cfg.pointDwellSec > 0
          ? Math.min(1, this.dwellTime / this.cfg.pointDwellSec)
          : 0;
        this.state = this.focusedCardIndex !== null || pointing ? 'HUB_FOCUSED' : 'HUB_IDLE';
      }

      const dwellEntered = this.dwellCardIndex !== null && this.cfg.pointDwellSec > 0
        && this.dwellTime + 1e-8 >= this.cfg.pointDwellSec
        ? this.dwellCardIndex
        : null;
      const target = input.directEnterCardIndex
        ?? (input.mousePinchOrClick ? input.mouseHoverCardIndex : null)
        ?? (handPinched ? this.graceCardIndex ?? this.focusedCardIndex : null)
        ?? dwellEntered;
      if (target !== null) {
        this.focusedCardIndex = this.activeSceneIndex = target;
        this.state = 'PORTAL_ENTERING';
        this.transitionTime = 0;
        this.graceCardIndex = this.dwellCardIndex = null;
        this.graceRemaining = this.dwellTime = this.dwellMissTime = 0;
        dwellProgress = 0;
        justEnteredPortal = true;
      }
    }

    return {
      state: this.state,
      debouncedGesture: this.debouncedGesture,
      focusedCardIndex: this.focusedCardIndex,
      activeSceneIndex: this.activeSceneIndex,
      dwellProgress,
      transitionProgress,
      exitHoldProgress,
      justFocusedCard: this.state === 'HUB_FOCUSED' && this.focusedCardIndex !== null
        && this.focusedCardIndex !== prevFocused,
      justEnteredPortal,
      justActivatedScene,
      justExitedPortal,
      justPinched
    };
  }
}
