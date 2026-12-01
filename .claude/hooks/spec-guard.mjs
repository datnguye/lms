#!/usr/bin/env node
/** A src/ change must come with a contract change and a test change: a Stop hook (--hook) or a CLI (--base <ref>). */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readHookInput } from './hook-input.mjs';

const CONTRACT = ['docs/agentic/spec.md', 'docs/agentic/ontology.md', 'docs/agentic/decisions/', 'docs/agentic/proposals/'];

export function gitLines(args, run) {
  const result = run('git', args);
  return result.status === 0 ? result.stdout.split('\n').filter(Boolean) : [];
}

/** Every path changed in the working tree, plus every path changed since `base` when given. */
export function changedFiles(base, run) {
  const files = new Set(gitLines(['status', '--porcelain', '--untracked-files=all'], run).map((line) => line.slice(3).split(' -> ').at(-1)));
  if (base) {
    const fork = gitLines(['merge-base', base, 'HEAD'], run);
    gitLines(['diff', '--name-only', ...fork.slice(0, 1)], run).forEach((f) => files.add(f));
  }
  return files;
}

export function problems(files) {
  const all = [...files];
  if (!all.some((f) => f.startsWith('src/'))) return [];
  const missing = [];
  if (!all.some((f) => CONTRACT.some((c) => f.startsWith(c)))) missing.push('src/ changed with no contract change (spec, ontology, decisions or proposals): run /spec');
  if (!all.some((f) => f.startsWith('test/'))) missing.push('src/ changed with no test change under test/');
  return missing;
}

/** 0 when specified and tested; 2 blocks the Stop hook once, 1 fails the CLI. */
export function main(argv, { stdin, run, stderr }) {
  const hook = argv.includes('--hook');
  if (hook && readHookInput(stdin()).stop_hook_active) return 0;
  const at = argv.indexOf('--base');
  const found = problems(changedFiles(at >= 0 ? argv[at + 1] : null, run));
  found.forEach((p) => stderr(p));
  if (!found.length) return 0;
  return hook ? 2 : 1;
}

/* node:coverage disable */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });
  process.exitCode = main(process.argv.slice(2), { stdin: () => fs.readFileSync(0, 'utf8'), run, stderr: console.error });
}
/* node:coverage enable */
