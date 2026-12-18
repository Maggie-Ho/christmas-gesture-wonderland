import type { GestureSnapshot, GestureType, Point3, SingleHandClassification } from './types.ts';

function dist2D(a: Point3, b: Point3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function mirrorPoint(p: Point3): Point3 {
  return { x: 1 - p.x, y: p.y, z: p.z };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function toNdc(p: { x: number; y: number }): { x: number; y: number } {
  return {
    x: clamp(p.x * 2 - 1, -1, 1),
    y: clamp(-(p.y * 2 - 1), -1, 1)
  };
}

function isFingerExtended(
  lm: Point3[],
  mcpIdx: number,
  pipIdx: number,
  tipIdx: number,
  palmSize: number
): boolean {
  const wrist = lm[0];
  const mcp = lm[mcpIdx];
  const pip = lm[pipIdx];
  const tip = lm[tipIdx];

  const wristToTip = dist2D(wrist, tip);
  const wristToPip = Math.max(1e-5, dist2D(wrist, pip));
  const mcpToTip = dist2D(mcp, tip);

  return wristToTip / wristToPip > 1.12 && mcpToTip / palmSize > 0.48;
}

function isFingerCurled(
  lm: Point3[],
  mcpIdx: number,
  pipIdx: number,
  tipIdx: number,
  palmSize: number
): boolean {
  const wrist = lm[0];
  const mcp = lm[mcpIdx];
  const pip = lm[pipIdx];
  const tip = lm[tipIdx];

  const wristToTip = dist2D(wrist, tip);
  const wristToPip = Math.max(1e-5, dist2D(wrist, pip));
  const mcpToTip = dist2D(mcp, tip);

  return wristToTip / wristToPip < 1.06 || mcpToTip / palmSize < 0.45;
}

export function classifySingleHand(rawLandmarks: Point3[]): SingleHandClassification | null {
  if (!rawLandmarks || rawLandmarks.length < 21) return null;

  const lm = rawLandmarks.map(mirrorPoint);
  const wrist = lm[0];
  const middleMcp = lm[9];
  const palmSize = Math.max(1e-4, dist2D(wrist, middleMcp));

  const palmCenter = {
    x: (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5,
    y: (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5
  };
  const indexTip = { x: lm[8].x, y: lm[8].y };

  const pinchRatio = dist2D(lm[4], lm[8]) / palmSize;

  const indexExt = isFingerExtended(lm, 5, 6, 8, palmSize);
  const middleExt = isFingerExtended(lm, 9, 10, 12, palmSize);
  const ringExt = isFingerExtended(lm, 13, 14, 16, palmSize);
  const pinkyExt = isFingerExtended(lm, 17, 18, 20, palmSize);

  const indexCurled = isFingerCurled(lm, 5, 6, 8, palmSize);
  const middleCurled = isFingerCurled(lm, 9, 10, 12, palmSize);
  const ringCurled = isFingerCurled(lm, 13, 14, 16, palmSize);
  const pinkyCurled = isFingerCurled(lm, 17, 18, 20, palmSize);

  // Thumb check helps distinguish an open palm from a half-curled idle hand
  const thumbSpan = dist2D(lm[4], lm[17]) / palmSize;

  let gesture: GestureType = 'NONE';

  // Contact near the knuckles is common in a fist. A pinch with curled fingers
  // still has a contact point extending away from the palm along the hand axis.
  const indexReach = ((lm[8].x - middleMcp.x) * (middleMcp.x - wrist.x)
    + (lm[8].y - middleMcp.y) * (middleMcp.y - wrist.y)) / (palmSize * palmSize);
  const pinch = pinchRatio < 0.36 && (middleExt || ringExt || pinkyExt || indexReach > 0.22);
  if (pinch) {
    gesture = 'PINCH';
  } else if (indexExt && middleExt && ringExt && pinkyExt && thumbSpan > 0.72) {
    gesture = 'OPEN_PALM';
  } else if (indexExt && middleCurled && ringCurled && pinkyCurled) {
    gesture = 'POINT';
  } else if (indexCurled && middleCurled && ringCurled && pinkyCurled) {
    gesture = 'FIST';
  } else if (indexExt && !ringExt && !pinkyExt) {
    // Tolerate slightly relaxed middle finger while pointing
    gesture = 'POINT';
  }

  return {
    gesture,
    palmCenter,
    indexTip,
    palmSize,
    pinchRatio
  };
}

const GESTURE_PRIORITY: Record<GestureType, number> = {
  PINCH: 4,
  POINT: 3,
  FIST: 2,
  OPEN_PALM: 1,
  NONE: 0
};

export function classifyHands(rawHands: Point3[][] = []): GestureSnapshot {
  const hands: SingleHandClassification[] = [];
  for (let i = 0; i < Math.min(2, rawHands.length); i++) {
    const c = classifySingleHand(rawHands[i]);
    if (c) hands.push(c);
  }

  if (hands.length === 0) {
    return {
      gesture: 'NONE',
      handCount: 0,
      bothOpenPalm: false,
      twoHandSpread: 0,
      palmSteerX: 0,
      cursorNdc: null,
      hands: []
    };
  }

  // Prefer a more specific one-hand gesture when the other hand is still open.
  let primary = hands[0];
  for (let i = 1; i < hands.length; i++) {
    if (GESTURE_PRIORITY[hands[i].gesture] > GESTURE_PRIORITY[primary.gesture]) {
      primary = hands[i];
    }
  }

  const bothOpenPalm = hands.length === 2 && hands[0].gesture === 'OPEN_PALM' && hands[1].gesture === 'OPEN_PALM';
  const twoHandSpread =
    hands.length === 2
      ? Math.hypot(hands[0].palmCenter.x - hands[1].palmCenter.x, hands[0].palmCenter.y - hands[1].palmCenter.y)
      : 0;

  const avgPalmX =
    hands.reduce((acc, h) => acc + h.palmCenter.x, 0) / hands.length;
  const palmSteerX = clamp((avgPalmX - 0.5) * 2, -1, 1);

  const cursorSource =
    primary.gesture === 'POINT' || primary.gesture === 'PINCH'
      ? primary.indexTip
      : primary.palmCenter;

  return {
    gesture: primary.gesture,
    handCount: hands.length,
    bothOpenPalm,
    twoHandSpread,
    palmSteerX,
    cursorNdc: toNdc(cursorSource),
    hands
  };
}
