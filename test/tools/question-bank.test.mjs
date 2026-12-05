import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newDocuments, watch } from '../../tools/question-bank.mjs';
import { collector, completed, fakeRun } from '../helpers.mjs';

const row = (n, code, date, url, title) => `<tr> <td class="text-center">${n}</td> <td class="law-code">${code}</td> <td class="text-center"> ${date} </td> <td> <a href="${url}" > ${title} </a> </td> <td></td> </tr>`;
const PAGE = `<table><thead><tr><th>STT</th><th>Số hiệu</th></tr></thead><tbody>
${row(1, 'Bộ câu hỏi', '10/12/2026', 'https://csgt.example/van-ban/bo-cau-hoi-moi', 'Bộ câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ (áp dụng từ 01/03/2027)')}
${row(2, 'Công văn', '11/12/2026', 'https://csgt.example/van-ban/cau-truc-de', 'Công văn hướng dẫn cấu trúc đề sát hạch lý thuyết')}
${row(3, 'Bộ câu hỏi', '12/12/2026', 'https://csgt.example/van-ban/cand', '600 câu hỏi sát hạch xe ô tô trong CAND')}
${row(4, 'Bộ 600 câu hỏi', '05/05/2026', 'https://csgt.example/van-ban/bo-600', 'Bộ 600 câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ')}
${row(5, 'Nghị quyết', '13/12/2026', 'https://csgt.example/van-ban/nghi-quyet', 'Dự thảo Nghị quyết của Quốc hội về &amp; xử lý vi phạm')}
</tbody></table>`;

test('new question banks, exam structures and question sets after the date are found; CAND, older ones and others are not', () => {
  assert.deepEqual(newDocuments(PAGE, '2026-12-05'), [
    { title: 'Bộ câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ (áp dụng từ 01/03/2027)', code: 'Bộ câu hỏi', date: '2026-12-10', url: 'https://csgt.example/van-ban/bo-cau-hoi-moi' },
    { title: 'Công văn hướng dẫn cấu trúc đề sát hạch lý thuyết', code: 'Công văn', date: '2026-12-11', url: 'https://csgt.example/van-ban/cau-truc-de' },
  ]);
  assert.deepEqual(newDocuments(PAGE, '2026-12-10').map((d) => d.date), ['2026-12-11']);
});

const fetchPage = (body, status = 200) => async () => ({ ok: status === 200, status, text: async () => body });

test('each new document opens one issue, and one that already has an issue is skipped', async () => {
  const run = fakeRun([[['gh', 'issue', 'list'], completed(0, JSON.stringify([{ body: 'Link: https://csgt.example/van-ban/cau-truc-de' }]))]]);
  const log = collector();
  assert.equal(await watch({ fetch: fetchPage(PAGE), run, log, since: '2026-12-05' }), 1);
  const created = run.calls.filter((c) => c[1] === 'issue' && c[2] === 'create');
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].slice(3, 7), ['--title', 'Bộ câu hỏi mới: Bộ câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ (áp dụng từ 01/03/2027)', '--label', 'question-bank']);
  assert.match(created[0][8], /Ngày văn bản: 10\/12\/2026[\s\S]*Link: https:\/\/csgt\.example\/van-ban\/bo-cau-hoi-moi[\s\S]*fact-prober[\s\S]*hạng B, A1/);
  assert.ok(run.calls.some((c) => c.slice(0, 3).join(' ') === 'gh label create'));
  assert.deepEqual(log.lines, ['1 new documents, 1 already have an issue']);
});

test('a long title is cut for GitHub, and an @ in it does not ping anyone', async () => {
  const long = `Bộ câu hỏi @team ${'rất dài '.repeat(40)}`;
  const run = fakeRun([[['gh', 'issue', 'list'], completed(0, '[]')]]);
  await watch({ fetch: fetchPage(`<table><tbody>${row(1, 'Bộ câu hỏi', '10/12/2026', 'https://csgt.example/van-ban/dai', long)}</tbody></table>`), run, log: collector(), since: '2026-12-05' });
  const [created] = run.calls.filter((c) => c[1] === 'issue' && c[2] === 'create');
  assert.ok(created[4].length <= 260 && created[4].endsWith('…'));
  assert.match(created[8], /@\u200bteam/);
});

test('nothing new opens nothing', async () => {
  const run = fakeRun();
  assert.equal(await watch({ fetch: fetchPage(PAGE), run, log: collector(), since: '2027-01-01' }), 0);
  assert.equal(run.calls.length, 0);
});

test('an unreachable page or a failing gh is an error, not a silent pass', async () => {
  await assert.rejects(watch({ fetch: fetchPage('', 503), run: fakeRun(), log: collector(), since: '2026-12-05' }), /HTTP 503/);
  await assert.rejects(watch({ fetch: fetchPage('<table><tbody><tr><td>1</td><td>x</td></tr></tbody></table>'), run: fakeRun(), log: collector(), since: '2026-12-05' }), /no document rows/);
  await assert.rejects(watch({ fetch: fetchPage(PAGE), run: fakeRun(), log: collector(), since: 'hôm qua' }), /SINCE must be YYYY-MM-DD/);
  const run = fakeRun([[['gh', 'issue', 'list'], completed(1, '', 'boom')]]);
  await assert.rejects(watch({ fetch: fetchPage(PAGE), run, log: collector(), since: '2026-12-05' }), /gh issue list: boom/);
});
