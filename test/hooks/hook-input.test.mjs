import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readHookInput } from '../../.claude/hooks/hook-input.mjs';

for (const [raw, expected] of [['{"a": 1}', { a: 1 }], ['', {}], ['not json', {}], ['[1]', {}], ['null', {}]]) {
  test(`readHookInput(${JSON.stringify(raw)})`, () => assert.deepEqual(readHookInput(raw), expected));
}

test('readHookInput rethrows what is not a JSON error', () => {
  const broken = { toString() { throw new TypeError('no text'); } };
  assert.throws(() => readHookInput(broken), TypeError);
});
