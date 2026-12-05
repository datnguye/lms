import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const WEB = path.join(import.meta.dirname, '../../src/web');
const config = JSON.parse(fs.readFileSync(path.join(WEB, 'config.json'), 'utf8'));

test('feedback is null or a pre-filled Google Form link with the {module} and {question} slots', () => {
  if (config.feedback === null) return;
  const url = new URL(config.feedback);
  assert.equal(url.origin, 'https://docs.google.com');
  assert.match(url.pathname, /^\/forms\/d\/e\/[\w-]+\/viewform$/);
  assert.equal(url.searchParams.get('usp'), 'pp_url');
  assert.deepEqual([...url.searchParams.values()].filter((v) => v.startsWith('{')), ['{module}', '{question}']);
});

test('donate is null or a relative path to a picture the page ships', () => {
  if (config.donate === null) return;
  assert.doesNotMatch(config.donate, /^[a-z]+:|^\//);
  assert.ok(fs.existsSync(path.join(WEB, config.donate)), config.donate);
});
