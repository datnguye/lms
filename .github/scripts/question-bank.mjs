#!/usr/bin/env node
/**
 * Open an issue when the papers report a new driving-test question bank or exam structure. The CSGT site refuses
 * connections from abroad, where GitHub runs, so the feeds the news server reads stand in for it.
 */
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseFeed } from '../../src/worker/feed.js';
import SETTINGS from '../../src/worker/sources.js';

const LABEL = 'question-bank';
const ABOUT_BANK = /bộ (\d+ )?câu hỏi|ngân hàng câu hỏi|\d+ câu hỏi|câu hỏi (sát hạch|thi|lý thuyết)|bộ đề|đề thi|cấu trúc đề|điểm liệt/i;
const ABOUT_LICENCE = /sát hạch|bằng lái|giấy phép lái xe|gplx|lái xe/i;
const DAYS = 14;
const TITLE_LIMIT = 256;
const TITLE_PREFIX = 'Có thể có bộ câu hỏi mới: ';
const DAY = 24 * 3600 * 1000;

/** The items, from the last fourteen days (so a few failed runs are caught up), whose title or summary is about a question bank or exam structure for the licence. */
export function bankNews(items, now) {
  return items.filter(({ title, summary, published }) => {
    const text = `${title} ${summary}`.normalize('NFC');
    return now - published <= DAYS * DAY && ABOUT_BANK.test(text) && ABOUT_LICENCE.test(text);
  });
}

function gh(run, args) {
  const result = run('gh', args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`gh ${args.slice(0, 2).join(' ')}: ${result.stderr.trim()}`);
  return result.stdout;
}

const quiet = (text) => text.replaceAll('@', '@\u200b').replaceAll('#', '#\u200b');

const vnDate = (ms) => new Date(ms + 7 * 3600 * 1000).toISOString().slice(0, 10).split('-').reverse().join('/');

const article = ({ item, source }) => [
  `### ${quiet(item.title)}`,
  '',
  `${source}, ${vnDate(item.published)}: ${item.link}`,
  '',
  `> ${quiet(item.summary)}`,
  '',
];

const issueBody = (articles) => [
  `Các báo vừa đăng ${articles.length} bài có thể nói về bộ câu hỏi hay cấu trúc đề sát hạch mới.`,
  '',
  ...articles.flatMap(article),
  'Việc cần làm:',
  '- [ ] Đọc các bài, rồi tìm văn bản gốc ở https://csgt.bocongan.gov.vn/van-ban (trang này chỉ mở được từ Việt Nam)',
  '- [ ] Kiểm chứng bằng `fact-prober`: áp dụng từ ngày nào, cho hạng nào, cấu trúc đề',
  '- [ ] Cập nhật `lms-data` cho hạng B, A1 (và A khi có module): câu hỏi, `draw` (bỏ `provisional` nếu có cấu trúc chính thức)',
  '- [ ] Đóng issue này nếu không bài nào nói về bộ câu hỏi mới',
].join('\n');

/** The issue title, cut so prefix, first headline and the count of the others always fit GitHub's 256 characters. */
function issueTitle(articles) {
  const others = articles.length > 1 ? ` và ${articles.length - 1} bài khác` : '';
  const room = TITLE_LIMIT - TITLE_PREFIX.length - others.length;
  const { title } = articles[0].item;
  return `${TITLE_PREFIX}${title.length > room ? `${title.slice(0, room - 1).trimEnd()}…` : title}${others}`;
}

/**
 * Read every configured feed and open one issue listing the new matching articles not yet in any issue; returns how many articles it listed.
 * A feed that fails does not stop the others: their issues are opened first, then the run fails naming the broken feeds.
 */
export async function watch({ fetch, run, log, now, sources = SETTINGS.sources }) {
  const urls = sources.flatMap((source) => source.urls.map((url) => ({ url, name: source.name })));
  const read = await Promise.allSettled(urls.map(async ({ url, name }) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return parseFeed(await response.text()).map((item) => ({ item, source: name }));
  }));
  const failed = read.flatMap((result, i) => (result.status === 'rejected' ? [`${urls[i].url} (${result.reason.message})`] : []));
  const opened = await openIssues({ run, log, now, found: read.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])) });
  if (failed.length) throw new Error(`feeds failed: ${failed.join(', ')}`);
  return opened;
}

async function openIssues({ run, log, now, found: all }) {
  const found = all.filter(({ item }) => bankNews([item], now).length).filter((hit, i, all) => all.findIndex((other) => other.item.link === hit.item.link) === i);
  if (!found.length) {
    log('0 new articles');
    return 0;
  }
  const known = new Set(JSON.parse(gh(run, ['issue', 'list', '--state', 'all', '--label', LABEL, '--limit', '200', '--json', 'body'])).flatMap((issue) => issue.body.split(/\s+/)));
  const fresh = found.filter(({ item }) => !known.has(item.link));
  if (fresh.length) {
    gh(run, ['label', 'create', LABEL, '--color', 'B60205', '--description', 'Có thể có bộ câu hỏi hay cấu trúc đề mới', '--force']);
    gh(run, ['issue', 'create', '--title', issueTitle(fresh), '--label', LABEL, '--body', issueBody(fresh)]);
  }
  log(`${fresh.length} new articles, ${found.length - fresh.length} already have an issue`);
  return fresh.length;
}

/* node:coverage disable */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await watch({ fetch: (url) => fetch(url, { headers: { 'User-Agent': 'thibanglai-question-bank' } }), run: spawnSync, log: console.log, now: Date.now() });
}
/* node:coverage enable */
