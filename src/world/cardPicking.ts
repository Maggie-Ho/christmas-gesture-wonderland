export interface ProjectedCardCandidate {
  index: number;
  x: number;
  y: number;
}

export function isFrontCardAngle(angle: number): boolean {
  return Math.cos(angle) > 0.15;
}

export function pickFrontCardNdc(
  point: { x: number; y: number },
  candidates: ReadonlyArray<ProjectedCardCandidate>,
  currentFocus: number | null
): number | null {
  let bestIndex: number | null = null;
  let bestScore = Infinity;

  for (const c of candidates) {
    if (Math.abs(point.x - c.x) > 0.52 || Math.abs(point.y - c.y) > 0.78) continue;
    const score =
      Math.hypot(point.x - c.x, (point.y - c.y) * 0.65) -
      (c.index === currentFocus ? 0.09 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestIndex = c.index;
    }
  }

  return bestIndex;
}
