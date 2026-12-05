/** Tin tức: what the news server sent, checked and grouped for the page. */
const VN_OFFSET = 7 * 3600 * 1000;
const vn = (ms) => new Date(ms + VN_OFFSET).toISOString();
const isHttps = (url) => typeof url === 'string' && url.startsWith('https://');

function wellFormed(item, names) {
  return item && typeof item.title === 'string' && item.title && isHttps(item.link) && names.has(item.source)
    && Number.isFinite(item.published) && typeof item.summary === 'string' && (item.image === null || isHttps(item.image));
}

/** `{ names, groups }`: one chip per source name with news, in the server's order, and Hôm nay / Hôm qua, or Tin mới nhất when the server fell back to the newest three; `null` when every source failed. */
export function newsGroups(payload, now) {
  const sources = Array.isArray(payload?.sources) ? payload.sources : [];
  if (sources.length && sources.every((s) => !s.ok)) return null;
  const names = new Map(sources.map((s) => [s.id, s.name]));
  const items = (Array.isArray(payload?.items) ? payload.items : []).filter((i) => wellFormed(i, names)).map((i) => {
    const at = vn(i.published);
    return { ...i, name: names.get(i.source), day: at.slice(0, 10), time: payload.latest ? `${at.slice(8, 10)}/${at.slice(5, 7)}/${at.slice(0, 4)} ${at.slice(11, 16)}` : at.slice(11, 16) };
  });
  const today = vn(now).slice(0, 10);
  const groups = payload?.latest
    ? [{ title: 'Tin mới nhất', latest: true, items }]
    : [{ title: 'Hôm nay', items: items.filter((i) => i.day === today) }, { title: 'Hôm qua', items: items.filter((i) => i.day !== today) }];
  return { names: [...new Set(sources.map((s) => s.name))].filter((name) => items.some((i) => i.name === name)), groups: groups.filter((g) => g.items.length) };
}
