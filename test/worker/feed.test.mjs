import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matches, parseSource, pick, vnDay } from '../../worker/feed.js';
import { BROKEN, CSGT_LIST, ENCLOSURE, ENTITIES, ESCAPED, PLAIN_DATE } from '../fixtures/feeds/samples.mjs';

const NOW = Date.parse('2026-12-05T10:00:00+07:00');
const KEYWORDS = ['bằng lái', 'gplx', 'sát hạch', 'học lái'];
const titles = (items) => items.map((i) => i.title);

test('an RSS item gives its title, link, picture, short summary and time', () => {
  assert.deepEqual(parseSource(ENCLOSURE, 'rss')[0], { title: 'Thi sát hạch bằng lái có ảnh trong enclosure', link: 'https://bao.example/tin-1.html', image: 'https://anh.example/1.jpg?w=1200&h=0', summary: 'Câu mô tả thứ nhất của tin.', published: Date.parse('2026-12-05T08:56:55+07:00') });
});

test('a date with no zone is read as Vietnam time', () => {
  assert.equal(parseSource(PLAIN_DATE, 'rss')[0].published, Date.parse('2026-12-04T23:28:00+07:00'));
  assert.equal(parseSource(PLAIN_DATE, 'rss')[1].published, Date.parse('2026-12-05T01:00:00+07:00'));
});

test('entities are decoded, the picture may sit in the description, two-digit years are read', () => {
  const [item] = parseSource(ENTITIES, 'rss');
  assert.equal(item.title, 'Vì sao bằng lái & đạt');
  assert.equal(item.summary, 'Mô tả "có ngoặc" và khoảng trắng &unknown;.');
  assert.equal(item.image, 'https://anh.example/4.jpg');
  assert.equal(vnDay(item.published), '2026-12-05');
});

test('items with no title, an unsafe link or no date are dropped; long summaries are cut; unsafe pictures are not used', () => {
  const items = parseSource(BROKEN, 'rss');
  assert.deepEqual(titles(items), ['Sát hạch, mô tả rất dài']);
  assert.ok(items[0].summary.length <= 201 && items[0].summary.endsWith('…'));
  assert.equal(items[0].image, null);
});

test('entity-escaped HTML is decoded before tags are stripped, and a code point beyond Unicode is kept as written', () => {
  assert.deepEqual(parseSource(ESCAPED, 'rss').map((i) => [i.summary, i.image]), [['Mô tả sau ảnh &#99999999;.', 'https://anh.example/5.jpg']]);
});

test('the CSGT list page is read too', () => {
  assert.deepEqual(parseSource(CSGT_LIST, 'csgt-list'), [
    { title: 'Phát hiện gian lận khi thi', link: 'https://csgt.example/tintuc/gian-lan-thi', image: 'https://media.example/anh%20mau.jpg', summary: 'Hội đồng sát hạch phát hiện một thí sinh mang thiết bị.', published: Date.parse('2026-11-22T11:00:00+07:00') },
    { title: 'Lịch thi tháng 12', link: 'https://csgt.example/tintuc/lich-thi', image: 'https://media.example/2.jpg', summary: 'Lịch thi mẫu.', published: Date.parse('2026-11-18T08:30:00+07:00') },
  ]);
});

test('keywords match the title or summary, ignoring case but not accents', () => {
  const items = [...parseSource(ENCLOSURE, 'rss'), ...parseSource(PLAIN_DATE, 'rss')];
  assert.deepEqual(titles(items.filter((i) => matches(i, KEYWORDS))), ['Thi sát hạch bằng lái có ảnh trong enclosure', 'Học lái xe từ hôm kia', 'GPLX: giờ kiểu Mỹ, không múi giờ']);
});

test('today and yesterday in Vietnam time, newest first; with none, the three newest', () => {
  const items = [...parseSource(ENCLOSURE, 'rss'), ...parseSource(PLAIN_DATE, 'rss'), ...parseSource(ENTITIES, 'rss'), ...parseSource(ENCLOSURE, 'rss')];
  const twoDays = pick(items, NOW);
  assert.equal(twoDays.latest, false);
  assert.deepEqual(titles(twoDays.items), ['Thi sát hạch bằng lái có ảnh trong enclosure', 'Tin xe hơi không liên quan', 'Học lại bài cũ', 'Vì sao bằng lái & đạt', 'GPLX: giờ kiểu Mỹ, không múi giờ']);
  const old = pick(parseSource(CSGT_LIST, 'csgt-list'), NOW);
  assert.deepEqual([old.latest, titles(old.items)], [true, ['Phát hiện gian lận khi thi', 'Lịch thi tháng 12']]);
  assert.equal(pick([...items, ...parseSource(CSGT_LIST, 'csgt-list')], Date.parse('2027-01-10T10:00:00+07:00')).items.length, 3);
  assert.equal(vnDay(Date.parse('2026-12-04T17:30:00Z')), '2026-12-05');
});
