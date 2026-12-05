import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32, seeded, shuffle } from '../../../src/web/business/random.js';

test('seeded: FNV-1a then mulberry32, pinned so the daily questions never change', () => {
  const random = seeded('b:2026-12-05');
  assert.deepEqual([random(), random(), random()], [0.2433969946578145, 0.20893902517855167, 0.9031532183289528]);
  assert.deepEqual(Array.from({ length: 3 }, seeded('b:2026-12-05')), Array.from({ length: 3 }, mulberry32(2857562827)));
  assert.notEqual(seeded('b:2026-12-06')(), seeded('b:2026-12-05')());
  assert.ok(Array.from({ length: 200 }, seeded('x')).every((v) => v >= 0 && v < 1));
});

test('shuffle: a permutation in a new array, the input untouched, the same for the same random', () => {
  const list = [1, 2, 3, 4, 5, 6];
  const once = shuffle(list, seeded('s'));
  assert.deepEqual([...once].sort(), list);
  assert.notDeepEqual(once, list);
  assert.deepEqual(list, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(shuffle(list, seeded('s')), once);
  assert.deepEqual(shuffle([], seeded('s')), []);
});
