import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const completed = (status = 0, stdout = '', stderr = '') => ({ status, stdout, stderr });

/** A spawnSync stand-in that answers by command prefix and records every call. */
export function fakeRun(replies = []) {
  const calls = [];
  const run = (cmd, args) => {
    const call = [cmd, ...args];
    calls.push(call);
    const hit = replies.find(([prefix]) => prefix.every((word, i) => call[i] === word));
    return hit ? hit[1] : completed();
  };
  return Object.assign(run, { calls });
}

export function collector() {
  const lines = [];
  return Object.assign((line) => lines.push(line), { lines });
}

export function makeRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lms-test-'));
  fs.mkdirSync(path.join(root, 'docs/agentic/proposals'), { recursive: true });
  fs.mkdirSync(path.join(root, 'docs/mockup'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/agentic/proposals/0000-template.md'), '# template\n');
  fs.writeFileSync(path.join(root, 'docs/agentic/ontology.md'), '# Ontology\n\n## Retired terms\n\n| Retired | Use |\n|---|---|\n');
  return root;
}

export const write = (root, rel, text) => fs.writeFileSync(path.join(root, rel), text);

/** A reproducible Math.random stand-in (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A Web Storage stand-in backed by a Map. */
export function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), get length() { return map.size; }, key: (i) => [...map.keys()][i] ?? null };
}

/** A fetch stand-in serving a { url: body | status } table; a string body is returned raw so tests can serve broken JSON. */
export function fakeFetch(table) {
  return async (url) => {
    if (!(url in table)) return { ok: false, status: 404 };
    const body = table[url];
    if (typeof body === 'number') return { ok: false, status: body };
    return { ok: true, status: 200, json: async () => (typeof body === 'string' ? JSON.parse(body) : body) };
  };
}

/** The lms-data checkout (LMS_DATA, default ../lms-data beside this repo): its path, module ids, and JSON files. */
export const DATA = path.resolve(import.meta.dirname, '..', process.env.LMS_DATA ?? '../lms-data');
export const readData = (...parts) => JSON.parse(fs.readFileSync(path.join(DATA, ...parts), 'utf8'));
export const dataIds = fs.existsSync(path.join(DATA, 'index.json')) ? readData('index.json') : [];

/** The real module `b` with its course, as the catalog builds it; null without an lms-data checkout. */
export function realSimModule() {
  if (!dataIds.includes('b')) return null;
  const module = readData('b', 'module.json');
  return { ...module, id: 'b', questions: readData('b', 'questions.json'), course: readData('b', module.simulator.course) };
}

const readFixture = (name) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8'));

/** A small module with a simulator, built fresh on every call, so the unit tests never need lms-data: the sample course's geometry and rules (trimmed) with a short auto-driven run that uses every kind of step. */
export function fixtureSimModule() {
  return { ...readFixture('sim-module.json'), id: 'fx', questions: [{ id: 1, chapter: 1, text: 'a', options: ['x', 'y'], answer: 1, critical: false, image: null }], course: readFixture('sim-course.json') };
}
