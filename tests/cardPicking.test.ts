import test from 'node:test';
import assert from 'node:assert/strict';
import { isFrontCardAngle, pickFrontCardNdc } from '../src/world/cardPicking.ts';

test('isFrontCardAngle allows only front-hemisphere cards and rejects rear cards', () => {
  assert.equal(isFrontCardAngle(0), true);
  assert.equal(isFrontCardAngle(Math.PI / 3), true);
  assert.equal(isFrontCardAngle(-Math.PI / 3), true);
  assert.equal(isFrontCardAngle(Math.PI / 2), false);
  assert.equal(isFrontCardAngle(Math.PI), false);
  assert.equal(isFrontCardAngle((2 * Math.PI) / 3), false);
  assert.equal(isFrontCardAngle(-(2 * Math.PI) / 3), false);

  // Every rotation keeps 2 or 3 front-facing cards visible for picking.
  for (let step = 0; step < 36; step++) {
    const rot = (step / 36) * Math.PI * 2;
    let count = 0;
    for (let i = 0; i < 6; i++) {
      if (isFrontCardAngle(i * ((Math.PI * 2) / 6) + rot)) count++;
    }
    assert.ok(count >= 2 && count <= 3, `expected 2..3 front cards at step ${step}, got ${count}`);
  }
});

test('pickFrontCardNdc snaps forgivingly to the nearest front card and holds sticky focus', () => {
  const cards = [
    { index: 5, x: -0.58, y: 0.05 },
    { index: 0, x: 0.0, y: 0.0 },
    { index: 1, x: 0.58, y: 0.05 }
  ];

  // Near center picks card 0.
  assert.equal(pickFrontCardNdc({ x: 0.12, y: 0.2 }, cards, null), 0);
  // Outside generous forgiveness window returns null.
  assert.equal(pickFrontCardNdc({ x: 0.0, y: 0.92 }, cards, null), null);
  assert.equal(pickFrontCardNdc({ x: 0.95, y: 0.0 }, [{ index: 0, x: 0.0, y: 0.0 }], null), null);

  // Boundary between card 0 (x=0) and card 1 (x=0.58) is at ~0.29.
  // Without hysteresis, x=0.32 prefers card 1.
  assert.equal(pickFrontCardNdc({ x: 0.32, y: 0.02 }, cards, null), 1);
  // With card 0 already focused, hysteresis keeps focus sticky against jitter.
  assert.equal(pickFrontCardNdc({ x: 0.32, y: 0.02 }, cards, 0), 0);
});
