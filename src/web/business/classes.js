export const NO_CLASSES = { groups: [], classes: [] };
const OTHER = { id: 'other', name: 'Khác' };

export const isText = (value) => typeof value === 'string' && value !== '';
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const wordsOf = (text) => plain(text).split(/[\s,()]+/).filter(Boolean);

/** Why `classes.json` cannot be used, as sentences for the page; an empty list means well-formed. */
export function classProblems(data) {
  const { error, groups, classes } = data ?? {};
  if (error) return [error];
  const ok = Array.isArray(groups) && groups.every((g) => isText(g?.id) && isText(g.name)) && Array.isArray(classes)
    && classes.every((c) => [c?.id, c?.name, c?.covers].every(isText) && groups.some((g) => g.id === c.group) && Number.isInteger(c.age) && Array.isArray(c.old) && c.old.every(isText));
  return ok ? [] : ['cần groups có id, name và classes có id, name, group, covers, age, old'];
}

/** The catalogue: pinned classes first, then the ones being learnt, then by vehicle; a class is learnable when a module has its id, and a module outside the list is still shown. */
export function classGroups({ groups, classes }, modules, pins, learning) {
  const named = [...groups, OTHER];
  const cards = [
    ...classes.map((c) => ({ ...c, title: `Hạng ${c.name}`, module: modules.find((m) => m.id === c.id) ?? null })),
    ...modules.filter((m) => !classes.some((c) => c.id === m.id)).map((m) => ({ id: m.id, title: m.short, group: OTHER.id, covers: m.summary, age: null, old: [], module: m })),
  ].map((card) => ({ ...card, vehicle: named.find((g) => g.id === card.group).name }));
  return [
    { id: 'pinned', name: 'Đã ghim', cards: cards.filter((c) => pins.includes(c.id)) },
    { id: 'learning', name: 'Đang học', cards: cards.filter((c) => learning.includes(c.id) && !pins.includes(c.id)) },
    ...named.map((g) => ({ ...g, cards: cards.filter((c) => c.group === g.id && !pins.includes(c.id) && !learning.includes(c.id)) })),
  ].filter((g) => g.cards.length);
}

/** The cards a search keeps, and the one Enter opens: the class named exactly, else the first learnable. A single word that starts a class name searches names only, old names included. */
export function findClasses(cards, query) {
  const words = wordsOf(plain(query).trim().replace(/^((giay phep lai xe|gplx|bang( lai( xe)?)?|hang|xe(?=\s+(hang\s+)?[a-e]\d?e?$))\b\s*)+/, ''));
  const byName = words.length === 1 && cards.some((c) => c.id.startsWith(words[0]));
  const named = (c) => c.id.startsWith(words[0]) || c.old.some((name) => plain(name) === words[0]);
  const told = (c) => {
    const have = wordsOf([c.title, c.covers, c.vehicle, c.keywords, ...c.old].join(' '));
    return words.every((word) => have.some((w) => w.startsWith(word)));
  };
  const found = cards.filter(byName ? named : told);
  const open = words.length ? found.find((c) => words.includes(c.id)) ?? found.find((c) => c.module) ?? found[0] : null;
  return { ids: found.map((c) => c.id), open: open?.id ?? null };
}
