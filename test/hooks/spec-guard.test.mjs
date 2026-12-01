import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedFiles, gitLines, main, problems } from '../../.claude/hooks/spec-guard.mjs';
import { collector, completed, fakeRun } from '../helpers.mjs';

const statusRun = (...paths) => fakeRun([
  [['git', 'status'], completed(0, paths.map((p) => `?? ${p}\n`).join(''))],
  [['git', 'merge-base'], completed(0, 'abc123\n')],
]);

test('gitLines is empty when git fails', () => assert.deepEqual(gitLines(['log'], fakeRun([[['git'], completed(1, 'x')]])), []));

test('changedFiles reads renames and the base diff', () => {
  const run = fakeRun([
    [['git', 'status'], completed(0, 'R  old.js -> src/new.js\n M test/a.test.mjs\n')],
    [['git', 'merge-base'], completed(0, 'abc123\n')],
    [['git', 'diff'], completed(0, 'docs/agentic/spec.md\n')],
  ]);
  assert.deepEqual(changedFiles('main', run), new Set(['src/new.js', 'test/a.test.mjs', 'docs/agentic/spec.md']));
  assert.ok(run.calls.some((c) => c.join(' ') === 'git diff --name-only abc123'));
});

test('changedFiles without a base skips the diff', () => {
  const run = statusRun('src/a.js');
  assert.deepEqual(changedFiles(null, run), new Set(['src/a.js']));
  assert.ok(run.calls.every((c) => c[1] === 'status'));
});

for (const [files, count] of [
  [[], 0], [['docs/agentic/spec.md'], 0],
  [['src/a.js', 'test/a.test.mjs', 'docs/agentic/spec.md'], 0],
  [['src/a.js', 'test/a.test.mjs', 'docs/agentic/decisions/0009-x.md'], 0],
  [['src/a.js', 'test/a.test.mjs'], 1], [['src/a.js', 'docs/agentic/ontology.md'], 1], [['src/a.js'], 2],
]) {
  test(`problems(${files.join(', ')})`, () => assert.equal(problems(new Set(files)).length, count));
}

for (const [argv, paths, code] of [
  [['--hook'], ['src/a.js'], 2], [[], ['src/a.js'], 1],
  [['--base', 'main'], ['src/a.js', 'test/t.test.mjs', 'docs/agentic/spec.md'], 0], [['--base'], ['README.md'], 0],
]) {
  test(`main ${argv.join(' ')} → ${code}`, () => assert.equal(main(argv, { stdin: () => '{}', run: statusRun(...paths), stderr: collector() }), code));
}

test('the Stop hook never blocks twice', () => {
  assert.equal(main(['--hook'], { stdin: () => '{"stop_hook_active": true}', run: statusRun('src/a.js'), stderr: collector() }), 0);
});
