import { isTable } from './catalog.js';
import { readMaps } from './game-maps.js';

/** Gara as pure functions: the bikes, outfits and trails the goat can use, what opens each one, and the learner's choice kept valid. */

export const KINDS = ['bike', 'outfit', 'trail'];

/** Every item; `rule` is null for the one each kind starts with, else `{ stat, at }`: open once the stat reaches `at`. */
export const UNLOCKS = [
  { id: 'xe-so', kind: 'bike', name: 'Xe số', rule: null },
  { id: 'xe-ga', kind: 'bike', name: 'Xe ga', rule: { stat: 'totalRight', at: 50 } },
  { id: 'xe-dien', kind: 'bike', name: 'Xe điện', rule: { stat: 'dailyStreak', at: 3 } },
  { id: 'xe-co', kind: 'bike', name: 'Xe máy cổ', rule: { stat: 'mapsCleared', at: 2 } },
  { id: 'xe-cao', kind: 'bike', name: 'Xe địa hình', rule: { stat: 'totalRight', at: 300 } },
  { id: 'mo-to', kind: 'bike', name: 'Mô tô phân khối lớn', rule: { stat: 'bestScore', at: 20000 } },
  { id: 'mu-do', kind: 'outfit', name: 'Mũ bảo hiểm đỏ', rule: null },
  { id: 'mu-vang', kind: 'outfit', name: 'Mũ bảo hiểm vàng', rule: { stat: 'totalRight', at: 20 } },
  { id: 'mu-xanh', kind: 'outfit', name: 'Mũ bảo hiểm xanh', rule: { stat: 'bestScore', at: 10000 } },
  { id: 'ao-mua', kind: 'outfit', name: 'Áo mưa', rule: { stat: 'dailyStreak', at: 2 } },
  { id: 'kinh-ram', kind: 'outfit', name: 'Kính râm', rule: { stat: 'mapsCleared', at: 1 } },
  { id: 'khan', kind: 'outfit', name: 'Khăn quàng', rule: { stat: 'totalRight', at: 150 } },
  { id: 'mu-ca-ham', kind: 'outfit', name: 'Mũ cả hàm', rule: { stat: 'bestScore', at: 30000 } },
  { id: 'khong', kind: 'trail', name: 'Không vệt', rule: null },
  { id: 'vet-khoi', kind: 'trail', name: 'Vệt khói', rule: { stat: 'totalRight', at: 100 } },
  { id: 'vet-sao', kind: 'trail', name: 'Vệt sao', rule: { stat: 'dailyStreak', at: 7 } },
  { id: 'cau-vong', kind: 'trail', name: 'Vệt cầu vồng', rule: { stat: 'mapsCleared', at: 5 } },
];

const byId = new Map(UNLOCKS.map((item) => [item.id, item]));
export const itemOf = (id) => byId.get(id) ?? null;

/** Đang dùng when nothing valid is saved: the first item of each kind. */
export const DEFAULTS = Object.fromEntries(KINDS.map((kind) => [kind, UNLOCKS.find((item) => item.kind === kind).id]));

const count = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** The stats the rules read, from anything: a non-negative whole number each; `mapsCleared` counts distinct map ids. */
export function cleanStats(stats) {
  const ok = isTable(stats) ? stats : {};
  const maps = Array.isArray(ok.mapsCleared) ? new Set(ok.mapsCleared.filter((id) => typeof id === 'string')).size : 0;
  return { totalRight: count(ok.totalRight), bestScore: count(ok.bestScore), dailyStreak: count(ok.dailyStreak), mapsCleared: maps };
}

/** The stats from the saved `lms:<id>:game` object: `right` (right answers over all runs), `best`, `daily.longest`, the maps cleared in `maps`. */
export function gameStats(game) {
  const ok = isTable(game) ? game : {};
  const cleared = Object.entries(readMaps(ok.maps)).filter(([, entry]) => entry.cleared).map(([id]) => id);
  return cleanStats({ totalRight: ok.right, bestScore: ok.best, dailyStreak: isTable(ok.daily) ? ok.daily.longest : 0, mapsCleared: cleared });
}

/** How much more of the rule's stat (from `gameStats`) the item needs; 0 once open. */
export function remaining(item, stats) {
  return item.rule ? Math.max(0, item.rule.at - stats[item.rule.stat]) : 0;
}

/** The ids open for these stats, in catalogue order. */
export const unlocked = (stats) => UNLOCKS.filter((item) => !remaining(item, stats)).map((item) => item.id);

/** Mới: items open now that are neither in `seen` (ids already shown) nor where every learner starts. */
export function newlyUnlocked(stats, seen) {
  const known = new Set(Array.isArray(seen) ? seen : []);
  return unlocked(stats).filter((id) => itemOf(id).rule && !known.has(id));
}

/** Đang dùng: the saved choice with each kind kept only when it names an open item of that kind, else the default. */
export function selection(saved, stats) {
  const ok = isTable(saved) ? saved : {};
  const open = new Set(unlocked(stats));
  return Object.fromEntries(KINDS.map((kind) => [kind, open.has(ok[kind]) && itemOf(ok[kind]).kind === kind ? ok[kind] : DEFAULTS[kind]]));
}

/** Chọn: put item `id` in its kind's place; an unknown or locked id changes nothing. */
export function pick(saved, id, stats) {
  const current = selection(saved, stats);
  const item = itemOf(id);
  return item && !remaining(item, stats) ? { ...current, [item.kind]: id } : current;
}

const RULE_TEXT = {
  totalRight: (n) => `Trả lời đúng ${n} câu trong trò chơi`,
  bestScore: (n) => `Đạt kỷ lục ${n.toLocaleString('vi-VN')} điểm ở Chạy Bằng Lái`,
  dailyStreak: (n) => `Làm Thử thách hằng ngày ${n} ngày liền`,
  mapsCleared: (n) => `Về đích ${n} bản đồ`,
};
const LEFT_TEXT = {
  totalRight: (n) => `còn ${n} câu`,
  bestScore: (n) => `còn ${n.toLocaleString('vi-VN')} điểm`,
  dailyStreak: (n) => `còn ${n} ngày`,
  mapsCleared: (n) => `còn ${n} bản đồ`,
};

/** Cách mở khóa, in words; with `stats`, what is left (`Trả lời đúng 50 câu trong trò chơi, còn 12 câu`). Empty for a starting item. */
export function ruleText(item, stats) {
  if (!item.rule) return '';
  const { stat, at } = item.rule;
  const left = stats ? remaining(item, stats) : 0;
  return left ? `${RULE_TEXT[stat](at)}, ${LEFT_TEXT[stat](left)}` : RULE_TEXT[stat](at);
}
