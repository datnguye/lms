import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { editProblems, filesUnder, main, proposalProblems, repoProblems, retiredTerms, syntaxProblems, termProblems } from '../../.claude/hooks/check.mjs';
import { collector, completed, fakeRun, makeRepo, write } from '../helpers.mjs';

const RETIRED = '## Retired terms\n\n| Retired term | Use instead |\n|---|---|\n| Crew | Team |\n| | |\n';
const SYNTAX_FAILS = [[[process.execPath, '--check'], completed(1, '', 'SyntaxError: x\n')]];

test('syntaxProblems reports what node --check rejects', () => {
  assert.deepEqual(syntaxProblems(['a.js'], fakeRun(SYNTAX_FAILS)), ['SyntaxError: x']);
  assert.deepEqual(syntaxProblems(['a.js'], fakeRun()), []);
});

test('filesUnder skips missing folders and node_modules', () => {
  const root = makeRepo();
  fs.mkdirSync(path.join(root, 'tools/node_modules'), { recursive: true });
  write(root, 'tools/a.mjs', '');
  write(root, 'tools/node_modules/b.js', '');
  assert.deepEqual(filesUnder(root, ['tools', 'src'], /\.m?js$/), [path.join(root, 'tools/a.mjs')]);
});

for (const [name, bad] of [['20261128-a3f9-team-setup.md', 0], ['0001-team.md', 1], ['20261128-A3F9-x.md', 1], ['notes.txt', 0]]) {
  test(`proposalProblems: ${name}`, () => {
    const root = makeRepo();
    write(root, `docs/agentic/proposals/${name}`, 'x');
    assert.equal(proposalProblems(root).length, bad);
  });
}

test('retiredTerms', () => {
  assert.deepEqual(retiredTerms(`# O\n\n${RETIRED}`), ['Crew']);
  assert.deepEqual(retiredTerms('# no section'), []);
});

test('termProblems', () => {
  const root = makeRepo();
  write(root, 'docs/mockup/page.html', '<p>ok</p>\n<p>The crew is busy</p>\n');
  write(root, 'docs/mockup/logo.png', 'crew');
  assert.deepEqual(termProblems(root, ['Crew']), ['docs/mockup/page.html:2: retired term `crew`']);
  assert.deepEqual(termProblems(root, []), []);
});

test('repoProblems', () => {
  const root = makeRepo();
  write(root, 'docs/agentic/ontology.md', RETIRED);
  write(root, 'docs/mockup/page.html', 'crew');
  fs.mkdirSync(path.join(root, 'src'));
  write(root, 'src/a.js', '');
  assert.equal(repoProblems(root, fakeRun(SYNTAX_FAILS)).length, 2);
});

for (const [file, count] of [['src/a.js', 1], ['docs/agentic/proposals/bad.md', 1], ['README.md', 0]]) {
  test(`editProblems(${file})`, () => {
    const root = makeRepo();
    write(root, 'docs/agentic/proposals/bad.md', 'x');
    assert.equal(editProblems(file, root, fakeRun(SYNTAX_FAILS)).length, count);
  });
}

for (const [argv, replies, code] of [[['--hook'], SYNTAX_FAILS, 2], [['--hook'], [], 0], [[], SYNTAX_FAILS, 1], [[], [], 0]]) {
  test(`main ${argv.join(' ') || '(repo)'} → ${code}`, () => {
    const root = makeRepo();
    fs.mkdirSync(path.join(root, 'src'));
    write(root, 'src/a.js', '');
    const stdin = () => JSON.stringify({ tool_input: { file_path: 'src/a.js' } });
    assert.equal(main(argv, { stdin, run: fakeRun(replies), stderr: collector(), root }), code);
  });
}

test('main hook mode with no file', () => assert.equal(main(['--hook'], { stdin: () => '{}', run: fakeRun(), stderr: collector(), root: makeRepo() }), 0));
