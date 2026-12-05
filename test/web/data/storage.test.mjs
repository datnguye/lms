import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStorage } from '../../../src/web/data/storage.js';
import { memoryStorage } from '../../helpers.mjs';

test('storage round-trips JSON and drops keys', () => {
  const backend = memoryStorage();
  const storage = createStorage(backend);
  storage.set('k', { a: [1] });
  assert.deepEqual(storage.get('k', null), { a: [1] });
  storage.drop('k');
  assert.equal(storage.get('k', 'fallback'), 'fallback');
});

for (const [raw, expected] of [['not json', 'fb'], ['null', 'fb'], ['3', 3]]) {
  test(`storage.get reads ${JSON.stringify(raw)} as ${expected}`, () => assert.equal(createStorage(memoryStorage({ k: raw })).get('k', 'fb'), expected));
}

test('storage.get rethrows what is not a JSON error', () => {
  const backend = { getItem() { throw new TypeError('denied'); } };
  assert.throws(() => createStorage(backend).get('k', null), TypeError);
});

test('storage lists its keys', () => {
  assert.deepEqual(createStorage(memoryStorage({ a: '1', 'lms:b': '2' })).keys(), ['a', 'lms:b']);
});
