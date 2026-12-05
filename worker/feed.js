import { ENTITIES } from './entities.js';

const HOUR = 3600 * 1000;
const VN_OFFSET = 7 * HOUR;
const SUMMARY = 200;
const LATEST = 3;

const MAX_CODE_POINT = 0x10FFFF;
const codePoint = (whole, n) => (n <= MAX_CODE_POINT ? String.fromCodePoint(n) : whole);
const decode = (text) => text
  .replace(/&#x([0-9a-f]+);/gi, (whole, hex) => codePoint(whole, Number.parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (whole, dec) => codePoint(whole, Number(dec)))
  .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name] ?? whole);
const unwrap = (text) => text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
const plain = (text) => decode(unwrap(text)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '';
const attr = (xml, element, name) => xml.match(new RegExp(`<${element}\\b[^>]*\\b${name}="([^"]*)"`))?.[1] ?? '';
const safe = (url) => (/^https:\/\//.test(url) ? url : null);

function shorten(text) {
  if (text.length <= SUMMARY) return text;
  const cut = text.slice(0, SUMMARY);
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd()}…`;
}

const US_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):(\d{2}) ([AP]M)$/;
const VN_DATE = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/;

/** Milliseconds since epoch; dates without a zone are Vietnam time. */
function readDate(text) {
  const us = text.match(US_DATE);
  if (us) {
    const [, month, day, year, hour, minute, second, half] = us;
    const h = (Number(hour) % 12) + (half === 'PM' ? 12 : 0);
    return Date.UTC(Number(year), Number(month) - 1, Number(day), h, Number(minute), Number(second)) - VN_OFFSET;
  }
  const vn = text.match(VN_DATE);
  if (vn) {
    const [, day, month, year, hour, minute] = vn;
    return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)) - VN_OFFSET;
  }
  return Date.parse(text);
}

function item({ title, link, image, summary, date }) {
  const published = readDate(plain(date));
  const clean = { title: plain(title), link: safe(plain(link)), image: safe(decode(image)), summary: shorten(plain(summary)), published };
  return clean.title && clean.link && Number.isFinite(published) ? clean : null;
}

const firstImage = (html) => attr(unwrap(html), 'img', 'src');

const READERS = {
  rss: (xml) => [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].map(([, x]) => ({
    title: tag(x, 'title'), link: tag(x, 'link'), date: tag(x, 'pubDate'), summary: tag(x, 'description'),
    image: attr(x, 'enclosure', 'url') || firstImage(decode(tag(x, 'description'))),
  })),
  'csgt-list': (html) => html.split('lists-categories-item-avatar').slice(1).map((x) => ({
    title: tag(tag(x, 'h2'), 'a'), link: attr(x, 'a', 'href'), date: x.match(VN_DATE.source.slice(1))?.[0] ?? '', summary: tag(x.split('lists-categories-item-info-desc')[1] ?? '', 'p'),
    image: attr(x, 'img', 'src'),
  })),
};

/** The items of one source's text: title, https link, https picture or null, a summary of at most 200 characters, and the time. */
export function parseSource(text, kind) {
  return READERS[kind](text).map(item).filter(Boolean);
}

/** True when the title or summary holds a keyword; case is ignored, accents are not (học lái is not học lại). */
export function matches({ title, summary }, keywords) {
  const text = `${title} ${summary}`.normalize('NFC').toLowerCase();
  return keywords.some((word) => text.includes(word.normalize('NFC').toLowerCase()));
}

/** The calendar day of `ms` in Vietnam, YYYY-MM-DD. */
export const vnDay = (ms) => new Date(ms + VN_OFFSET).toISOString().slice(0, 10);

/** Today's and yesterday's items in Vietnam, newest first, each link once; with none, the three newest, marked `latest`. */
export function pick(items, now) {
  const days = [vnDay(now), vnDay(now - 24 * HOUR)];
  const newest = [...items].sort((a, b) => b.published - a.published).filter((item, i, all) => all.findIndex((other) => other.link === item.link) === i);
  const recent = newest.filter((i) => days.includes(vnDay(i.published)));
  return recent.length ? { latest: false, items: recent } : { latest: true, items: newest.slice(0, LATEST) };
}
