import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPolaroidDwellState,
  isFrontPolaroid,
  stepPolaroidDwell
} from '../src/scenes/polaroidTargeting.ts';

test('isFrontPolaroid keeps only front-hemisphere Polaroids across camera yaw angles', () => {
  // Camera at +Z looking toward origin
  assert.equal(isFrontPolaroid({ x: 0, z: 3.5 }, { x: 0, z: 8.2 }), true);
  assert.equal(isFrontPolaroid({ x: 2.5, z: 1.0 }, { x: 0, z: 8.2 }), true);
  assert.equal(isFrontPolaroid({ x: 0, z: 0.2 }, { x: 0, z: 8.2 }), false);
  assert.equal(isFrontPolaroid({ x: 0, z: -3.5 }, { x: 0, z: 8.2 }), false);

  // Camera rotated 90 degrees (+X)
  assert.equal(isFrontPolaroid({ x: 3.2, z: 0.4 }, { x: 8.2, z: 0 }), true);
  assert.equal(isFrontPolaroid({ x: -2.0, z: 0.4 }, { x: 8.2, z: 0 }), false);

  // Diagonal camera
  assert.equal(isFrontPolaroid({ x: 2.5, z: 2.5 }, { x: 6, z: 6 }), true);
  assert.equal(isFrontPolaroid({ x: -2.5, z: -2.5 }, { x: 6, z: 6 }), false);
});

test('stepPolaroidDwell accumulates over 0.90s, tolerates brief misses, resets on switch or inactive', () => {
  const state = createPolaroidDwellState();

  const a = stepPolaroidDwell(state, 0.3, { active: true, pointedIndex: 2 });
  assert.equal(a.focusedIndex, 2);
  assert.equal(a.triggeredIndex, null);
  assert.ok(Math.abs(a.progress - 0.3 / 0.9) < 1e-6);

  // Brief < 0.22s miss keeps focus & progress
  const miss = stepPolaroidDwell(state, 0.15, { active: true, pointedIndex: null });
  assert.equal(miss.focusedIndex, 2);
  assert.equal(miss.triggeredIndex, null);
  assert.ok(Math.abs(miss.progress - 0.3 / 0.9) < 1e-6);

  // Switching to card 5 resets progress
  const switched = stepPolaroidDwell(state, 0.1, { active: true, pointedIndex: 5 });
  assert.equal(switched.focusedIndex, 5);
  assert.ok(Math.abs(switched.progress - 0.1 / 0.9) < 1e-6);

  // Deactivating resets everything immediately
  const inactive = stepPolaroidDwell(state, 0.05, { active: false, pointedIndex: 5 });
  assert.equal(inactive.focusedIndex, null);
  assert.equal(inactive.progress, 0);

  // Full 0.90s dwell triggers zoom cleanly and resets state
  stepPolaroidDwell(state, 0.45, { active: true, pointedIndex: 7 });
  const done = stepPolaroidDwell(state, 0.45, { active: true, pointedIndex: 7 });
  assert.equal(done.triggeredIndex, 7);
  assert.equal(done.progress, 0);
  assert.equal(state.cardIndex, null);
});
