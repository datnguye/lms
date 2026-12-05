import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bankNews, watch } from '../../.github/scripts/question-bank.mjs';
import { collector, completed, fakeRun } from '../helpers.mjs';

const NOW = Date.parse('2026-12-10T08:00:00+07:00');
const item = (title, summary, at, link = `https://bao.example/${encodeURIComponent(title)}`) => `<item><title>${title}</title><link>${link}</link><pubDate>${at}</pubDate><description>${summary}</description></item>`;
const rss = (...items) => `<rss><channel>${items.join('')}</channel></rss>`;
const FEED = rss(
  item('Công bố bộ câu hỏi sát hạch lái xe mới', 'Áp dụng từ 01/03/2027 cho hạng B.', 'Wed, 09 Dec 2026 09:00:00 +0700'),
  item('Cấu trúc đề thi bằng lái thay đổi', 'Đề 50 câu.', 'Thu, 10 Dec 2026 07:00:00 +0700'),
  item('Bộ câu hỏi về an toàn lao động', 'Không liên quan.', 'Wed, 09 Dec 2026 09:00:00 +0700'),
  item('Thi sát hạch ở Lạng Sơn', 'Không nói về câu hỏi.', 'Wed, 09 Dec 2026 09:00:00 +0700'),
  item('Bộ đề sát hạch cũ @team', 'Tin cũ quá.', 'Mon, 23 Nov 2026 09:00:00 +0700'),
);
const SOURCES = [{ name: 'Báo A', urls: ['https://a.example/rss'] }, { name: 'Báo B', urls: ['https://b.example/rss'] }];
const serve = (body, status = 200) => async () => ({ ok: status === 200, status, text: async () => body });
const issues = (bodies) => fakeRun([[['gh', 'issue', 'list'], completed(0, JSON.stringify(bodies.map((body) => ({ body }))))]]);
const created = (run) => run.calls.filter((c) => c[1] === 'issue' && c[2] === 'create');

test('one issue per run lists the recent articles about a question bank or exam structure for the licence', async () => {
  const run = issues([]);
  assert.equal(await watch({ fetch: serve(FEED), run, log: collector(), now: NOW, sources: SOURCES }), 2, 'the same link in two feeds once');
  assert.deepEqual(created(run).map((c) => c[4]), ['Có thể có bộ câu hỏi mới: Công bố bộ câu hỏi sát hạch lái xe mới và 1 bài khác']);
  assert.match(created(run)[0][8], /2 bài[\s\S]*### Công bố bộ câu hỏi sát hạch lái xe mới\n\nBáo A, 09\/12\/2026: https:\/\/bao\.example\/[\s\S]*### Cấu trúc đề thi bằng lái thay đổi[\s\S]*csgt\.bocongan\.gov\.vn\/van-ban[\s\S]*hạng B, A1/);
});

test('an older issue skips only the exact link, not one it merely starts with', async () => {
  const run = issues(['Link: https://bao.example/C%C3%B4ng-dai']);
  const feed = rss(item('Công bố bộ câu hỏi sát hạch', 'x', 'Thu, 10 Dec 2026 07:00:00 +0700', 'https://bao.example/C%C3%B4ng'));
  assert.equal(await watch({ fetch: serve(feed), run, log: collector(), now: NOW, sources: SOURCES.slice(0, 1) }), 1);
});

test('an article that already has an issue is skipped, and nothing new opens nothing', async () => {
  const run = issues(['Link: https://bao.example/C%C3%B4ng%20b%E1%BB%91%20b%E1%BB%99%20c%C3%A2u%20h%E1%BB%8Fi%20s%C3%A1t%20h%E1%BA%A1ch%20l%C3%A1i%20xe%20m%E1%BB%9Bi']);
  const log = collector();
  assert.equal(await watch({ fetch: serve(FEED), run, log, now: NOW, sources: SOURCES.slice(0, 1) }), 1);
  assert.deepEqual(log.lines, ['1 new articles, 1 already have an issue']);
  const quiet = fakeRun();
  assert.equal(await watch({ fetch: serve(rss()), run: quiet, log: collector(), now: NOW, sources: SOURCES }), 0);
  assert.equal(quiet.calls.length, 0);
});

test('a long title is cut for GitHub, and an @ in it does not ping anyone', async () => {
  const run = issues([]);
  const long = `Bộ câu hỏi sát hạch @team #12 ${'rất dài '.repeat(40)}`;
  await watch({ fetch: serve(rss(item(long, 'GPLX', 'Thu, 10 Dec 2026 07:00:00 +0700', 'https://bao.example/dai'))), run, log: collector(), now: NOW, sources: SOURCES.slice(0, 1) });
  const [issue] = created(run);
  assert.ok(issue[4].length <= 256 && issue[4].endsWith('…'));
  const many = issues([]);
  const items = Array.from({ length: 12 }, (_, i) => item(`${long} ${i}`, 'GPLX', 'Thu, 10 Dec 2026 07:00:00 +0700', `https://bao.example/dai-${i}`));
  await watch({ fetch: serve(rss(...items)), run: many, log: collector(), now: NOW, sources: SOURCES.slice(0, 1) });
  const [title] = created(many).map((c) => c[4]);
  assert.ok(title.length <= 256 && title.endsWith('… và 11 bài khác'), title);
  assert.match(issue[8], /@\u200bteam/);
  assert.doesNotMatch(issue[8], /#\d/);
});

test('a broken feed does not stop the others, and the run still fails naming it; a failing gh is an error too', async () => {
  const run = issues([]);
  const mixed = async (url) => (url.startsWith('https://a') ? serve(FEED)() : serve('', 503)());
  await assert.rejects(watch({ fetch: mixed, run, log: collector(), now: NOW, sources: SOURCES }), /feeds failed: https:\/\/b\.example\/rss \(https:\/\/b\.example\/rss: HTTP 503\)/);
  assert.equal(created(run).length, 1, 'the working feed still opened its issue');
  const broken = fakeRun([[['gh', 'issue', 'list'], completed(1, '', 'boom')]]);
  await assert.rejects(watch({ fetch: serve(FEED), run: broken, log: collector(), now: NOW, sources: SOURCES }), /gh issue list: boom/);
});

for (const [headline, kept] of [
  ['Quy định mới về sát hạch lái xe, tăng số lượng câu hỏi lý thuyết', true],
  ['Từ 1/6, thi lý thuyết bằng lái xe dùng bộ 600 câu hỏi mới', true],
  ['Bộ 600 câu hỏi thi lái xe có gì mới', true],
  ['Công bố ngân hàng câu hỏi mới cho thi giấy phép lái xe', true],
  ['Đề thi lý thuyết sát hạch lái xe tăng lên 45 câu', true],
  ['Bỏ câu điểm liệt khi thi bằng lái ô tô', true],
  ['Cấu trúc đề thi GPLX thay đổi', true],
  ['Bộ câu hỏi về an toàn lao động', false],
  ['Thi sát hạch ở Lạng Sơn', false],
  ['Giá xe ô tô tháng 12', false],
]) {
  test(`bankNews ${kept ? 'keeps' : 'skips'}: ${headline}`, () => assert.equal(bankNews([{ title: headline, summary: '', published: NOW }], NOW).length, kept ? 1 : 0));
}

test('bankNews keeps the last fourteen days only', () => {
  const at = (iso) => ({ title: 'Bộ câu hỏi sát hạch', summary: '', published: Date.parse(iso) });
  assert.deepEqual(bankNews([at('2026-11-26T08:00:00+07:00'), at('2026-11-26T07:59:00+07:00')], NOW).length, 1);
});
