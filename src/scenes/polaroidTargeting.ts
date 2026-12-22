export interface PolaroidDwellState {
  cardIndex: number | null;
  dwellTime: number;
  missTime: number;
}

export interface PolaroidDwellInput {
  active: boolean;
  pointedIndex: number | null;
  dwellSec?: number;
  graceSec?: number;
}

export interface PolaroidDwellOutput {
  focusedIndex: number | null;
  progress: number;
  triggeredIndex: number | null;
}

export function createPolaroidDwellState(): PolaroidDwellState {
  return { cardIndex: null, dwellTime: 0, missTime: 0 };
}

export function resetPolaroidDwellState(state: PolaroidDwellState): void {
  state.cardIndex = null;
  state.dwellTime = 0;
  state.missTime = 0;
}

export function isFrontPolaroid(
  worldPos: { x: number; z: number },
  cameraPos: { x: number; z: number }
): boolean {
  const camLen = Math.hypot(cameraPos.x, cameraPos.z);
  if (camLen < 1e-4) return true;
  const dot = (worldPos.x * cameraPos.x + worldPos.z * cameraPos.z) / camLen;
  return dot > 0.35;
}

export function stepPolaroidDwell(
  state: PolaroidDwellState,
  dt: number,
  input: PolaroidDwellInput
): PolaroidDwellOutput {
  const dwellSec = input.dwellSec ?? 0.9;
  const graceSec = input.graceSec ?? 0.22;
  const stepDt = Math.max(0, dt);

  if (!input.active) {
    resetPolaroidDwellState(state);
    return { focusedIndex: null, progress: 0, triggeredIndex: null };
  }

  if (input.pointedIndex !== null) {
    if (state.cardIndex === input.pointedIndex) {
      state.dwellTime += stepDt;
    } else {
      state.cardIndex = input.pointedIndex;
      state.dwellTime = stepDt;
    }
    state.missTime = 0;

    if (dwellSec > 0 && state.dwellTime + 1e-8 >= dwellSec) {
      const triggeredIndex = input.pointedIndex;
      resetPolaroidDwellState(state);
      return { focusedIndex: null, progress: 0, triggeredIndex };
    }

    const progress = dwellSec > 0 ? Math.min(1, state.dwellTime / dwellSec) : 0;
    return { focusedIndex: state.cardIndex, progress, triggeredIndex: null };
  }

  if (state.cardIndex !== null) {
    state.missTime += stepDt;
    if (state.missTime <= graceSec) {
      const progress = dwellSec > 0 ? Math.min(1, state.dwellTime / dwellSec) : 0;
      return { focusedIndex: state.cardIndex, progress, triggeredIndex: null };
    }
    resetPolaroidDwellState(state);
  }

  return { focusedIndex: null, progress: 0, triggeredIndex: null };
}
