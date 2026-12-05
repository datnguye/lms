/** Bản đồ of Chạy Bằng Lái: each map is a place on the road with the questions of one chapter (matched by the chapter's short name), Hành trình has them all, Cao tốc đêm the critical ones. */

export const JOURNEY = 'pho-co';
export const CLEAR_RIGHT = 20;
const CLEAR_SHARE = 0.8;
export const NIGHT_AFTER = 3;

export const MAPS = [
  { id: JOURNEY, name: 'Phố cổ', topic: 'Hành trình: mọi chương' },
  { id: 'nga-tu', name: 'Ngã tư thành phố', topic: 'Quy tắc giao thông', chapter: /quy tắc/i },
  { id: 'lang-que', name: 'Làng quê', topic: 'Văn hóa, đạo đức', chapter: /văn hóa/i },
  { id: 'deo-nui', name: 'Đèo núi', topic: 'Kỹ thuật lái', chapter: /kỹ thuật/i },
  { id: 'gara', name: 'Gara sửa xe', topic: 'Cấu tạo, sửa chữa', chapter: /cấu tạo/i },
  { id: 'dai-lo', name: 'Đại lộ biển báo', topic: 'Biển báo', chapter: /biển báo|báo hiệu/i },
  { id: 'san-tap', name: 'Sân tập', topic: 'Thế sa hình', chapter: /sa hình/i },
  { id: 'cao-toc', name: 'Cao tốc đêm', topic: 'Câu điểm liệt', critical: true },
];

const chaptersOf = (map, chapters) => (map.chapter ? chapters.filter((c) => map.chapter.test(c.short)).map((c) => c.id) : chapters.map((c) => c.id));

function questionsOn(map, chapters, questions) {
  if (map.critical) return questions.filter((q) => q.critical);
  return questions.filter((q) => chapters.includes(q.chapter));
}

/** Câu phải đúng trong một lượt để qua bản đồ: 20, or 80% of a smaller map. */
export const clearTarget = (count) => Math.min(CLEAR_RIGHT, Math.ceil(count * CLEAR_SHARE));

/** The maps a module can play, in catalogue order, each with its chapter ids, its question count and the right answers that clear it; a map without questions is left out. */
export function mapsOf({ chapters, questions }) {
  return MAPS.map((map) => {
    const ids = chaptersOf(map, chapters);
    const count = questionsOn(map, ids, questions).length;
    return { id: map.id, name: map.name, topic: map.topic, chapters: ids, critical: Boolean(map.critical), count, target: clearTarget(count) };
  }).filter((map) => map.count);
}

/** The map `id` of a module, null when it has none (a stale link). */
export const findMap = (module, id) => mapsOf(module).find((map) => map.id === id) ?? null;

/** The questions a run on `map` draws from; give them to `startRun`. */
export const mapQuestions = (module, map) => questionsOn(map, map.chapters, module.questions);

/** Cao tốc đêm opens once NIGHT_AFTER other maps are cleared (its questions also ride in their chapters and in Hành trình); every other map is open. */
export function isOpen(map, record) {
  if (!map.critical) return true;
  return Object.entries(record).filter(([id, entry]) => id !== map.id && entry.cleared).length >= NIGHT_AFTER;
}

/** `lms:<id>:game` › `maps` after a finished run on `map`: the best score kept, cleared once the run had `target` right answers. */
export function recordMapRun(record, map, { score, right }) {
  const was = record[map.id] ?? { best: 0, cleared: false };
  return { ...record, [map.id]: { best: Math.max(was.best, score), cleared: was.cleared || right >= map.target } };
}

/** Read a stored `maps` value, dropping anything malformed. */
export function readMaps(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const ids = new Set(MAPS.map((map) => map.id));
  return Object.fromEntries(Object.entries(value)
    .filter(([id, entry]) => ids.has(id) && Number.isFinite(entry?.best) && typeof entry?.cleared === 'boolean')
    .map(([id, { best, cleared }]) => [id, { best, cleared }]));
}
