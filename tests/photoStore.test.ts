import test from 'node:test';
import assert from 'node:assert/strict';
import { parseManifest } from '../src/core/PhotoStore.ts';

test('parseManifest parses valid entries, normalizes slots and resolves relative URLs', () => {
  const entries = parseManifest({
    photos: [
      { slot: 1, file: '01.jpg', title: '冬日记忆', message: '圣诞快乐', focalY: 0.2 },
      { file: './02.png' },
      { slot: 12, file: 'https://example.com/a.webp', focalY: 1.5 },
      { slot: 1, file: 'duplicate-ignored.jpg' },
      { file: '   ' },
      null
    ]
  }, '/christmas-gesture-wonderland/');

  assert.equal(entries.length, 3);
  assert.deepEqual(entries[0], {
    slot: 0,
    url: '/christmas-gesture-wonderland/photos/01.jpg',
    title: '冬日记忆',
    message: '圣诞快乐',
    focalY: 0.2
  });
  assert.equal(entries[1].slot, 1);
  assert.equal(entries[1].url, '/christmas-gesture-wonderland/photos/02.png');
  assert.equal(entries[1].focalY, 0.5);
  assert.equal(entries[2].slot, 11);
  assert.equal(entries[2].url, 'https://example.com/a.webp');
  assert.equal(entries[2].focalY, 0.95);
});

test('parseManifest safely ignores malformed or empty payloads', () => {
  assert.deepEqual(parseManifest(null), []);
  assert.deepEqual(parseManifest({}), []);
  assert.deepEqual(parseManifest({ photos: 'oops' }), []);
  assert.deepEqual(parseManifest({ photos: [] }), []);
});
