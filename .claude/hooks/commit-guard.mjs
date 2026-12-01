#!/usr/bin/env node
/** One-line conventional commit subjects: a PreToolUse hook (--hook) or a git commit-msg hook (<file>). */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readHookInput } from './hook-input.mjs';

const SUBJECT = /^(feat|fix|docs|test|chore|refactor|perf|build|ci)(\([a-z0-9-]+\))?!?: [a-z0-9`]/;
const TRAILER = /^Co-Authored-By: .+ <.+>$/;
const MAX_SUBJECT = 72;
const HEREDOC = /^\$\(cat <<'?(\w+)'?\n([\s\S]*?)\n\1\n?\)$/;

export function messageProblems(message) {
  const lines = message.trim().split('\n').filter((line) => !line.startsWith('#'));
  if (!lines.length || !lines[0]) return ['commit message is empty'];
  const [subject, ...rest] = lines;
  const problems = [];
  if (!SUBJECT.test(subject)) problems.push(`\`${subject}\`: use \`<type>(<scope>): <lower-case summary>\``);
  if (subject.length > MAX_SUBJECT) problems.push(`subject is ${subject.length} characters, the limit is ${MAX_SUBJECT}`);
  if (rest.some((line) => line.trim() && !TRAILER.test(line))) problems.push('one line only: a Co-Authored-By trailer is the only extra line allowed');
  return problems;
}

export function unwrap(message) {
  const match = HEREDOC.exec(message.trim());
  return match ? match[2] : message;
}

/** Split a shell command into words the way a POSIX shell quotes them; null on an unclosed quote. */
export function shellWords(command) {
  const words = [];
  let word = null;
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      else word += c;
    } else if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && '\\"$`\n'.includes(command[i + 1])) word += command[++i];
      else word += c;
    } else if (/\s/.test(c)) {
      if (word !== null) words.push(word);
      word = null;
    } else {
      word ??= '';
      if (c === "'" || c === '"') quote = c;
      else if (c === '\\') word += command[++i] ?? '';
      else word += c;
    }
  }
  if (quote) return null;
  if (word !== null) words.push(word);
  return words;
}

/** The -m message of a `git commit` command, or null when it is not one or has none. */
export function commitMessage(command) {
  const words = shellWords(command);
  if (!words || !words.some((w, i) => w === 'git' && words[i + 1] === 'commit')) return null;
  const parts = words.slice(0, -1).flatMap((w, i) => (w === '-m' || w === '--message' ? [words[i + 1]] : []));
  return parts.length ? parts.map(unwrap).join('\n\n') : null;
}

/** 0 when fine; 2 blocks the hook, 1 rejects the commit-msg file. */
export function main(argv, { stdin, readFile, stderr }) {
  const hook = argv.includes('--hook');
  const message = hook ? commitMessage(readHookInput(stdin()).tool_input?.command ?? '') : readFile(argv[0]);
  const problems = message === null ? [] : messageProblems(message);
  problems.forEach((p) => stderr(p));
  if (!problems.length) return 0;
  return hook ? 2 : 1;
}

/* node:coverage disable */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2), { stdin: () => fs.readFileSync(0, 'utf8'), readFile: (f) => fs.readFileSync(f, 'utf8'), stderr: console.error });
}
/* node:coverage enable */
