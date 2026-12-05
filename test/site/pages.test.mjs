import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildCatalog } from '../../src/web/business/catalog.js';
import { fillServiceWorker, homeMeta, robots, sitePages, sitemap } from '../../src/site/pages.js';
import { dataIds, readData } from '../helpers.mjs';

const CURRENT = { id: 'current', name: 'Thông tư 12/2025/TT-BCA', effective: '2025-06-01', questions: 2, minutes: 20, passMark: 2, criticalFails: true, draw: null };
const NEXT = { id: 'next', name: 'Thông tư 108/2026/TT-BCA', effective: '2027-03-01', questions: 3, minutes: 33, passMark: 3, criticalFails: false, draw: null, provisional: true };
const CHAPTERS = [{ id: 1, short: 'Luật', name: 'Quy tắc <giao thông>' }, { id: 2, short: 'Biển', name: 'Biển báo' }];
const q = (id, patch) => ({ id, chapter: 1, text: `Câu hỏi ${id}`, options: ['Một', 'Hai'], answer: 2, critical: false, image: null, ...patch });
const BANK = [
  q(1, { critical: true, image: 'a b.webp', explain: { why: 'Vì <luật>', tip: 'Nhớ "hai"', source: 'Điều 9' } }),
  q(2, { explain: { why: 'Vì vậy', tip: null, source: null } }),
  q(3, { chapter: 2, text: 'x'.repeat(90) }),
];
const MODULES = [
  { id: 'b', chapters: CHAPTERS, rules: [CURRENT, NEXT], questions: BANK },
  { id: 'b1', chapters: CHAPTERS, rules: [CURRENT], questions: [BANK[1], { ...BANK[0], critical: false }] },
  { id: 'a1', chapters: CHAPTERS, rules: [CURRENT], questions: [{ ...BANK[0], id: 1, source600: 1 }] },
];
const CLASSES = {
  groups: [{ id: 'car', name: 'Ô tô' }, { id: 'moto', name: 'Xe máy' }, { id: 'truck', name: 'Xe tải' }],
  classes: [
    { id: 'a1', name: 'A1', group: 'moto', covers: 'Xe máy', age: 18, old: [] },
    { id: 'b1', name: 'B1', group: 'moto', covers: 'Ba bánh', age: 18, old: ['A3'] },
    { id: 'b', name: 'B', group: 'car', covers: 'Ô tô <9 chỗ>', age: 18, old: ['B1', 'B2'] },
    { id: 'c', name: 'C', group: 'truck', covers: 'Xe tải', age: 21, old: [] },
  ],
};
const LOGO = '<svg id="logo"></svg>';
const build = (news = 'https://news.example/') => Object.fromEntries(sitePages({ modules: MODULES, classes: CLASSES, site: 'example.org', logo: LOGO, news }).map((p) => [p.path, p.html]));
const PAGES = build();

test('one page for the bank, each chapter, each question, the class list and each class with a module', () => {
  assert.deepEqual(Object.keys(PAGES), ['cau-hoi/', 'cau-hoi/chuong-1/', 'cau-hoi/chuong-2/', 'cau-hoi/1/', 'cau-hoi/2/', 'cau-hoi/3/', 'hang/', 'hang/a1/', 'hang/b1/', 'hang/b/']);
});

test('every page has its meta, canonical, relative assets, the logo home, the menu into the app, crumbs and the footer with privacy, dark theme and no script', () => {
  for (const [where, html] of Object.entries(PAGES)) {
    const up = '../'.repeat(where.split('/').filter(Boolean).length);
    for (const part of ['<html lang="vi" data-theme="dark">', `<link rel="canonical" href="https://example.org/${where}">`, `<meta property="og:url" content="https://example.org/${where}">`, '<meta property="og:title" content="', '<meta property="og:image" content="https://example.org/', `href="${up}manifest.webmanifest"`, `href="${up}assets/brand/apple-touch-icon.png"`, '<meta name="theme-color" content="#141110">', '<meta name="description" content="', `href="${up}assets/style.css"`, `<a class="brand" href="${up}">${LOGO}`, `href="${up}#/"`, `href="${up}#/news"`, 'aria-current="page"', 'CC BY-ND 4.0', `<a href="${up}#/privacy">Quyền riêng tư</a>`]) assert.ok(html.includes(part), `${where}: ${part}`);
    assert.doesNotMatch(html, /<script/, where);
  }
});

test('a question page: picture, options in order with the right one marked, explanation, classes, critical classes, neighbours and links into the app', () => {
  const html = PAGES['cau-hoi/1/'];
  assert.match(html, /<h1 class="q-text">Câu 1\. Câu hỏi 1<\/h1>/);
  assert.ok(html.includes('src="../../hinh/a%20b.webp"') && html.includes('content="https://example.org/hinh/a%20b.webp"'));
  assert.match(html, /<span class="key">1\.<\/span><span>Một<\/span><\/li><li class="option static right"><span class="key">2\.<\/span><span>Hai<\/span><span class="verdict">✓ Đáp án đúng<\/span>/);
  assert.match(html, /Đáp án: 2<\/b> <span class="tag crit">⚠ Câu điểm liệt/);
  assert.ok(html.includes('Vì &lt;luật&gt;') && html.includes('Nhớ &quot;hai&quot;') && html.includes('<b>Căn cứ:</b> Điều 9'));
  assert.match(html, /Có trong đề hạng: <a href="..\/..\/hang\/a1\/">A1<\/a>, <a href="..\/..\/hang\/b1\/">B1<\/a>, <a href="..\/..\/hang\/b\/">B<\/a>\./);
  assert.match(html, /Câu điểm liệt \(đề thi tới 28\/02\/2027\) với hạng: <a href="..\/..\/hang\/a1\/">A1<\/a>, <a href="..\/..\/hang\/b\/">B<\/a>\./, 'b1 does not count it as critical; the period comes from the bank rules');
  assert.ok(!html.includes('Câu trước') && html.includes('href="../../cau-hoi/2/">Câu sau'));
  assert.ok(html.includes('href="../../#/m/b/study/1"') && html.includes('href="../../#/m/b/theory"') && html.includes('Quy tắc &lt;giao thông&gt;'));
  assert.match(html, /<title>Câu 1: Câu hỏi 1 \| Đáp án 600 câu sát hạch lái xe<\/title>/);
  assert.match(html, /content="Đáp án câu 1: Hai Vì &lt;luật&gt;"/);
});

test('a question page without picture, tip, source or critical class leaves those out; a long question is cut in the title', () => {
  const second = PAGES['cau-hoi/2/'];
  assert.ok(!second.includes('<img') && second.includes('content="https://example.org/assets/brand/og.png"') && !second.includes('Mẹo nhớ') && !second.includes('Căn cứ') && !second.includes('với hạng:'));
  assert.ok(second.includes('Câu trước') && second.includes('Câu sau'));
  const third = PAGES['cau-hoi/3/'];
  assert.ok(!third.includes('Giải thích') && !third.includes('Câu sau'));
  assert.match(third, /<title>Câu 3: x{69}… \|/);
});

test('the bank and chapter pages list chapters and questions with critical marks; the chapter button comes before the list', () => {
  assert.ok(PAGES['cau-hoi/chuong-1/'].indexOf('Ôn chương này') < PAGES['cau-hoi/chuong-1/'].indexOf('cau-hoi/1/'));
  assert.match(PAGES['cau-hoi/'], /Chương 1: Quy tắc &lt;giao thông&gt;<\/a> <span class="muted">2 câu/);
  assert.match(PAGES['cau-hoi/chuong-1/'], /href="..\/..\/cau-hoi\/1\/"><b>Câu 1\.<\/b> Câu hỏi 1<\/a> <span class="tag crit">Điểm liệt/);
  assert.ok(!PAGES['cau-hoi/chuong-2/'].includes('Điểm liệt<'));
});

test('a class page: what it drives, old names, every rule set with the days it applies, chapters with counts, its own critical questions by bank number', () => {
  const b = PAGES['hang/b/'];
  assert.ok(b.includes('Ô tô &lt;9 chỗ&gt;. Từ 18 tuổi. Trước 2025 là hạng B1, B2.'));
  assert.match(b, /Từ 01\/06\/2025 tới 28\/02\/2027<\/b> \(Thông tư 12\/2025\/TT-BCA\): 2 câu, 20 phút, đạt từ 2\/2, sai câu điểm liệt là trượt\./);
  assert.match(b, /Từ 01\/03\/2027<\/b> \(Thông tư 108\/2026\/TT-BCA\): 3 câu, 33 phút, đạt từ 3\/3, không có câu điểm liệt \(cấu trúc đề tạm tính\)\./);
  assert.match(b, /Quy tắc &lt;giao thông&gt; <span class="muted">2 câu<\/span><\/li><li>Biển báo <span class="muted">1 câu/);
  assert.match(PAGES['hang/b1/'], /<b>Từ 01\/06\/2025<\/b>/, 'a single rule set has no end day');
  assert.ok(b.includes('href="../../#/m/b/theory"') && b.includes('href="../../#/m/b/learn"') && b.includes('1 câu điểm liệt hạng B (đề thi tới 28/02/2027)'));
  assert.ok(!PAGES['hang/b1/'].includes('câu điểm liệt hạng') && !PAGES['hang/a1/'].includes('Trước 2025'));
  assert.ok(PAGES['hang/a1/'].includes('href="../../cau-hoi/1/"><b>Câu 1.</b>'));
});

test('the class list groups classes with a module and hides empty groups', () => {
  const html = PAGES['hang/'];
  assert.ok(html.indexOf('Ô tô') < html.indexOf('Xe máy') && !html.includes('Xe tải') && !html.includes('hang/c/'));
});

test('without a news server the menu has no Tin tức', () => assert.ok(Object.values(build(null)).every((html) => !html.includes('#/news'))));

test('the home page intro links the class list and the bank, both pages that exist', () => {
  const home = fs.readFileSync(path.join(import.meta.dirname, '../../src/web/index.html'), 'utf8');
  for (const href of ['hang/', 'cau-hoi/']) assert.ok(home.includes(`<a href="${href}">`) && PAGES[href], href);
});

test('the home page gets canonical and Open Graph tags with the preview picture, its description escaped', () => {
  const tags = homeMeta('example.org', 'Thi thử <mọi> hạng');
  for (const part of ['<link rel="canonical" href="https://example.org/">', '<meta property="og:url" content="https://example.org/">', '<meta property="og:image" content="https://example.org/assets/brand/og.png">', 'content="Thi thử &lt;mọi&gt; hạng"']) assert.ok(tags.includes(part), part);
  const home = fs.readFileSync(path.join(import.meta.dirname, '../../src/web/index.html'), 'utf8');
  assert.ok(home.includes('<!-- home-meta -->'), 'the build has a place to put them');
});

test('the published service worker gets its version, the app files with the root, and the data origin', () => {
  const worker = fs.readFileSync(path.join(import.meta.dirname, '../../src/web/sw.js'), 'utf8');
  const filled = fillServiceWorker(worker, { version: 'abc1234', files: ['assets/style.css'], data: 'https://raw.example/user/data/main/' });
  assert.ok(filled.includes(`const VERSION = "abc1234";`) && filled.includes('const FILES = ["./","assets/style.css"];') && filled.includes('const DATA = "https://raw.example";'));
  assert.ok(!/const (VERSION|DATA) = '__|\/\* FILES \*\//.test(filled));
});

test('sitemap lists the home page and every page; robots points at it', () => {
  assert.equal(sitemap(['cau-hoi/', 'hang/b/'], 'example.org'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://example.org/</loc></url>\n<url><loc>https://example.org/cau-hoi/</loc></url>\n<url><loc>https://example.org/hang/b/</loc></url>\n</urlset>\n');
  assert.equal(robots('example.org'), 'User-agent: *\nAllow: /\nSitemap: https://example.org/sitemap.xml\n');
});

test('on the real lms-data every internal link points at a page that exists', { skip: !dataIds.length }, () => {
  const entries = dataIds.map((id) => {
    const module = readData(id, 'module.json');
    return { id, module, questions: readData(module.bank ?? id, 'questions.json'), course: module.simulator ? readData(id, module.simulator.course) : null };
  });
  const catalog = buildCatalog({ classes: readData('classes.json'), entries });
  const pages = sitePages({ modules: catalog.modules, classes: catalog.classes, site: 'example.org', logo: '', news: null });
  const paths = new Set(pages.map((p) => p.path));
  assert.equal(pages.filter((p) => /^cau-hoi\/\d+\/$/.test(p.path)).length, 600);
  for (const { path, html } of pages) {
    const up = '../'.repeat(path.split('/').filter(Boolean).length);
    for (const [, href] of html.matchAll(/href="([^"#]+\/)"/g)) {
      if (href.startsWith('https://') || href === up) continue;
      assert.ok(paths.has(href.slice(up.length)), `${path} → ${href}`);
    }
  }
});
