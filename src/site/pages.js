/** The pages for Google: static HTML built from lms-data at site build, one per question of the 600 bank, chapter and licence class, so search finds what the app holds behind its # routes. */
import { CREDIT, ICON, esc, fmtDate } from '../web/presentation/format.js';

/** The module that holds the 600 bank and its pictures. */
export const BANK = 'b';

const PREVIEW = 'assets/brand/og.png';

/** The icon, home-screen and manifest links every page shares, relative to the site root `up`. */
const appLinks = (up) => `<link rel="icon" href="${up}assets/brand/goat-licence.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}assets/brand/apple-touch-icon.png">
<link rel="manifest" href="${up}manifest.webmanifest">
<meta name="theme-color" content="#141110">`;

/** The tags the home page gets at build: canonical, Open Graph with the preview picture. */
export const homeMeta = (site, description) => `<link rel="canonical" href="https://${site}/">
<meta property="og:type" content="website">
<meta property="og:title" content="Ôn thi bằng lái">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://${site}/">
<meta property="og:image" content="https://${site}/${PREVIEW}">`;

/** sw.js as published: its cache version, the app files to keep on install (relative, with the root `./`) and the data origin. */
export const fillServiceWorker = (text, { version, files, data }) => text.replace("'__VERSION__'", JSON.stringify(version)).replace('/* FILES */[]', JSON.stringify(['./', ...files])).replace("'__DATA__'", JSON.stringify(new URL(data).origin));

const cut = (text, n) => (text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text);
const bankNo = (q) => q.source600 ?? q.id;

/** One page: `path` is the folder (`cau-hoi/12/`), links inside are relative so the site runs from any base. */
function page({ path, site, logo, news, title, description, crumbs, body, image }) {
  const up = '../'.repeat(path.split('/').filter(Boolean).length);
  const url = `https://${site}/${path}`;
  const here = crumbs.at(-1);
  const trail = [...crumbs.slice(0, -1).map(([text, href]) => `<a href="${up}${href}">${esc(text)}</a>`), `<span aria-current="page">${esc(here[0])}</span>`].join(' › ');
  return `<!doctype html>
<html lang="vi" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image ? `https://${site}/hinh/${encodeURIComponent(image)}` : `https://${site}/${PREVIEW}`}">
${appLinks(up)}
<link rel="stylesheet" href="${up}assets/style.css">
</head>
<body>
<a class="skip" href="#main">Bỏ qua, tới nội dung</a>
<header class="top">
  <a class="brand" href="${up}">${logo}Ôn thi bằng lái</a>
  <nav class="menu" aria-label="Menu"><a href="${up}#/">${ICON.grid}Danh mục</a>${news ? `<a href="${up}#/news">${ICON.news}Tin tức</a>` : ''}</nav>
  <nav class="crumbs" aria-label="Vị trí">${trail}</nav>
</header>
<main id="main" class="google-page">
${body(up)}
</main>
<footer class="site-foot google-foot">${CREDIT} · <a href="${up}#/privacy">Quyền riêng tư</a></footer>
</body>
</html>
`;
}

const ruleLine = (rule) => `${rule.questions} câu, ${rule.minutes} phút, đạt từ ${rule.passMark}/${rule.questions}${rule.criticalFails ? ', sai câu điểm liệt là trượt' : ', không có câu điểm liệt'}${rule.provisional ? ' (cấu trúc đề tạm tính)' : ''}`;

function questionPage(ctx, q, i) {
  const { bank, chapters, using, site, logo, news, bankRules } = ctx;
  const chapter = chapters.find((c) => c.id === q.chapter);
  const right = q.options[q.answer - 1];
  const has = using.filter(({ own }) => own.some((x) => bankNo(x) === q.id));
  const critical = has.filter(({ own }) => own.some((x) => bankNo(x) === q.id && x.critical));
  const link = (up, { cls }) => `<a href="${up}hang/${esc(cls.id)}/">${esc(cls.name)}</a>`;
  const explain = q.explain && `<section class="panel guide" aria-labelledby="h-why"><h2 id="h-why">Giải thích</h2><p><b>Vì sao:</b> ${esc(q.explain.why)}</p>${q.explain.tip ? `<p><b>Mẹo nhớ:</b> ${esc(q.explain.tip)}</p>` : ''}${q.explain.source ? `<p class="muted"><b>Căn cứ:</b> ${esc(q.explain.source)}</p>` : ''}</section>`;
  return {
    path: `cau-hoi/${esc(q.id)}/`,
    html: page({
      path: `cau-hoi/${esc(q.id)}/`, site, logo, news, image: q.image,
      title: `Câu ${q.id}: ${cut(q.text, 70)} | Đáp án 600 câu sát hạch lái xe`,
      description: cut(`Đáp án câu ${q.id}: ${right}${q.explain ? ` ${q.explain.why}` : ''}`, 160),
      crumbs: [['Bộ 600 câu', 'cau-hoi/'], [`Chương ${q.chapter}`, `cau-hoi/chuong-${esc(q.chapter)}/`], [`Câu ${q.id}`]],
      body: (up) => `<h1 class="q-text">Câu ${esc(q.id)}. ${esc(q.text)}</h1>
${q.image ? `<img class="q-img" src="${up}hinh/${encodeURIComponent(q.image)}" alt="Hình minh họa cho câu ${esc(q.id)}">` : ''}
<ol class="options">${q.options.map((text, n) => `<li class="option static${n + 1 === q.answer ? ' right' : ''}"><span class="key">${n + 1}.</span><span>${esc(text)}</span>${n + 1 === q.answer ? '<span class="verdict">✓ Đáp án đúng</span>' : ''}</li>`).join('')}</ol>
<p><b>Đáp án: ${esc(q.answer)}</b>${critical.length ? ` <span class="tag crit">⚠ Câu điểm liệt${esc(criticalUntil(bankRules))}</span>` : ''}</p>
${explain ?? ''}
<section class="panel" aria-labelledby="h-where"><h2 id="h-where">Câu này trong đề thi</h2>
<p>Chương ${esc(q.chapter)}: <a href="${up}cau-hoi/chuong-${esc(q.chapter)}/">${esc(chapter.name)}</a>.</p>
<p>Có trong đề hạng: ${has.map((h) => link(up, h)).join(', ')}.</p>
${critical.length ? `<p>Câu điểm liệt${esc(criticalUntil(bankRules))} với hạng: ${critical.map((h) => link(up, h)).join(', ')}.</p>` : ''}
</section>
<div class="row">${bank[i - 1] ? `<a class="btn" href="${up}cau-hoi/${esc(bank[i - 1].id)}/">${ICON.back}Câu trước</a>` : ''}${bank[i + 1] ? `<a class="btn" href="${up}cau-hoi/${esc(bank[i + 1].id)}/">Câu sau${ICON.chev}</a>` : ''}</div>
<div class="row"><a class="btn primary" href="${up}#/m/${BANK}/study/${esc(q.chapter)}">${ICON.book}Ôn chương này</a><a class="btn" href="${up}#/m/${BANK}/theory">${ICON.play}Thi thử hạng B</a></div>`,
    }),
  };
}

function chapterPage({ bank, site, logo, news }, chapter) {
  const qs = bank.filter((q) => q.chapter === chapter.id);
  return {
    path: `cau-hoi/chuong-${esc(chapter.id)}/`,
    html: page({
      path: `cau-hoi/chuong-${esc(chapter.id)}/`, site, logo, news,
      title: `Chương ${chapter.id}: ${chapter.name} | 600 câu hỏi sát hạch lái xe và đáp án`,
      description: `${qs.length} câu hỏi chương ${chapter.name} trong bộ 600 câu sát hạch lái xe của Cục CSGT, mỗi câu có đáp án đúng.`,
      crumbs: [['Bộ 600 câu', 'cau-hoi/'], [`Chương ${chapter.id}`]],
      body: (up) => `<h1>Chương ${esc(chapter.id)}: ${esc(chapter.name)}</h1>
<p class="muted">${qs.length} câu. Bấm một câu để xem đáp án và giải thích, hoặc ôn cả chương trên trang học.</p>
<div class="row"><a class="btn primary" href="${up}#/m/${BANK}/study/${esc(chapter.id)}">${ICON.book}Ôn chương này</a></div>
<ol class="q-list">${qs.map((q) => `<li><a href="${up}cau-hoi/${esc(q.id)}/"><b>Câu ${esc(q.id)}.</b> ${esc(q.text)}</a>${q.critical ? ' <span class="tag crit">Điểm liệt</span>' : ''}</li>`).join('')}</ol>`,
    }),
  };
}

function bankPage({ bank, chapters, site, logo, news }) {
  return {
    path: 'cau-hoi/',
    html: page({
      path: 'cau-hoi/', site, logo, news,
      title: 'Bộ 600 câu hỏi sát hạch lái xe và đáp án | Ôn thi bằng lái',
      description: `Bộ ${bank.length} câu hỏi lý thuyết sát hạch lái xe chính thức của Cục CSGT, chia theo ${chapters.length} chương, mỗi câu có đáp án đúng.`,
      crumbs: [['Bộ 600 câu']],
      body: (up) => `<h1>Bộ ${bank.length} câu hỏi sát hạch lái xe và đáp án</h1>
<p>Bộ câu hỏi chính thức của Cục Cảnh sát giao thông, giữ nguyên lời câu hỏi và đáp án. Mỗi hạng bằng rút đề từ cả bộ hay một phần của bộ.</p>
<ul class="q-list">${chapters.map((c) => `<li><a href="${up}cau-hoi/chuong-${esc(c.id)}/">Chương ${esc(c.id)}: ${esc(c.name)}</a> <span class="muted">${bank.filter((q) => q.chapter === c.id).length} câu</span></li>`).join('')}</ul>
<div class="row"><a class="btn primary" href="${up}hang/">${ICON.grid}Chọn hạng bằng để thi thử</a></div>`,
    }),
  };
}

const dayBefore = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

/** When a rule set applies, from its own day to the day before the next one, so the page stays true without a rebuild. */
const ruleSpan = (rules, i) => `Từ ${fmtDate(rules[i].effective)}${rules[i + 1] ? ` tới ${fmtDate(dayBefore(rules[i + 1].effective))}` : ''}`;

/** Until when a miss on a critical question fails the exam, when a later rule set drops it: ` (đề thi tới 28/02/2027)`. */
function criticalUntil(rules) {
  const last = rules.findLastIndex((r) => r.criticalFails);
  return rules[last + 1] ? ` (đề thi tới ${fmtDate(dayBefore(rules[last + 1].effective))})` : '';
}

function classPage({ site, logo, news }, { cls, module, own }) {
  const critical = own.filter((q) => q.critical);
  return {
    path: `hang/${esc(cls.id)}/`,
    html: page({
      path: `hang/${esc(cls.id)}/`, site, logo, news,
      title: `Thi thử lý thuyết bằng lái hạng ${cls.name} online | Ôn thi bằng lái`,
      description: cut(`Thi thử lý thuyết bằng lái hạng ${cls.name} theo đúng cấu trúc đề sát hạch, bộ ${own.length} câu hỏi chính thức. ${cls.covers}.`, 160),
      crumbs: [['Các hạng bằng', 'hang/'], [`Hạng ${cls.name}`]],
      body: (up) => `<h1>Thi thử lý thuyết bằng lái hạng ${esc(cls.name)}</h1>
<p>${esc(cls.covers)}. Từ ${esc(cls.age)} tuổi.${cls.old.length ? ` Trước 2025 là hạng ${esc(cls.old.join(', '))}.` : ''}</p>
<div class="row"><a class="btn primary" href="${up}#/m/${esc(module.id)}/theory">${ICON.play}Thi thử hạng ${esc(cls.name)}</a><a class="btn" href="${up}#/m/${esc(module.id)}/learn">${ICON.cap}Học từ đầu</a></div>
<section class="panel" aria-labelledby="h-exam"><h2 id="h-exam">Đề thi lý thuyết</h2>
${module.rules.map((r, i) => `<p><b>${esc(ruleSpan(module.rules, i))}</b> (${esc(r.name)}): ${esc(ruleLine(r))}.</p>`).join('')}
<p class="muted">Bộ ${own.length} câu hỏi, chia theo chương:</p>
<ul class="q-list">${module.chapters.map((c) => `<li>${esc(c.name)} <span class="muted">${own.filter((q) => q.chapter === c.id).length} câu</span></li>`).join('')}</ul>
</section>
${critical.length ? `<section class="panel" aria-labelledby="h-crit"><h2 id="h-crit">${critical.length} câu điểm liệt hạng ${esc(cls.name)}${esc(criticalUntil(module.rules))}</h2>
<ol class="q-list">${critical.map((q) => `<li><a href="${up}cau-hoi/${esc(bankNo(q))}/"><b>Câu ${esc(bankNo(q))}.</b> ${esc(q.text)}</a></li>`).join('')}</ol></section>` : ''}`,
    }),
  };
}

function classesPage({ site, logo, news, classes }, using) {
  const names = using.map(({ cls }) => cls.name).join(', ');
  return {
    path: 'hang/',
    html: page({
      path: 'hang/', site, logo, news,
      title: `Thi thử lý thuyết ${using.length} hạng bằng lái xe | Ôn thi bằng lái`,
      description: cut(`Thi thử lý thuyết sát hạch bằng lái hạng ${names}, theo đúng cấu trúc đề của từng hạng.`, 160),
      crumbs: [['Các hạng bằng']],
      body: (up) => `<h1>Thi thử lý thuyết theo hạng bằng</h1>
${classes.groups.map((g) => {
    const list = using.filter(({ cls }) => cls.group === g.id);
    return list.length ? `<section aria-labelledby="g-${esc(g.id)}"><h2 class="section-h" id="g-${esc(g.id)}">${esc(g.name)}</h2><ul class="q-list">${list.map(({ cls }) => `<li><a href="${up}hang/${esc(cls.id)}/"><b>Hạng ${esc(cls.name)}</b> <span class="muted">${esc(cls.covers)}</span></a></li>`).join('')}</ul></section>` : '';
  }).join('')}`,
    }),
  };
}

/** Every page for Google from the catalog's modules (own questions) and classes.json; `logo` is the brand SVG; `news` (config.json) adds Tin tức to the menu. Nothing depends on the build day. */
export function sitePages({ modules, classes, site, logo, news }) {
  const bankModule = modules.find((m) => m.id === BANK);
  const bank = bankModule.questions;
  const using = classes.classes.map((cls) => ({ cls, module: modules.find((m) => m.id === cls.id) })).filter((c) => c.module).map((c) => ({ ...c, own: c.module.questions }));
  const ctx = { bank, chapters: bankModule.chapters, bankRules: bankModule.rules, using, site, logo, news, classes };
  return [
    bankPage(ctx),
    ...ctx.chapters.map((c) => chapterPage(ctx, c)),
    ...bank.map((q, i) => questionPage(ctx, q, i)),
    classesPage(ctx, using),
    ...using.map((c) => classPage(ctx, c)),
  ];
}

/** sitemap.xml: the home page and every page path. */
export function sitemap(paths, site) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...paths].map((p) => `<url><loc>https://${site}/${p}</loc></url>`).join('\n')}
</urlset>
`;
}

export const robots = (site) => `User-agent: *\nAllow: /\nSitemap: https://${site}/sitemap.xml\n`;
