import { isTable } from './catalog.js';
import { readGame } from './game.js';
import { mergeDaily } from './game-daily.js';
import { better } from './sign-match.js';

export const BACKUP_KIND = 'on-thi-bang-lai';
const VERSION = 1;

/** A key a backup carries: progress the page knows, not the ad choice (that browser's own) nor the exam being taken. */
const carried = (key) => /^lms:(pins|theme)$/.test(key) || /^lms:[\w-]+:(history|drill|sim|study|pick|gearbox|game)$/.test(key);
const list = (value) => (Array.isArray(value) ? value : []);
const table = (value) => (isTable(value) ? value : {});
const num = Number.isFinite;
const text = (value) => typeof value === 'string';

const ATTEMPT = (h) => isTable(h) && num(h.startedAt) && num(h.at) && Number.isInteger(h.correct) && Number.isInteger(h.total) && h.total > 0 && typeof h.passed === 'boolean' && text(h.rule);
const DRILL = (d) => isTable(d) && num(d.id) && num(d.chosen) && num(d.at);

/** A value from a file, kept only in the shape the page writes itself: odd items are dropped, an odd value becomes null. */
function clean(key, value) {
  if (key.endsWith(':history')) return list(value).filter(ATTEMPT);
  if (key.endsWith(':drill')) return list(value).filter(DRILL);
  if (key === 'lms:pins') return list(value).filter(text);
  if (key.endsWith(':study')) return Object.fromEntries(Object.entries(table(value)).filter(([, id]) => num(id)));
  if (key.endsWith(':game')) return readGame(value);
  if (key.endsWith(':sim')) {
    const sim = table(value);
    return { seen: list(sim.seen).filter(Number.isInteger), rehearsal: isTable(sim.rehearsal) && num(sim.rehearsal.at) && num(sim.rehearsal.score) && typeof sim.rehearsal.pass === 'boolean' ? sim.rehearsal : null, checks: Object.fromEntries(Object.entries(table(sim.checks)).filter(([, on]) => typeof on === 'boolean')) };
  }
  return text(value) ? value : null;
}

/** Sao lưu: the progress among `entries` (key → value), stamped with `at`. */
export function makeBackup(entries, at) {
  return { kind: BACKUP_KIND, version: VERSION, at, data: Object.fromEntries(Object.entries(entries).filter(([key]) => carried(key))) };
}

/** The data of a backup file's text, or null when the text is not one. */
export function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  const ok = isTable(file) && file.kind === BACKUP_KIND && file.version === VERSION && isTable(file.data) && Object.keys(file.data).every(carried);
  return ok ? Object.fromEntries(Object.entries(file.data).map(([key, value]) => [key, clean(key, value)]).filter(([, value]) => value !== null)) : null;
}

/** The items of `incoming` whose `id()` is not among `current`'s, after `current`'s. */
function union(current, incoming, id) {
  const have = new Set(list(current).map(id));
  return [...list(current), ...list(incoming).filter((item) => !have.has(id(item)))];
}

/** Per key of `a` and `b`, `pick(a[key], b[key])`; a key on one side only is kept as is. */
function byKey(a, b, pick) {
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) => [key, key in a && key in b ? pick(a[key], b[key]) : a[key] ?? b[key]]));
}

/** Trò chơi: every Kỷ lục and the right-answer total take the higher, cleared maps and Gara's seen items gather, Thử thách keeps the later day and the longer streak; the choices here stay, the file's fill a Gara kind chosen nowhere here. */
function mergeGame(cur, inc) {
  const [here, there] = [readGame(cur), readGame(inc)];
  if (cur === undefined) return there;
  const signs = byKey(here.signs?.best ?? {}, there.signs?.best ?? {}, (a, b) => (better(b, a) ? b : a));
  const daily = mergeDaily(here.daily, there.daily);
  const rides = [here.ride, there.ride].filter(Boolean).map((ride) => ride.best);
  const seen = union(here.unlocks?.seen, there.unlocks?.seen, (id) => id);
  return {
    ...here, best: Math.max(here.best, there.best), right: Math.max(here.right, there.right),
    maps: byKey(here.maps, there.maps, (a, b) => ({ best: Math.max(a.best, b.best), cleared: a.cleared || b.cleared })),
    ...(daily && { daily }), ...(Object.keys(signs).length && { signs: { best: signs } }), ...(rides.length && { ride: { best: Math.max(...rides) } }),
    ...((here.unlocks || there.unlocks) && { unlocks: { ...there.unlocks, ...here.unlocks, seen } }),
  };
}

const RULES = [
  [/:game$/, mergeGame],
  [/:history$/, (cur, inc) => union(cur, inc, (h) => h.startedAt).sort((a, b) => b.at - a.at)],
  [/:drill$/, (cur, inc) => union(cur, inc, (d) => `${d.id}@${d.at}`).sort((a, b) => a.at - b.at)],
  [/^lms:pins$/, (cur, inc) => union(cur, inc, (id) => id)],
  [/:sim$/, (cur, inc) => {
    const [here, there] = [table(cur), table(inc)];
    return { seen: union(here.seen, there.seen, (no) => no), rehearsal: (there.rehearsal?.at ?? -1) > (here.rehearsal?.at ?? -1) ? there.rehearsal : here.rehearsal ?? null, checks: { ...table(there.checks), ...table(here.checks) } };
  }],
  [/:study$/, (cur, inc) => ({ ...table(inc), ...table(cur) })],
];

/** Khôi phục: `incoming` gathered into `current` without overwriting; how many attempts and drills it added, and how many classes' game data it carried. */
export function mergeBackup(current, incoming) {
  const data = Object.fromEntries(Object.entries(incoming).map(([key, value]) => {
    const rule = RULES.find(([pattern]) => pattern.test(key));
    return [key, rule ? rule[1](current[key], value) : current[key] ?? value];
  }));
  const added = (suffix) => Object.keys(incoming).filter((key) => key.endsWith(suffix)).reduce((sum, key) => sum + data[key].length - list(current[key]).length, 0);
  return { data, attempts: added(':history'), drills: added(':drill'), games: Object.keys(incoming).filter((key) => key.endsWith(':game')).length };
}

/** What a backup holds: attempts, drills, the classes with game data, and how many classes have any of them. */
export function backupSummary(data) {
  const count = (suffix) => Object.entries(data).filter(([key]) => key.endsWith(suffix)).map(([key, value]) => [key.split(':')[1], list(value).length]);
  const games = Object.keys(data).filter((key) => key.endsWith(':game')).map((key) => [key.split(':')[1], 1]);
  const rows = [...count(':history'), ...count(':drill'), ...games];
  const sum = (part) => part.reduce((total, [, n]) => total + n, 0);
  return { attempts: sum(count(':history')), drills: sum(count(':drill')), games: games.length, classes: new Set(rows.filter(([, n]) => n).map(([id]) => id)).size };
}
