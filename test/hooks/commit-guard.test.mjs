import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commitMessage, main, messageProblems, shellWords } from '../../.claude/hooks/commit-guard.mjs';
import { collector } from '../helpers.mjs';

const TRAILER = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';

for (const message of ['feat: add setup', 'fix(web): keep focus in the dialog', 'docs!: rename stages', `chore: init\n\n${TRAILER}`]) {
  test(`passes: ${message.split('\n')[0]}`, () => assert.deepEqual(messageProblems(message), []));
}

for (const [message, fragment] of [['', 'empty'], ['# only a comment', 'empty'], ['Added stuff', 'use `<type>'], ['feat: Add setup', 'use `<type>'], [`feat: ${'a'.repeat(70)}`, 'limit is 72'], ['feat: add setup\n\nmore words', 'one line only']]) {
  test(`fails with "${fragment}": ${message.slice(0, 20)}`, () => assert.ok(messageProblems(message).some((p) => p.includes(fragment))));
}

for (const [command, expected] of [
  ['git commit -m "feat: add x"', 'feat: add x'],
  ["git add . && git commit -m 'fix: y' -m 'Co-Authored-By: A <a@b.c>'", 'fix: y\n\nCo-Authored-By: A <a@b.c>'],
  ["git commit -m \"$(cat <<'EOF'\nfeat: z\nEOF\n)\"", 'feat: z'],
  ['git commit --message feat:\\ w', 'feat: w'],
  ['git commit -m "say \\"hi\\" \\n"', 'say "hi" \\n'],
  ['git commit --amend --no-edit', null],
  ['git status', null],
  ["echo 'unterminated", null],
]) {
  test(`commitMessage(${JSON.stringify(command)})`, () => assert.equal(commitMessage(command), expected));
}

test('shellWords keeps empty quotes and drops a trailing backslash', () => {
  assert.deepEqual(shellWords(`a '' b\\`), ['a', '', 'b']);
});

for (const [command, code] of [['git commit -m "feat: ok"', 0], ['git commit -m "bad"', 2], ['ls', 0]]) {
  test(`hook mode: ${command}`, () => {
    const stdin = () => JSON.stringify({ tool_input: { command } });
    assert.equal(main(['--hook'], { stdin, stderr: collector() }), code);
  });
}

test('hook mode with no command', () => assert.equal(main(['--hook'], { stdin: () => '{}', stderr: collector() }), 0));

for (const [text, code] of [['feat: ok\n', 0], ['bad\n', 1]]) {
  test(`commit-msg file: ${text.trim()}`, () => {
    const stderr = collector();
    assert.equal(main(['COMMIT_EDITMSG'], { readFile: () => text, stderr }), code);
    assert.equal(stderr.lines.length > 0, code > 0);
  });
}
