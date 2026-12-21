import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyHands, classifySingleHand } from '../src/gesture/GestureClassifier.ts';
import { computeHandOrbitSpeed } from '../src/gesture/orbitMath.ts';
import type { Point3 } from '../src/gesture/types.ts';

function makeBaseHand(): Point3[] {
  // 21 landmarks in normalized image space (0..1)
  const pts: Point3[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  // Wrist & palm MCPs
  pts[0] = { x: 0.5, y: 0.8, z: 0 };
  pts[1] = { x: 0.44, y: 0.74, z: 0 };
  pts[2] = { x: 0.4, y: 0.67, z: 0 };
  pts[3] = { x: 0.36, y: 0.61, z: 0 };
  pts[4] = { x: 0.32, y: 0.56, z: 0 }; // thumb tip

  pts[5] = { x: 0.45, y: 0.6, z: 0 };
  pts[6] = { x: 0.44, y: 0.5, z: 0 };
  pts[7] = { x: 0.435, y: 0.42, z: 0 };
  pts[8] = { x: 0.43, y: 0.34, z: 0 }; // index tip

  pts[9] = { x: 0.5, y: 0.59, z: 0 };
  pts[10] = { x: 0.5, y: 0.48, z: 0 };
  pts[11] = { x: 0.5, y: 0.39, z: 0 };
  pts[12] = { x: 0.5, y: 0.31, z: 0 }; // middle tip

  pts[13] = { x: 0.55, y: 0.6, z: 0 };
  pts[14] = { x: 0.56, y: 0.5, z: 0 };
  pts[15] = { x: 0.565, y: 0.42, z: 0 };
  pts[16] = { x: 0.57, y: 0.35, z: 0 }; // ring tip

  pts[17] = { x: 0.6, y: 0.63, z: 0 };
  pts[18] = { x: 0.62, y: 0.54, z: 0 };
  pts[19] = { x: 0.635, y: 0.47, z: 0 };
  pts[20] = { x: 0.65, y: 0.41, z: 0 }; // pinky tip
  return pts;
}

function makeOpenPalm(offsetX = 0): Point3[] {
  return makeBaseHand().map((p) => ({ ...p, x: p.x + offsetX }));
}

function makeFist(offsetX = 0): Point3[] {
  const pts = makeBaseHand();
  pts[4] = { x: 0.46, y: 0.62, z: 0 };
  // curl index, middle, ring, pinky tips back below PIPs toward palm
  pts[8] = { x: 0.45, y: 0.64, z: 0 };
  pts[12] = { x: 0.5, y: 0.64, z: 0 };
  pts[16] = { x: 0.55, y: 0.65, z: 0 };
  pts[20] = { x: 0.59, y: 0.67, z: 0 };
  return pts.map((p) => ({ ...p, x: p.x + offsetX }));
}

function makePoint(offsetX = 0): Point3[] {
  const pts = makeFist(offsetX);
  // extend index finger upward
  pts[8] = { x: 0.43 + offsetX, y: 0.34, z: 0 };
  return pts;
}

function makePinch(offsetX = 0): Point3[] {
  const pts = makeOpenPalm(offsetX);
  // bring thumb tip & index tip together
  pts[4] = { x: 0.42 + offsetX, y: 0.47, z: 0 };
  pts[8] = { x: 0.43 + offsetX, y: 0.46, z: 0 };
  return pts;
}

test('classifies OPEN_PALM accurately', () => {
  const res = classifySingleHand(makeOpenPalm());
  assert.ok(res);
  assert.equal(res.gesture, 'OPEN_PALM');
});

test('classifies FIST accurately', () => {
  const res = classifySingleHand(makeFist());
  assert.ok(res);
  assert.equal(res.gesture, 'FIST');
});

test('classifies POINT accurately', () => {
  const res = classifySingleHand(makePoint());
  assert.ok(res);
  assert.equal(res.gesture, 'POINT');
});

test('classifies PINCH accurately', () => {
  const res = classifySingleHand(makePinch());
  assert.ok(res);
  assert.equal(res.gesture, 'PINCH');
});

test('two open palms report bothOpenPalm and twoHandSpread', () => {
  const snap = classifyHands([makeOpenPalm(-0.28), makeOpenPalm(0.28)]);
  assert.equal(snap.gesture, 'OPEN_PALM');
  assert.equal(snap.handCount, 2);
  assert.equal(snap.bothOpenPalm, true);
  assert.ok(snap.twoHandSpread > 0.5);
});

test('multi-hand arbitration prioritizes POINT or FIST over OPEN_PALM', () => {
  const snapPoint = classifyHands([makeOpenPalm(-0.2), makePoint(0.2)]);
  assert.equal(snapPoint.gesture, 'POINT');
  assert.equal(snapPoint.bothOpenPalm, false);

  const snapFist = classifyHands([makeOpenPalm(-0.2), makeFist(0.2)]);
  assert.equal(snapFist.gesture, 'FIST');
});

test('computeHandOrbitSpeed delivers brisk single-hand orbit without left-side stall and two-hand turbo', () => {
  const centerSingle = classifyHands([makeOpenPalm(0)]);
  const singleRes = computeHandOrbitSpeed(centerSingle, 0);
  assert.equal(singleRes.turbo, false);
  assert.ok(singleRes.speed >= 1.5, `expected brisk speed >= 1.5, got ${singleRes.speed}`);

  const leftSingle = { ...centerSingle, palmSteerX: -0.25 };
  assert.ok(computeHandOrbitSpeed(leftSingle, 0).speed >= 1.5, 'slightly left hand must not stall at zero');

  const hardLeft = { ...centerSingle, palmSteerX: -0.85 };
  assert.ok(computeHandOrbitSpeed(hardLeft, 0).speed < -2.0, 'hard left should smoothly reverse');

  const flick = computeHandOrbitSpeed(centerSingle, 1.0);
  assert.ok(flick.speed > singleRes.speed, 'horizontal flick should boost orbit speed');

  const narrowTwo = { ...classifyHands([makeOpenPalm(-0.15), makeOpenPalm(0.15)]), twoHandSpread: 0.25 };
  const wideTwo = { ...narrowTwo, twoHandSpread: 0.72 };
  const rNarrow = computeHandOrbitSpeed(narrowTwo, 0);
  const rWide = computeHandOrbitSpeed(wideTwo, 0);
  assert.equal(rNarrow.turbo, true);
  assert.equal(rWide.turbo, true);
  assert.ok(rNarrow.speed >= 3.0 && rWide.speed > rNarrow.speed, 'wider two-hand spread should spin faster');
});
