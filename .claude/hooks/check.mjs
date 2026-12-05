#!/usr/bin/env node
/** Repo checks (syntax, proposal names, retired terms): a PostToolUse hook (--hook) on one file, or a CLI on the repo. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readHookInput } from './hook-input.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PROPOSAL_NAME = /^(0000-template|\d{8}-[0-9a-f]{4}-[a-z0-9-]+)\.md$/;
const SCRIPT_DIRS = ['src', 'test', 'docs/mockup/tools', '.claude', '.github/scripts'];
const SCRIPT = /\.(m?js|cjs)$/;
const TERM_SCAN = ['src', 'docs/mockup'];
const TEXT = /\.(m?js|html|css|md)$/;

export function filesUnder(root, dirs, pattern) {
  return dirs.flatMap((dir) => {
    const full = path.join(root, dir);
    if (!fs.existsSync(full)) return [];
    return fs.readdirSync(full, { recursive: true }).filter((name) => pattern.test(name) && !name.split(path.sep).includes('node_modules')).sort().map((name) => path.join(full, name));
  });
}

export function syntaxProblems(files, run) {
  return files.flatMap((file) => {
    const result = run(process.execPath, ['--check', file]);
    return result.status === 0 ? [] : [result.stderr.trim()];
  });
}

export function proposalProblems(root) {
  return fs.readdirSync(path.join(root, 'docs/agentic/proposals')).filter((name) => name.endsWith('.md') && !PROPOSAL_NAME.test(name)).sort()
    .map((name) => `docs/agentic/proposals/${name}: name it <YYYYMMDD>-<4 hex>-<slug>.md`);
}

/** The first column of the ontology's Retired terms table. */
export function retiredTerms(ontology) {
  const section = ontology.split('## Retired terms')[1] ?? '';
  return section.split('\n').filter((line) => line.startsWith('|')).slice(2).map((row) => row.split('|')[1].trim()).filter(Boolean);
}

export function termProblems(root, terms) {
  if (!terms.length) return [];
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`\\b(${escaped.join('|')})\\b`, 'i');
  return filesUnder(root, TERM_SCAN, TEXT).flatMap((file) => fs.readFileSync(file, 'utf8').split('\n').flatMap((line, i) => {
    const match = pattern.exec(line);
    return match ? [`${path.relative(root, file)}:${i + 1}: retired term \`${match[0]}\``] : [];
  }));
}

export function repoProblems(root, run) {
  const terms = retiredTerms(fs.readFileSync(path.join(root, 'docs/agentic/ontology.md'), 'utf8'));
  return [...syntaxProblems(filesUnder(root, SCRIPT_DIRS, SCRIPT), run), ...proposalProblems(root), ...termProblems(root, terms)];
}

export function editProblems(file, root, run) {
  const found = SCRIPT.test(file) ? syntaxProblems([file], run) : [];
  return path.basename(path.dirname(file)) === 'proposals' ? [...found, ...proposalProblems(root)] : found;
}

/** 0 when clean; 2 for the hook (Claude Code shows the message), 1 for the CLI. */
export function main(argv, { stdin, run, stderr, root = ROOT }) {
  const hook = argv.includes('--hook');
  const found = hook ? editProblems(readHookInput(stdin()).tool_input?.file_path ?? '', root, run) : repoProblems(root, run);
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
