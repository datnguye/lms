import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = process.env.E2E_PORT ?? '4399';
const URL = `http://127.0.0.1:${PORT}/`;
const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const QUESTIONS = JSON.parse(fs.readFileSync(path.join(DATA, 'b/questions.json'), 'utf8'));
const KEY = 'lms:b:exam';
let server;
let browser;

before(async () => {
  server = spawn(process.execPath, [path.join(ROOT, 'docs/mockup/tools/serve.mjs'), '--port', PORT, '--data', DATA], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  browser = await chromium.launch();
});

after(async () => {
  await browser.close();
  server.kill();
});

async function freshPage(options = {}) {
  const context = await browser.newContext(options);
  if (options.now) await context.addInitScript(`{ const T = ${options.now}; const R = Date; globalThis.Date = class extends R { constructor(...a) { super(...(a.length ? a : [T + (R.now() - START)])); } static now() { return T + (R.now() - START); } }; var START = R.now(); }`);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(URL);
  await page.waitForSelector('.loading', { state: 'detached' });
  return Object.assign(page, { errors });
}

async function startExam(page) {
  await page.click('a.btn.primary');
  await page.click('#start-exam');
  await page.waitForSelector('.q-text');
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
}

async function setExam(page, patch) {
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), ...value })), [KEY, patch]);
  await page.reload();
  await page.waitForSelector('.loading', { state: 'detached' });
}

const rightAnswers = (exam, except = []) => Object.fromEntries(exam.ids.filter((id) => !except.includes(id)).map((id) => [id, QUESTIONS[id - 1].answer]));
const wrongAnswer = (id) => (QUESTIONS[id - 1].answer % QUESTIONS[id - 1].options.length) + 1;

async function submit(page) {
  await page.click('#submit');
  await page.click('#dlg-submit');
  await page.waitForSelector('#h-verdict');
  return page.textContent('#main');
}

test('a learner takes an exam and only sees the verdict after submitting', async () => {
  const page = await freshPage();
  const exam = await startExam(page);
  assert.equal(exam.ids.length, 30);
  assert.equal(exam.criticalIds.length, 1);
  assert.match(await page.textContent('#main'), /Câu 1\/30/);
  assert.doesNotMatch(await page.textContent('#main'), /ĐẠT|Điểm liệt/);
  await page.click('input[data-answer="1"]');
  await page.keyboard.press('ArrowRight');
  assert.match(await page.textContent('#main'), /Câu 2\/30/);
  await setExam(page, { answers: rightAnswers(exam) });
  assert.match(await submit(page), /✓ ĐẠT[\s\S]*30\/30/);
  await page.click('#start-exam');
  await page.waitForSelector('.q-text');
  assert.match(await page.textContent('#main'), /Câu 1\/30/);
  assert.deepEqual(page.errors, []);
});

test('a wrong critical question fails a 29/30 exam', async () => {
  const page = await freshPage();
  const exam = await startExam(page);
  const [critical] = exam.criticalIds;
  await setExam(page, { answers: { ...rightAnswers(exam), [critical]: wrongAnswer(critical) } });
  assert.match(await submit(page), /KHÔNG ĐẠT[\s\S]*29\/30[\s\S]*Sai câu điểm liệt/);
});

test('26 right fails on score', async () => {
  const page = await freshPage();
  const exam = await startExam(page);
  const misses = exam.ids.filter((id) => !exam.criticalIds.includes(id)).slice(0, 4);
  await setExam(page, { answers: rightAnswers(exam, misses) });
  assert.match(await submit(page), /KHÔNG ĐẠT[\s\S]*26\/30[\s\S]*cần ít nhất 27/);
});

test('a reload resumes the exam and the timer submits when time runs out', async () => {
  const page = await freshPage();
  await startExam(page);
  await page.click('input[data-answer="2"]');
  await page.reload();
  assert.match(await page.textContent('#main'), /Đã trả lời 1\/30/);
  await setExam(page, { startedAt: Date.now() - 21 * 60 * 1000 });
  await page.waitForSelector('#h-verdict', { timeout: 10000 });
  assert.match(await page.textContent('#main'), /KHÔNG ĐẠT[\s\S]*Làm trong 20:00/);
  await page.click('a[href$="#/m/b"]');
  await page.waitForSelector('#h-hist');
  assert.match(await page.textContent('#main'), /20:00✕ Không đạt.*(Dưới 27 câu đúng|Sai câu điểm liệt)/);
  assert.ok(await page.$eval('#h-weak', (weak) => Boolean(weak.compareDocumentPosition(document.querySelector('#h-guide')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'Câu hay sai comes before the guide');
});

for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]]) {
  test(`the exam page fits a ${width}x${height} window on every question`, async () => {
    const page = await freshPage({ viewport: { width, height } });
    const exam = await startExam(page);
    for (let i = 0; i < exam.ids.length; i += 1) {
      const scroll = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth]);
      assert.ok(scroll[0] <= scroll[1] + 1 && scroll[2] <= scroll[3] + 1, `question ${i + 1}: page is ${scroll[2]}x${scroll[0]} in ${scroll[3]}x${scroll[1]}`);
      assert.ok(await page.isVisible('#next') && await page.isVisible('#submit'), `question ${i + 1}: controls off screen`);
      const pointed = await page.waitForFunction(() => {
        const body = document.querySelector('.q-body');
        const more = document.getElementById('more-below');
        const edge = body.getBoundingClientRect().bottom - (more.hidden ? 0 : more.offsetHeight + 8);
        const below = [...body.querySelectorAll('.option')].map((o, n) => (o.getBoundingClientRect().bottom > edge + 1 ? n + 1 : 0)).filter(Boolean);
        return !below.length || (!more.hidden && more.textContent.includes(`Còn đáp án ${below.join(', ')} bên dưới`));
      }, null, { timeout: 2000 }).then(() => true, () => false);
      assert.ok(pointed, `question ${i + 1}: an answer stays hidden without a pointer`);
      if (i < exam.ids.length - 1) await page.click('#next');
    }
  });
}

for (const [width, height] of [[320, 640], [360, 740]]) {
  test(`the phone exam bar stays one row at ${width}px and the strip shows the current question`, async () => {
    const page = await freshPage({ viewport: { width, height } });
    await startExam(page);
    await setExam(page, { current: 20 });
    const [bar, scrollWidth] = await page.evaluate(() => [document.querySelector('.exam-bar').getBoundingClientRect().height, document.documentElement.scrollWidth]);
    assert.ok(bar <= 48 && scrollWidth <= width, `bar ${bar}px tall, page ${scrollWidth}px wide`);
    const [strip, chip] = await Promise.all(['.nav-wrap', '.nav-wrap [aria-current]'].map((sel) => page.locator(sel).boundingBox()));
    assert.ok(chip.x >= strip.x && chip.x + chip.width <= strip.x + strip.width + 1, "question 21 off the strip");
  });
}

test('on a phone the question gets most of the screen and one bottom bar holds the navigation', async () => {
  const page = await freshPage({ viewport: { width: 390, height: 844 } });
  await startExam(page);
  assert.ok(!(await page.isVisible('header.top')));
  assert.equal(await page.getAttribute('.exam-back', 'href'), '#/m/b');
  const box = (sel) => page.locator(sel).boundingBox();
  const [body, prev, flag, next, strip] = await Promise.all(['.q-body', '#prev', '#flag', '#next', '.nav-wrap'].map(box));
  assert.ok(body.height / 844 >= 0.75 && body.width >= 380, `question area ${body.width}x${body.height}`);
  for (const b of [prev, flag, next]) assert.ok(b.width >= 44 && b.height >= 44 && Math.abs(b.y - prev.y) < 1, `control ${JSON.stringify(b)}`);
  assert.ok(strip.x > next.x && strip.y < prev.y + prev.height, 'number strip sits beside the arrows');
  assert.deepEqual(await Promise.all(['#prev', '#flag', '#next'].map((sel) => page.locator(sel).evaluate((el) => el.textContent.trim()))), ['← Câu trước', '⚐ Đánh dấu', 'Câu sau →']);
});

test('review shows one question at a time with the right answer, fits the window, and steps through wrong ones', async () => {
  const page = await freshPage({ viewport: { width: 390, height: 844 } });
  const exam = await startExam(page);
  const misses = exam.ids.slice(3, 5);
  await setExam(page, { answers: rightAnswers(exam, misses) });
  await submit(page);
  await page.click(`[data-review="4"]`);
  await page.waitForSelector('#rv-next');
  assert.match(await page.textContent('.q-num'), /Câu 5\/30/);
  assert.equal(await page.locator('.review-item, .q-body').count(), 1);
  assert.equal(await page.locator('.option.right').count(), 1);
  assert.equal(await page.locator('.nav-grid .right').count() + await page.locator('.nav-grid .wrong').count(), 30);
  await page.click('#only-wrong');
  await page.click('#rv-prev');
  assert.match(await page.textContent('.q-num'), /Câu 4\/30/);
  assert.ok(await page.isDisabled('#rv-prev'));
  const size = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
  assert.ok(size[0] <= size[1] + 1, `review page is ${size[0]} tall in ${size[1]}`);
});

test('the result can be shared as a 1080x1080 picture with the site address', async () => {
  const page = await freshPage();
  await page.addInitScript(() => {
    const drawn = [];
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) { drawn.push(String(text)); return fill.call(this, text, ...rest); };
    globalThis.drawnText = drawn;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    globalThis.drawnImages = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (...args) { globalThis.drawnImages += 1; return draw.apply(this, args); };
  });
  await page.reload();
  await page.waitForSelector('.loading', { state: 'detached' });
  const exam = await startExam(page);
  await setExam(page, { answers: rightAnswers(exam) });
  await submit(page);
  assert.equal(await page.locator('#share-result svg.icon').count(), 1);
  await page.click('#share-result');
  await page.waitForSelector('dialog[open] .share-img');
  assert.equal(await page.locator('#share-download svg.icon').count(), 1);
  for (const where of ['#share-result', 'dialog[open]']) assert.doesNotMatch(await page.textContent(where), /\p{Extended_Pictographic}/u, `emoji in ${where}`);
  const image = await page.$eval('.share-img', (img) => ({ alt: img.alt, src: img.src.slice(0, 22), width: img.naturalWidth, height: img.naturalHeight }));
  assert.deepEqual(image, { alt: 'Ảnh kết quả: Lý thuyết · Hạng B, đạt, 30/30 câu đúng', src: 'data:image/png;base64,', width: 1080, height: 1080 });
  const drawn = await page.evaluate(() => globalThis.drawnText.join(' | '));
  const goat = (await page.textContent('.bubble')).trim();
  assert.ok(drawn.replace(/ \| /g, ' ').includes(goat), 'the goat line is on the picture');
  assert.equal(await page.evaluate(() => globalThis.drawnImages), 2, 'the goat and the logo are drawn');
  assert.match(drawn, /Lý thuyết · Hạng B[\s\S]*ĐẠT[\s\S]*30\/30 câu đúng[\s\S]*Thông tư 12\/2025\/TT-BCA[\s\S]*Đúng 30\/30 câu và không sai câu điểm liệt\.[\s\S]*Ôn thi bằng lái \| thibanglai\.datnguye\.me/);
  assert.doesNotMatch(drawn, /http|www\./);
  assert.match(drawn, /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} · Làm trong 00:\d{2}/);
  assert.match(await page.textContent('#main'), /30\/30 câu đúng\s*Làm trong 00:\d{2}/);
  for (const id of exam.ids) assert.ok(!drawn.includes(QUESTIONS[id - 1].text.slice(0, 30)), `question ${id} is on the picture`);
  assert.equal(await page.locator('#share-native').count(), 0);
  assert.match(await page.textContent('dialog[open]'), /Trình duyệt này không chia sẻ ảnh thẳng được/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#share-download')]);
  assert.equal(download.suggestedFilename(), 'ket-qua-on-thi-bang-lai.png');
  assert.deepEqual(page.errors, []);
});

test('where files can be shared, the picture goes to the system share sheet', async () => {
  const page = await freshPage();
  await page.addInitScript(() => {
    globalThis.shared = [];
    navigator.canShare = (data) => Boolean(data?.files?.length);
    navigator.share = async (data) => { globalThis.shared.push(data.files.map((f) => [f.name, f.type])); };
  });
  await page.reload();
  await page.waitForSelector('.loading', { state: 'detached' });
  const exam = await startExam(page);
  await setExam(page, { answers: rightAnswers(exam, exam.criticalIds) });
  await submit(page);
  await page.click('#share-result');
  await page.waitForSelector('#share-native');
  assert.match(await page.getAttribute('.share-img', 'alt'), /không đạt, 29\/30 câu đúng/);
  await page.click('#share-native');
  await page.waitForFunction(() => globalThis.shared.length === 1);
  assert.deepEqual(await page.evaluate(() => globalThis.shared), [[['ket-qua-on-thi-bang-lai.png', 'image/png']]]);
});

test('a broken saved exam shows nothing running instead of crashing', async () => {
  const page = await freshPage();
  await startExam(page);
  await setExam(page, { rule: 'gone' });
  assert.match(await page.textContent('#main'), /Không có bài thi đang làm/);
  assert.deepEqual(page.errors, []);
});

test('a second tab cannot change or resubmit a submitted exam', async () => {
  const page = await freshPage();
  const exam = await startExam(page);
  await setExam(page, { answers: rightAnswers(exam) });
  const second = await page.context().newPage();
  await second.goto(`${URL}#/m/b/exam`);
  await second.waitForSelector('.q-text');
  await submit(page);
  await second.click('input[data-answer="1"]');
  await second.click('#submit').catch(() => {});
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('lms:b:history')));
  assert.equal(history.length, 1);
  assert.equal(history[0].correct, 30);
});

test('before 01/03/2027 the new rules are announced; after, the exam waits for a published draw', async () => {
  const before = await freshPage({ now: Date.parse('2027-02-28T09:00:00+07:00') });
  assert.match(await before.textContent('#main'), /Từ 01\/03\/2027 đề thi đổi: 50 câu trong 33 phút, đạt từ 45, bỏ câu điểm liệt/);
  const after = await freshPage({ now: Date.parse('2027-03-01T09:00:00+07:00') });
  await after.click('a.btn.primary');
  await after.waitForSelector('#h-rules');
  assert.match(await after.textContent('#main'), /Thông tư 108\/2026[\s\S]*Đang áp dụng[\s\S]*chưa công bố cấu trúc đề/);
  assert.ok(await after.isDisabled('button:has-text("Thi đề mới")'));
  assert.deepEqual(after.errors, []);
});

test('every history row opens that attempt\'s result and review', async () => {
  const page = await freshPage();
  const first = await startExam(page);
  await setExam(page, { answers: rightAnswers(first) });
  await submit(page);
  await page.click('#start-exam');
  await page.waitForSelector('.q-text');
  const second = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
  await setExam(page, { answers: rightAnswers(second, second.ids.slice(0, 5)) });
  await submit(page);
  await page.goto(`${URL}#/m/b`);
  await page.waitForSelector('#h-hist');
  const rows = page.locator('#h-hist ~ .table-wrap tbody a');
  assert.equal(await rows.count(), 2);
  await rows.nth(1).click();
  await page.waitForSelector('#h-verdict');
  assert.match(await page.textContent('#main'), /✓ ĐẠT[\s\S]*30\/30/);
  await page.click('a.btn[href$="/review"]');
  await page.waitForSelector('#rv-next');
  assert.match(await page.textContent('#main'), /Xem lại bài · 30\/30/);
  await page.click('a.btn[href*="/h/"]:not([href$="/review"])');
  await rows.first().waitFor({ state: 'detached' }).catch(() => {});
  await page.goto(`${URL}#/m/b`);
  await page.locator('#h-hist ~ .table-wrap tbody a').first().click();
  await page.waitForSelector('#h-verdict');
  assert.match(await page.textContent('#main'), /KHÔNG ĐẠT[\s\S]*25\/30/);
  assert.deepEqual(page.errors, []);
});

test('the history shows ten attempts at a time and more on demand', async () => {
  const page = await freshPage();
  await page.evaluate(() => localStorage.setItem('lms:b:history', JSON.stringify(Array.from({ length: 23 }, (_, i) => {
    const startedAt = 1_780_000_000_000 - i * 86_400_000;
    return { at: startedAt + 600_000, startedAt, rule: 'tt12-2025', correct: 0, total: 30, passed: false, failReason: 'score', passMark: 27, exam: { rule: 'tt12-2025', ids: Array.from({ length: 30 }, (_, n) => n + 1), criticalIds: [], answers: {}, startedAt, timedOut: false } };
  }))));
  await page.goto(`${URL}#/m/b`);
  await page.waitForSelector('#h-hist');
  const rows = page.locator('#h-hist ~ .table-wrap tbody tr');
  assert.match(await page.textContent('#h-hist'), /Lịch sử thi \(23 lần\)/);
  assert.equal(await rows.count(), 10);
  assert.equal(await page.textContent('#history-more'), 'Xem thêm 10 lần');
  await page.click('#history-more');
  assert.equal(await rows.count(), 20);
  assert.equal(await page.evaluate(() => document.activeElement.closest('tr') === document.querySelectorAll('#h-hist ~ .table-wrap tbody tr')[10]), true);
  assert.equal(await page.textContent('#live'), 'Đang hiện 20/23 lần thi');
  assert.equal(await page.textContent('#history-more'), 'Xem thêm 3 lần');
  await page.click('#history-more');
  assert.equal(await rows.count(), 23);
  assert.equal(await page.locator('#history-more').count(), 0);
  await page.goto(`${URL}#/`);
  await page.goto(`${URL}#/m/b`);
  await page.waitForSelector('#h-hist');
  assert.equal(await rows.count(), 10);
  assert.deepEqual(page.errors, []);
});

test('a question image opens larger in a dialog and closes with Escape', async () => {
  const page = await freshPage({ viewport: { width: 390, height: 844 } });
  const exam = await startExam(page);
  const withImage = exam.ids.findIndex((id) => QUESTIONS[id - 1].image);
  await page.click(`[data-goto="${withImage}"]`);
  await page.click('[data-zoom]');
  await page.waitForSelector('dialog[open] .zoom-img');
  await page.waitForFunction(() => ['.q-img', '.zoom-img'].every((s) => { const img = document.querySelector(s); return img.complete && img.naturalWidth > 0; }));
  const [small, large] = await page.evaluate(() => [document.querySelector('.q-img').getBoundingClientRect().width, document.querySelector('.zoom-img').getBoundingClientRect().width]);
  assert.ok(large > small, `zoomed ${large} is not larger than ${small}`);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('dialog[open]'), false);
  assert.deepEqual(page.errors, []);
});

test('answering and flagging update in place without rebuilding the question', async () => {
  const page = await freshPage({ viewport: { width: 390, height: 844 } });
  const exam = await startExam(page);
  const withImage = exam.ids.findIndex((id) => QUESTIONS[id - 1].image);
  await page.click(`[data-goto="${withImage}"]`);
  await page.evaluate(() => { document.querySelector('.q-img').dataset.marker = 'same'; });
  await page.click('input[data-answer="1"]');
  await page.click('#flag');
  const state = await page.evaluate((i) => ({
    marker: document.querySelector('.q-img')?.dataset.marker,
    chosen: [...document.querySelectorAll('.q-body .option')].map((o) => o.classList.contains('chosen')),
    answered: document.getElementById('answered').textContent,
    cell: document.querySelector(`[data-goto="${i}"]`).className,
    flag: document.getElementById('flag').getAttribute('aria-pressed'),
    flagLabel: document.querySelector('#flag .lbl')?.textContent.trim(),
    flagBox: ['prev', 'flag', 'next'].map((id) => document.getElementById(id).getBoundingClientRect()).map((r) => [r.left, r.right, r.width]),
    theme: document.getElementById('theme').textContent.trim(),
  }), withImage);
  const [prevBox, flagBox, nextBox] = state.flagBox;
  assert.equal(state.flagLabel, 'Bỏ đánh dấu');
  assert.ok(flagBox[2] <= 48 && flagBox[0] >= prevBox[1] && flagBox[1] <= nextBox[0], `flag button stays icon-only between the arrows: ${JSON.stringify(state.flagBox)}`);
  assert.equal(state.marker, 'same');
  assert.equal(state.chosen[0], true);
  assert.ok(state.chosen.slice(1).every((c) => !c));
  assert.equal(state.answered, '1/30');
  assert.match(state.cell, /answered/);
  assert.match(state.cell, /flagged/);
  assert.equal(state.flag, 'true');
  assert.match(state.theme, /^[☀☾]$/);
  assert.deepEqual(page.errors, []);
});

/** Stands in for adsbygoogle.js: every push fills each empty slot with an iframe, as AdSense does. */
const ADS_STUB = `window.__adsScript = true;
(() => {
  const queue = window.adsbygoogle;
  const fill = () => document.querySelectorAll('ins.adsbygoogle:not([data-filled])').forEach((ins, n) => {
    ins.dataset.filled = '1';
    const frame = document.createElement('iframe');
    frame.src = 'https://ad-frame.test/' + ins.dataset.adSlot + '?' + Date.now() + n;
    ins.append(frame);
  });
  queue.push = (...items) => { fill(); return Array.prototype.push.apply(queue, items); };
  fill();
})();`;
const ADS = { client: 'ca-pub-0000000000000000', slots: { catalog: '111', module: '222', result: '333', study: '444', sim: '555' } };

/** A page whose config enables ads, with every Google request stubbed and counted. */
async function adsPage(options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  const google = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await context.route('**/config.json', (route) => route.fulfill({ json: { data: 'lms-data/', ads: ADS } }));
  const frames = [];
  await context.route(/googlesyndication\.com/, (route) => { google.push(route.request().url()); return route.fulfill({ contentType: 'text/javascript', body: ADS_STUB }); });
  await context.route(/ad-frame\.test/, (route) => { frames.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<p>ad</p>' }); });
  await page.goto(URL);
  await page.waitForSelector('.loading', { state: 'detached' });
  return Object.assign(page, { errors, google, frames });
}

test('with ads configured, nothing from Google loads before a choice and the bar never shows on exam pages', async () => {
  const page = await adsPage();
  assert.ok(await page.isVisible('.consent-bar'));
  assert.equal(await page.locator('.ad-slot').count(), 0);
  await page.click('a.btn.primary');
  await page.click('#start-exam');
  await page.waitForSelector('.q-text');
  assert.equal(await page.isVisible('.consent-bar'), false);
  assert.deepEqual(page.google, []);
  assert.deepEqual(page.errors, []);
});

test('standard ads load non-personalized, only on content pages, one slot per page visit, none on the exam', async () => {
  const page = await adsPage();
  await page.click('[data-consent="standard"]');
  assert.equal(await page.isVisible('.consent-bar'), false);
  assert.equal(await page.locator('.ad-slot').count(), 0, 'the catalog is navigation, no ad there');
  await page.click('a.btn.primary');
  await page.waitForSelector('.ad-slot ins[data-ad-slot="222"]');
  assert.ok(await page.isVisible('.guide'), 'the module page carries the exam guide');
  assert.equal(await page.evaluate(() => window.adsbygoogle.requestNonPersonalizedAds), 1);
  assert.equal(page.google.length, 1);
  const pushes = await page.evaluate(() => window.adsbygoogle.length);
  await page.click('#theme');
  assert.equal(await page.evaluate(() => window.adsbygoogle.length), pushes, 'a re-render must not request again');
  await page.evaluate(() => { location.hash = '#/m/b/study/99'; });
  await page.waitForSelector('.empty');
  assert.equal(await page.locator('.ad-slot').count(), 0, 'no ad on an empty state');
  await page.evaluate(() => { location.hash = '#/m/b'; });
  await page.click('#start-exam');
  await page.waitForSelector('.q-text');
  assert.equal(await page.locator('.ad-slot').count(), 0);
  assert.equal(await page.isVisible('#tail'), false);
  assert.deepEqual(page.errors, []);
});

test('refusing after accepting reloads the page and leaves no Google script', async () => {
  const page = await adsPage();
  await page.click('[data-consent="personalized"]');
  await page.click('a.btn.primary');
  await page.waitForSelector('.ad-slot');
  assert.equal(await page.evaluate(() => window.adsbygoogle.requestNonPersonalizedAds), 0);
  await page.click('#ads-settings');
  await Promise.all([page.waitForEvent('load'), page.click('[data-consent="none"]')]);
  await page.waitForSelector('.loading', { state: 'detached' });
  assert.equal(await page.locator('.ad-slot').count(), 0);
  assert.equal(await page.evaluate(() => Boolean(window.__adsScript) || Boolean(document.querySelector('script[src*="googlesyndication"]'))), false);
  assert.equal(await page.isVisible('.consent-bar'), false);
});

test('the privacy page explains data use and offers the ad settings', async () => {
  const page = await adsPage({ viewport: { width: 390, height: 844 } });
  await page.click('.consent-bar a[href="#/privacy"]');
  await page.waitForSelector('.privacy');
  assert.match(await page.textContent('.privacy'), /chỉ nằm trong trình duyệt[\s\S]*Ảnh kết quả[\s\S]*tự chia sẻ hay tải về[\s\S]*cookie[\s\S]*Rút lại đồng ý/);
  assert.ok(await page.isVisible('.privacy #ads-settings'));
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(size[0] <= size[1] + 1);
});

test('re-rendering a page with an ad never reloads the ad', async () => {
  const page = await adsPage();
  await page.click('[data-consent="standard"]');
  await page.click('a.btn.primary');
  await page.click('a[href$="/study/1"]');
  await page.waitForSelector('#tail-ad iframe');
  await page.waitForTimeout(200);
  const loads = page.frames.length;
  await page.evaluate(() => { document.querySelector('#tail-ad iframe').dataset.marker = 'same'; });
  await page.click('#theme');
  await page.click('[data-reveal]');
  await page.click('#reveal-all');
  await page.waitForTimeout(200);
  assert.equal(page.frames.length, loads, 'the ad iframe loaded again without navigation');
  assert.equal(await page.evaluate(() => document.querySelector('#tail-ad iframe')?.dataset.marker), 'same');
  assert.equal(await page.getAttribute('#tail-ad ins', 'data-ad-slot'), '444');
  assert.deepEqual(page.errors, []);
});

test('weak questions gather misses across exams, drill them until mastered, and summarise chapters', async () => {
  const page = await freshPage({ viewport: { width: 390, height: 844 } });
  await page.click('a.btn.primary');
  await page.waitForSelector('#h-weak');
  assert.match(await page.textContent('#h-weak + *'), /có sau bài thi đầu tiên/);
  await page.click('#start-exam');
  await page.waitForSelector('.q-text');
  const exam = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
  const [miss] = exam.ids.filter((id) => !exam.criticalIds.includes(id));
  await setExam(page, { answers: { ...rightAnswers(exam, [miss]), [miss]: wrongAnswer(miss) } });
  await submit(page);
  await page.click('a[href$="/weak"]');
  await page.waitForSelector('#h-weaklist');
  assert.match(await page.textContent('#h-weaklist'), /Câu hay sai \(1\)/);
  assert.match(await page.textContent('.weak-list'), new RegExp(`Câu ${miss}[\\s\\S]*Sai 1/1 lần[\\s\\S]*Lần trước bạn chọn ${wrongAnswer(miss)}`));
  assert.ok(await page.locator('#h-chap ~ .table-wrap .rate').count() >= 1);
  const right = QUESTIONS[miss - 1].answer;
  await page.click(`[data-drill="${miss}"][data-n="${right}"]`);
  assert.match(await page.textContent('.weak-list'), /✓ Đúng/);
  await page.click('#drill-reset');
  await page.click(`[data-drill="${miss}"][data-n="${right}"]`);
  assert.match(await page.textContent('.weak-list'), /✓ Đã thuộc/);
  await page.reload();
  await page.waitForSelector('#h-weaklist');
  assert.match(await page.textContent('#main'), /Bạn đã thuộc mọi câu từng sai/);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(scrollWidth <= 390, `page ${scrollWidth}px wide`);
  assert.deepEqual(page.errors, []);
});

const MODULE_B = JSON.parse(fs.readFileSync(path.join(DATA, 'b/module.json'), 'utf8'));
const VOICE_COUNT = 2 + Object.keys(MODULE_B.simulator.voice.names).length + Object.keys(MODULE_B.simulator.voice.clips).length + 2 + 3;

async function openSim(page) {
  await page.click('a[href="#/m/b/sim"]');
  await page.waitForSelector('#h-course');
}

test('Sa hình opens from the catalog: course map, exercises with faults, every examiner line playable, no driving controls', async () => {
  const page = await freshPage({ viewport: { width: 390, height: 844 } });
  await openSim(page);
  assert.match(await page.textContent('h1'), /Sa hình · Hạng B/);
  assert.ok(await page.isVisible('svg.course[role="img"]'));
  assert.equal(await page.locator('.ex-pin').count(), 11);
  assert.equal(await page.locator('.ex-list > li').count(), 12);
  assert.match(await page.textContent('.course-note'), /Sân mẫu loại 2/);
  assert.match(await page.textContent('.notice[role="note"]'), /Từ 01\/03\/2027 sa hình đổi: thêm 3 lỗi chung, ngã tư dừng cách vạch tới 1000 mm/);
  await page.click('#ex-1 summary');
  assert.match(await page.textContent('#ex-1 .fault-table'), /−5/);
  assert.equal(await page.locator('.voice-list [data-play]').count(), VOICE_COUNT);
  assert.equal(await page.locator('.voice-list li:not(:has(button.play[aria-label^="Nghe: "]))').count(), 0);
  assert.match(await page.textContent('#h-voice ~ p'), /Piper .*CC BY 4\.0/);
  assert.equal(await page.locator('#main input:not([name="gearbox"]), #main [data-sig], #main .pedal').count(), 0, 'nothing on the page drives the car');
  assert.equal(await page.getAttribute('#sim-demo', 'href'), '#/m/b/sim/drive');
  await page.click('[data-play="start"]');
  assert.match(await page.textContent('#live'), /Bắt đầu: Bắt đầu thi\./);
  await page.click('[data-play="tut"]');
  assert.match(await page.textContent('#live'), /Tiếng tút/);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(scrollWidth <= 390, `page ${scrollWidth}px wide`);
  await page.click('#sim-demo');
  await page.waitForSelector('.drive-page .hud');
  assert.deepEqual(page.errors, []);
});

test('a number on the map and a row in the list highlight the same exercise in both', async () => {
  const page = await freshPage();
  await openSim(page);
  await page.click('[data-ex="7"]');
  assert.equal(await page.getAttribute('[data-ex="7"]', 'aria-pressed'), 'true');
  assert.ok(await page.locator('#ex-7.focus details[open]').count());
  assert.match(await page.textContent('#live'), /Bài 7: Ghép xe dọc vào nơi đỗ/);
  await page.click('#ex-3 summary');
  assert.equal(await page.getAttribute('[data-ex="3"]', 'aria-pressed'), 'true');
  assert.equal(await page.getAttribute('[data-ex="7"]', 'aria-pressed'), 'false');
  assert.equal(await page.locator('.ex-list > li.focus').count(), 1);
  assert.deepEqual(page.errors, []);
});

test('the gearbox is remembered per module; automatic marks bài 10 as not scored with the reason', async () => {
  const page = await freshPage();
  await openSim(page);
  assert.ok(await page.isChecked('input[name="gearbox"][value="manual"]'));
  await page.check('input[name="gearbox"][value="automatic"]');
  assert.match(await page.textContent('#ex-10 summary'), /Không chấm với xe số tự động/);
  assert.match(await page.textContent('#ex-10'), /QCVN 15:2026 2\.1\.15\.11/);
  await page.reload();
  await page.waitForSelector('#h-course');
  assert.ok(await page.isChecked('input[name="gearbox"][value="automatic"]'));
  assert.equal(await page.evaluate(() => localStorage.getItem('lms:b:gearbox')), '"automatic"');
  assert.deepEqual(page.errors, []);
});

test('the module page leads to Sa hình, and the Sa hình page carries one ad', async () => {
  const page = await adsPage();
  await page.click('[data-consent="standard"]');
  await page.click('a.btn.primary');
  await page.click('#h-simblock ~ a[href="#/m/b/sim"]');
  await page.waitForSelector('.ad-slot ins[data-ad-slot="555"]');
  assert.equal(await page.locator('.ad-slot').count(), 1);
  await page.evaluate(() => { location.hash = '#/m/b/sim/drive'; });
  await page.waitForSelector('.drive-page .hud');
  assert.equal(await page.locator('.ad-slot').count(), 0);
  assert.deepEqual(page.errors, []);
});

test('a module without sa hình says so with a way back, and the module page sums up sa hình', async () => {
  const page = await freshPage();
  await page.evaluate(() => { location.hash = '#/m/a1/sim'; });
  await page.waitForSelector('.empty');
  assert.match(await page.textContent('.empty'), /Module này chưa có sa hình\./);
  assert.equal(await page.getAttribute('.empty a', 'href'), '#/m/a1');
  assert.equal(await page.locator('.ad-slot').count(), 0);
  await page.evaluate(() => { location.hash = '#/m/b'; });
  await page.waitForSelector('#h-simblock');
  assert.match(await page.textContent('#h-simblock ~ p'), /^11 bài · 18 phút · đạt từ 80\/100$/);
  assert.deepEqual(page.errors, []);
});

const NO_WEBGL2 = 'const getContext = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === "webgl2" ? null : getContext.call(this, kind, ...rest); };';

/** Open Xem thi sa hình tự động on a fake clock; `hidden` skips drawing the stage while time runs fast. */
const RENDERER_REFUSED = 'let probes = 0; const getContext = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === "webgl2" && probes++ > 0 ? null : getContext.call(this, kind, ...rest); };';

async function openDrive({ viewport = { width: 1280, height: 800 }, webgl2 = true, init = webgl2 ? null : NO_WEBGL2, drive3d = null } = {}) {
  const context = await browser.newContext({ viewport });
  if (init) await context.addInitScript(init);
  if (drive3d) await context.route('**/drive-3d.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: drive3d(await response.text()) });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.clock.install();
  await page.goto(`${URL}#/m/b/sim`);
  await page.waitForSelector('#sim-demo');
  await page.click('#sim-demo');
  await page.waitForSelector('.drive-page .hud');
  const run = async (ms) => {
    const hide = await page.addStyleTag({ content: '#stage-view { display: none !important; }' });
    for (let left = ms; left > 0; left -= 10000) await page.clock.runFor(Math.min(10000, left));
    await hide.evaluate((node) => node.remove());
  };
  return Object.assign(page, { errors, run });
}

const guideNo = (page) => page.textContent('.ex-guide .ex-no');

/** Mark the 2D view, let `ms` pass, and say whether nothing redrew it. */
async function stillAfter(page, ms) {
  await page.evaluate(() => document.querySelector('#stage-view svg.course').setAttribute('viewBox', '0 0 1 1'));
  await page.clock.runFor(ms);
  return page.evaluate(() => document.querySelector('#stage-view svg.course').getAttribute('viewBox') === '0 0 1 1');
}

test('Xem thi sa hình tự động runs step by step in 3D, switches the guide card on each announcement, and offers only views, sound, speed and pause', async () => {
  const page = await openDrive();
  await page.waitForSelector('#stage-view canvas');
  assert.equal(await page.getAttribute('#stage-view', 'role'), 'img');
  assert.ok(await page.isVisible('.minimap'), 'the minimap shows behind the car');
  assert.match(await page.textContent('.hud'), /Điểm\s*100[\s\S]*Bài 1\/11/);
  assert.equal(await page.locator('#main input, #main select, #main [data-sig], #main .pedal').count(), 0, 'nothing on the page drives the car');
  await page.keyboard.press('m');
  assert.equal(await page.getAttribute('#drive-sound', 'aria-pressed'), 'false');
  assert.match(await page.textContent('#live'), /Tắt âm thanh máy chấm/);
  await page.run(3000);
  assert.match(await page.textContent('#demo-h'), /Thi sa hình tự động · Bước \d+\/\d+/);
  const early = await page.textContent('#demo-h');
  assert.match(await page.textContent('.heard'), /Xe số 17/);
  await page.run(12000);
  assert.notEqual(await page.textContent('#demo-h'), early);
  assert.equal(await guideNo(page), '2');
  assert.match(await page.textContent('.heard'), /Bài thi tiếp theo, bài thi dừng xe nhường đường cho người đi bộ/);
  await page.click('#demo-speed');
  assert.equal(await page.getAttribute('#demo-speed', 'aria-pressed'), 'true');
  assert.match(await page.textContent('#demo-speed'), /×2/);
  await page.run(8000);
  assert.equal(await guideNo(page), '3');
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('dialog #dlg-resume'));
  const paused = await page.textContent('#hud-time');
  await page.clock.runFor(4000);
  assert.equal(await page.textContent('#hud-time'), paused);
  await page.click('#dlg-resume');
  await page.run(3000);
  assert.notEqual(await page.textContent('#hud-time'), paused);
  await page.click('[data-cam="cabin"]');
  assert.ok(await page.isVisible('.cockpit #m-rear'));
  assert.ok(await page.isHidden('.minimap'), 'no minimap in the cabin');
  assert.equal(await page.getAttribute('[data-cam="cabin"]', 'aria-pressed'), 'true');
  await page.keyboard.press('c');
  assert.match(await page.textContent('#live'), /Góc nhìn Trên cao/);
  await page.clock.runFor(100);
  assert.match(await page.textContent('#gaps'), /Bánh trái tới vạch: .* · Bánh phải tới vạch: /);
  assert.ok(await page.isHidden('.minimap'), 'no minimap from above');
  await page.keyboard.press('c');
  assert.ok(await page.isVisible('.wheel-float .pedals-float'));
  await page.keyboard.press('m');
  assert.equal(await page.getAttribute('#drive-sound', 'aria-pressed'), 'true');
  assert.match(await page.textContent('#live'), /Bật âm thanh máy chấm/);
  await page.click('#drive-pause');
  await page.click('#dlg-drive-exit');
  await page.waitForSelector('#h-course');
  assert.equal(await page.locator('canvas').count(), 0, 'the WebGL canvas is gone after leaving');
  assert.deepEqual(page.errors.filter((e) => !/GPU stall|GL Driver/.test(e)), []);
});

test('without WebGL 2 the drive is shown from above in 2D, and it runs to the finish with Xem lại and Về sa hình', async () => {
  const page = await openDrive({ viewport: { width: 390, height: 844 }, webgl2: false });
  assert.match(await page.textContent('.no3d'), /Trình duyệt này không vẽ được 3D; đang dùng hình từ trên xuống\./);
  assert.ok(await page.isHidden('.cams'));
  assert.equal(await page.locator('.demo-hint').count(), 0);
  assert.equal(await page.locator('#stage-view svg.course #car-2d').count(), 1);
  assert.ok(await page.isHidden('.minimap'), 'no minimap on a portrait phone');
  await page.keyboard.press('m');
  await page.click('#demo-speed');
  await page.run(270000);
  assert.match(await page.textContent('.tutorial'), /✓ Xe đã thi trọn 11 bài\./);
  assert.match(await page.textContent('#live'), /✓ Xe đã thi trọn 11 bài\./);
  assert.match(await page.textContent('.hud'), /Bài 11\/11/);
  assert.equal(await stillAfter(page, 2000), true, 'a finished drive is not redrawn');
  await page.click('#demo-again');
  assert.match(await page.textContent('#demo-h'), /Bước 1\//);
  await page.click('#drive-pause');
  await page.click('#dlg-resume');
  await page.run(1000);
  assert.ok(!(await page.isVisible('dialog')));
  await page.evaluate(() => { location.hash = '#/m/b/sim'; });
  await page.waitForSelector('#h-course');
  assert.deepEqual(page.errors, []);
});

test('the drive opens with focus on Tạm dừng and pauses itself when the window loses focus or the page is hidden', async () => {
  const page = await openDrive({ webgl2: false });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'drive-pause');
  assert.ok(await page.isVisible('.minimap'), 'the 2D view keeps the minimap');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.ok(await page.isVisible('dialog #dlg-resume'));
  assert.equal(await stillAfter(page, 2000), true, 'a paused drive is not redrawn');
  await page.click('#dlg-resume');
  assert.equal(await stillAfter(page, 2000), false, 'a running drive is redrawn');
  await page.clock.runFor(100);
  assert.ok(!(await page.isVisible('dialog')));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.ok(await page.isVisible('dialog #dlg-resume'));
  assert.match(await page.textContent('#dlg-title'), /Tạm dừng/);
  assert.deepEqual(page.errors, []);
});

test('the hazard shows the siren banner, then the tút line, as words on the course and in aria-live; reduced motion keeps its lights still', async () => {
  const page = await openDrive({ webgl2: false });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('m');
  await page.click('#demo-speed');
  await page.run(100000);
  for (let i = 0; i < 20 && !(await page.textContent('#drive-hazard')); i += 1) await page.clock.runFor(500);
  assert.match(await page.textContent('#drive-hazard'), /Còi hú: tình huống nguy hiểm.*Phanh dừng · bật đèn khẩn cấp/);
  assert.equal(await page.getAttribute('#drive-hazard', 'role'), 'alert');
  const animations = await page.evaluate(() => [...document.querySelectorAll('.hz-light, .lamps li.blink')].map((el) => getComputedStyle(el).animationName));
  assert.ok(animations.length && animations.every((name) => name === 'none'), animations.join());
  for (let i = 0; i < 150 && (await page.textContent('#drive-hazard')); i += 1) await page.clock.runFor(100);
  assert.match(await page.textContent('#live'), /Tút · Tắt đèn khẩn cấp rồi đi tiếp/);
  assert.match(await page.textContent('#drive-toast'), /Tút · Tắt đèn khẩn cấp rồi đi tiếp/);
  assert.deepEqual(page.errors, []);
});

test('when the renderer gets no WebGL 2 context, or loses it, the drive goes on in 2D', async () => {
  const refused = await openDrive({ init: RENDERER_REFUSED });
  await refused.waitForSelector('#stage-view svg.course #car-2d');
  assert.ok(await refused.isHidden('.cams'));
  const lost = await openDrive();
  await lost.waitForSelector('#stage-view canvas');
  await lost.evaluate(() => document.querySelector('#stage-view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await lost.waitForSelector('#stage-view svg.course #car-2d');
  assert.match(await lost.textContent('.no3d'), /không vẽ được 3D/);
  assert.deepEqual(refused.errors, []);
  assert.deepEqual(lost.errors.filter((e) => !/GPU stall|GL Driver/.test(e)), []);
});

test('when drive-3d.js throws while running, or createView throws, the drive goes on in 2D and the error is reported', async () => {
  const broken = await openDrive({ drive3d: () => 'throw new Error("stub module");' });
  await broken.waitForSelector('#stage-view svg.course #car-2d');
  assert.ok(await broken.isHidden('.cams'));
  const throwing = await openDrive({ drive3d: (text) => text.replace('function createView({ course, roads, height, side }) {', '$& throw new Error("stub createView");') });
  await throwing.waitForSelector('#stage-view svg.course #car-2d');
  assert.match(await throwing.textContent('.no3d'), /không vẽ được 3D/);
  assert.ok(broken.errors.some((e) => /stub module/.test(e)) && throwing.errors.some((e) => /stub createView/.test(e)));
});

const FAKE_AUDIO = `window.audioLog = { made: 0, resumed: 0, sirens: [] };
class FakeParam { setValueAtTime() {} linearRampToValueAtTime() {} }
class FakeNode { constructor() { this.frequency = new FakeParam(); this.gain = new FakeParam(); } connect(node) { return node; } start(at) { this.from = at; } stop(at) { if (this.type === 'sawtooth' && this.to === undefined) { this.to = at; window.audioLog.sirens.push(at - this.from); } } }
window.Audio = class { play() { setTimeout(() => this.onended(), 1000); return Promise.resolve(); } pause() {} };
window.AudioContext = class { constructor() { window.audioLog.made += 1; this.state = 'suspended'; this.currentTime = 0; this.destination = {}; } resume() { window.audioLog.resumed += 1; this.state = 'running'; return Promise.resolve(); } createOscillator() { return new FakeNode(); } createGain() { return new FakeNode(); } };`;

test('the click that opens the drive unlocks the sound, and Xem tiếp after a pause in the siren plays the rest of it', async () => {
  const page = await openDrive({ webgl2: false, init: `${NO_WEBGL2}${FAKE_AUDIO}` });
  assert.deepEqual(await page.evaluate(() => [window.audioLog.made, window.audioLog.resumed]), [1, 1]);
  await page.click('#demo-speed');
  await page.run(90000);
  for (let i = 0; i < 200 && !(await page.evaluate(() => window.audioLog.sirens.length)); i += 1) await page.clock.runFor(250);
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('dialog #dlg-resume'));
  await page.click('#dlg-resume');
  for (let i = 0; i < 20 && (await page.evaluate(() => window.audioLog.sirens.length)) < 2; i += 1) await page.clock.runFor(50);
  const [whole, rest] = await page.evaluate(() => window.audioLog.sirens);
  assert.ok(Math.abs(whole - 5.02) < 1e-6 && rest > 3 && rest < whole, `${whole} ${rest}`);
  assert.deepEqual(page.errors, []);
});
