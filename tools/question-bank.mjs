#!/usr/bin/env node
/** Open an issue when the Cục CSGT documents page lists a new question bank or exam structure for the driving test. */
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const PAGE = 'https://csgt.bocongan.gov.vn/van-ban';
const LABEL = 'question-bank';
const WANTED = /câu hỏi|bộ đề|cấu trúc đề/i;
const NOT_OURS = /CAND|công an nhân dân/i;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };

const TITLE_LIMIT = 240;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (html) => html.normalize('NFC').replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ENTITIES[name]).replace(/\s+/g, ' ').trim();
const isoDate = (vn) => vn.split('/').reverse().join('-');

/** Every document row of the page: title, code, the document's own date (YYYY-MM-DD) and link. */
export function documents(html) {
  return [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].flatMap(([, row]) => {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => cell);
    const link = cells[3]?.match(/href="([^"]+)"/);
    const date = text(cells[2] ?? '').match(/^\d{2}\/\d{2}\/\d{4}$/);
    if (!link || !date) return [];
    return [{ title: text(cells[3]), code: text(cells[1]), date: isoDate(date[0]), url: link[1] }];
  });
}

/** The documents dated after `since` that are about a question bank or exam structure, not the police's own. */
export function newDocuments(html, since) {
  return documents(html).filter((doc) => WANTED.test(`${doc.code} ${doc.title}`) && !NOT_OURS.test(doc.title) && doc.date > since);
}

const shorten = (title) => (title.length > TITLE_LIMIT ? `${title.slice(0, TITLE_LIMIT).trimEnd()}…` : title);

function gh(run, args) {
  const result = run('gh', args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`gh ${args.slice(0, 2).join(' ')}: ${result.stderr.trim()}`);
  return result.stdout;
}

const issueBody = (doc) => [
  `Cục CSGT vừa đăng: **${doc.title.replaceAll('@', '@\u200b')}**`,
  '',
  `- Số hiệu: ${doc.code}`,
  `- Ngày văn bản: ${doc.date.split('-').reverse().join('/')}`,
  `- Link: ${doc.url}`,
  '',
  'Việc cần làm:',
  '- [ ] Kiểm chứng văn bản bằng `fact-prober` (áp dụng từ ngày nào, cho hạng nào, cấu trúc đề)',
  '- [ ] Cập nhật `lms-data` cho hạng B, A1 (và A khi có module): câu hỏi, `draw` (bỏ `provisional` nếu có cấu trúc chính thức)',
  '- [ ] Đề xuất thay đổi đặc tả nếu cách thi đổi',
].join('\n');

/** Read the page and open one issue per new document not yet in any issue; returns how many were opened. */
export async function watch({ fetch, run, log, since }) {
  if (!DATE.test(since)) throw new RangeError(`SINCE must be YYYY-MM-DD, got ${since}`);
  const response = await fetch(PAGE);
  if (!response.ok) throw new Error(`${PAGE}: HTTP ${response.status}`);
  const html = await response.text();
  if (!documents(html).length) throw new Error(`${PAGE}: no document rows, the page layout may have changed`);
  const found = newDocuments(html, since);
  if (!found.length) return 0;
  const known = JSON.parse(gh(run, ['issue', 'list', '--state', 'all', '--label', LABEL, '--limit', '200', '--json', 'body'])).map((issue) => issue.body).join('\n');
  const fresh = found.filter((doc) => !known.includes(doc.url));
  if (fresh.length) gh(run, ['label', 'create', LABEL, '--color', 'B60205', '--description', 'Bộ câu hỏi hay cấu trúc đề mới', '--force']);
  for (const doc of fresh) gh(run, ['issue', 'create', '--title', `Bộ câu hỏi mới: ${shorten(doc.title)}`, '--label', LABEL, '--body', issueBody(doc)]);
  log(`${fresh.length} new documents, ${found.length - fresh.length} already have an issue`);
  return fresh.length;
}

/* node:coverage disable */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await watch({ fetch, run: spawnSync, log: console.log, since: process.env.SINCE || '2026-05-05' });
}
/* node:coverage enable */
