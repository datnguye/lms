import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = String(Number(process.env.E2E_PORT ?? 4399) + 1);
const URL = `http://127.0.0.1:${PORT}/`;
const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const QUESTIONS = JSON.parse(fs.readFileSync(path.join(DATA, 'b/questions.json'), 'utf8'));
const A1 = JSON.parse(fs.readFileSync(path.join(DATA, 'a1/questions.json'), 'utf8'));
const SHOTS = process.env.GAME_SHOTS;
const GAME = '#/m/b/game';
const BOARD = '#game-board:not([hidden]) #game-go';
const ADS = { client: 'ca-pub-0000000000000000', slots: { catalog: '111', module: '222', study: '444', sim: '555' } };
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const AUDIO_SPY = 'window.__audio = []; const Real = window.AudioContext; window.AudioContext = class extends Real { constructor(...a) { super(...a); window.__audio.push(this); } };';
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

/** A fresh browser on the game page; `storage` is put into localStorage before the app starts; `Math.random` always gives `random` (0.99 puts no item on the road, 0 an ổ gà in lane 1 every cruise). */
async function gamePage({ storage = {}, ads = false, hash = GAME, random = 0.99, ...options } = {}) {
  const context = await browser.newContext(options);
  if (ads) await context.route('**/config.json', (route) => route.fulfill({ json: { data: 'lms-data/', ads: ADS } }));
  await context.route(/googlesyndication\.com/, (route) => route.abort());
  await context.addInitScript(`${AUDIO_SPY} Math.random = () => ${random}; if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [k, v] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(k, JSON.stringify(v)); }`);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(URL + hash);
  await page.waitForSelector('.loading', { state: 'detached' });
  return Object.assign(page, { errors });
}

/** The question on the board, found in the bank by its verbatim text and options. */
async function boardQuestion(page, bank = QUESTIONS) {
  await page.waitForSelector(BOARD, { timeout: 15000 });
  const text = await page.textContent('.game-q-text');
  const options = await page.$$eval('.game-option-text', (nodes) => nodes.map((n) => n.textContent));
  const question = bank.find((q) => q.text === text && q.options.join('|') === options.join('|'));
  assert.ok(question, 'the board shows a bank question verbatim');
  return question;
}

const wrongOf = (q) => (q.answer % q.options.length) + 1;
const storageOf = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const live = (page) => page.textContent('#live');
const audioState = (page) => page.evaluate(() => window.__audio[0]?.state ?? 'none');

async function start(page) {
  await page.click('#game-start');
  await page.waitForSelector('.game-play');
}

/** Answer the board's question right or wrong with a number key pressed twice (steer, then go); returns the question. */
async function answer(page, right, bank = QUESTIONS) {
  const q = await boardQuestion(page, bank);
  const key = String(right ? q.answer : wrongOf(q));
  await page.keyboard.press(key);
  await page.keyboard.press(key);
  await page.waitForSelector('.game-verdict');
  return q;
}
const firstIs = (page, selector) => page.$eval(selector, (node) => node.firstElementChild.matches('.back-row') && Boolean(node.firstElementChild.querySelector('a[href$="/play"]')));

const weakDrill = (id, chosen) => [1, 2, 3].map((i) => ({ id, chosen, at: 1_700_000_000_000 + i }));

test('the module hub and Lý thuyết link to Trò chơi, which opens Chạy Bằng Lái; no ads and no consent bar there', async () => {
  const page = await gamePage({ ads: true, hash: '#/m/b' });
  assert.ok(await page.isVisible('.consent-bar'), 'the bar shows on the hub');
  await page.click('.hub-stats a[href="#/m/b/play"]');
  await page.waitForSelector('#play-game');
  assert.equal(await page.locator('.consent-bar, .ad-slot').count(), 0);
  await page.click('#play-game');
  await page.waitForSelector('#game-start');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'game-start', 'Bắt đầu chạy has the focus');
  assert.match(await page.textContent('.crumbs'), /Hạng B › Trò chơi › Chạy Bằng Lái/);
  assert.equal(await page.locator('.consent-bar, .ad-slot').count(), 0);
  assert.match(await page.textContent('.game-start'), /hết 3 mũ là hết lượt/);
  assert.match(await page.textContent('.game-start'), /Về đích khi đúng 20 câu trong một lượt/);
  assert.equal(await page.getAttribute('.game-map[href="#/m/b/game/pho-co"]', 'aria-current'), 'page');
  await page.click('.game-start .back-row a[href="#/m/b/play"]');
  await page.waitForSelector('#play-game');
  await page.goto(`${URL}#/m/b/theory`);
  await page.click('.weak-card a[href="#/m/b/play"]');
  await page.waitForSelector('#play-game');
  await page.goto(`${URL}${GAME}`);
  await page.waitForSelector('#game-start');
  assert.deepEqual((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations.map((v) => v.id), []);
  assert.deepEqual(page.errors, []);
});

test('a chapter map draws only its chapter, a locked or unknown map shows Chọn bản đồ', async () => {
  const MODULE = JSON.parse(fs.readFileSync(path.join(DATA, 'b/module.json'), 'utf8'));
  const chapter = MODULE.chapters.find((c) => /văn hóa/i.test(c.short));
  const ids = new Set(QUESTIONS.filter((q) => q.chapter === chapter.id).map((q) => q.text));
  const page = await gamePage({ hash: '#/m/b/game/lang-que' });
  assert.match(await page.textContent('.crumbs'), /Trò chơi › Làng quê/);
  await start(page);
  const q = await boardQuestion(page);
  assert.ok(ids.has(q.text), 'the first question is from Văn hóa');
  for (const hash of ['#/m/b/game/cao-toc', '#/m/b/game/nowhere']) {
    await page.goto(`${URL}${hash}`);
    await page.waitForSelector('.game-maps');
    assert.equal(await page.locator('#game-start').count(), 0, hash);
    assert.match(await page.textContent('.game-map.is-locked'), /Về đích 3 bản đồ khác để mở \(còn 3\)/);
  }
  assert.deepEqual(page.errors, []);
});

test('a run shows the question verbatim, answers by key, records the drill, loses a helmet on a wrong answer and steers with arrows', async () => {
  const page = await gamePage();
  await start(page);
  assert.equal(await page.locator('#tail').isVisible(), false, 'no footer while running');
  const q = await boardQuestion(page);
  assert.equal(await page.locator('.game-board [data-option]').count(), q.options.length);
  assert.equal(await page.getAttribute('#game-canvas', 'aria-hidden'), 'true');
  assert.match(await live(page), /^Câu 1$/);
  assert.deepEqual((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations.map((v) => v.id), []);
  assert.equal(await page.textContent('#game-goal'), 'Đích 0/20');
  await page.keyboard.press(String(q.answer));
  assert.equal(await page.locator('.game-option.here').getAttribute('data-option'), String(q.answer), 'the first press only steers');
  assert.equal(await page.locator('.game-verdict').count(), 0, 'and does not cross the gate, even in the lane the bike is in');
  assert.equal(await page.locator('.game-option.picked').getAttribute('data-option'), String(q.answer));
  assert.equal(await page.locator('.game-option.picked .game-pick-hint').innerText(), 'Chọn lại hoặc Space để đi');
  assert.equal(await live(page), `Đã chọn ${q.answer}. Chọn lại để đi.`);
  await page.keyboard.press(String(q.answer));
  await page.waitForSelector('.game-verdict.ok');
  assert.match(await live(page), /^✓ Đúng \+\d+/);
  assert.equal(await page.isVisible('#game-flash'), false, 'a plain right answer shows on the board only');
  assert.equal(await page.textContent('#game-goal'), 'Đích 1/20');
  assert.ok(Number(await page.textContent('#game-score')) >= 100);
  assert.deepEqual((await storageOf(page, 'lms:b:drill')).map((d) => [d.id, d.chosen]), [[q.id, q.answer]]);
  await page.waitForSelector('#game-board[hidden]', { state: 'attached' });
  const second = await boardQuestion(page);
  const lane = await page.locator('.game-option').evaluateAll((nodes) => nodes.findIndex((n) => n.classList.contains('here')));
  const target = lane === 0 ? 2 : lane;
  await page.keyboard.press(lane === 0 ? 'ArrowRight' : 'ArrowLeft');
  assert.equal(await page.locator('.game-option.here').getAttribute('data-option'), String(target));
  assert.match(await live(page), new RegExp(`^Làn ${target}$`));
  await page.keyboard.press('Space');
  await page.waitForSelector('.game-verdict');
  assert.equal((await storageOf(page, 'lms:b:drill'))[1].chosen, target);
  if (target !== second.answer) assert.equal(await page.getAttribute('#game-lives', 'aria-label'), 'Còn 2 mũ bảo hiểm');
  assert.deepEqual(page.errors, []);
});

test('a wrong answer by tapping an option costs a helmet', async () => {
  const page = await gamePage({ storage: { 'lms:b:pick': 'tt108-2026' }, viewport: { width: 390, height: 844 }, hasTouch: true });
  await start(page);
  const q = await boardQuestion(page);
  await page.click(`[data-option="${wrongOf(q)}"]`);
  assert.equal(await page.locator('.game-verdict').count(), 0, 'one tap steers to the lane');
  assert.equal(await page.locator('.game-option.picked .game-pick-hint').innerText(), 'Chạm lần nữa để đi');
  await page.click(`[data-option="${wrongOf(q)}"]`);
  await page.waitForSelector('.game-verdict.bad');
  assert.equal(await page.getAttribute('#game-lives', 'aria-label'), 'Còn 2 mũ bảo hiểm');
  assert.equal(await page.locator('#game-lives .lost').count(), 1);
  assert.match(await live(page), new RegExp(`✕ Sai, đáp án đúng là ${q.answer}. Còn 2 mũ bảo hiểm`));
});

test('Esc and a hidden tab pause the run, the reading time stands still, and only Chạy tiếp goes on', async () => {
  const page = await gamePage();
  await start(page);
  await boardQuestion(page);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#game-paused:not([hidden])');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'game-resume');
  assert.equal(await page.isVisible('#game-board'), false, 'the question is hidden while paused');
  const focused = () => page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'game-stop');
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'game-resume', 'Tab from Dừng chạy stays in the dialog');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focused(), 'game-stop');
  assert.equal(await page.$eval('header.top', (node) => node.inert), true, 'the header is out of reach');
  await page.keyboard.press('Shift+Tab');
  const bar = await page.getAttribute('#game-read', 'style');
  await page.waitForTimeout(600);
  assert.equal(await page.getAttribute('#game-read', 'style'), bar, 'the reading time does not run while paused');
  assert.deepEqual((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations.map((v) => v.id), []);
  await page.click('#game-resume');
  assert.equal(await page.isVisible('#game-paused'), false);
  assert.ok(await page.isVisible('#game-board'), 'and back once going on');
  assert.equal(await page.$eval('header.top', (node) => node.inert), false);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForSelector('#game-paused:not([hidden])');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(300);
  assert.ok(await page.isVisible('#game-paused'), 'never goes on by itself');
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
  assert.equal(await page.$eval('header.top', (node) => node.inert), true, 'a re-render while paused keeps the new header out of reach');
  await page.evaluate(() => { location.hash = '#/m/b/play'; });
  await page.waitForSelector('#play-game');
  assert.equal(await page.locator('[inert]').count(), 0, 'leaving while paused frees the skip link and the rest');
  assert.equal(await page.$eval('.skip', (node) => node.inert), false);
});

test('music starts on Bắt đầu chạy, suspends on pause and on mute, and mute is remembered', async () => {
  const page = await gamePage();
  assert.equal(await audioState(page), 'none', 'no sound before the learner starts');
  await start(page);
  await page.waitForFunction(() => window.__audio[0]?.state === 'running');
  await page.keyboard.press('p');
  await page.waitForFunction(() => window.__audio[0].state === 'suspended');
  await page.click('#game-resume');
  await page.waitForFunction(() => window.__audio[0].state === 'running');
  await page.keyboard.press('m');
  await page.waitForFunction(() => window.__audio[0].state === 'suspended');
  assert.equal(await page.getAttribute('#game-sound', 'aria-pressed'), 'false');
  assert.equal((await storageOf(page, 'lms:b:game')).muted, true);
  await page.click('#game-sound');
  await page.waitForFunction(() => window.__audio[0].state === 'running');
  await page.goto(`${URL}#/m/b/theory`);
  assert.equal(await page.locator('#h-weak').count(), 1);
});

test('Chờ tôi đọc xong: no reading time, the question waits for an answer', async () => {
  const page = await gamePage();
  assert.equal(await page.textContent('#game-untimed-hint'), 'Không giới hạn thời gian đọc: xe dừng trước vạch tới khi bạn bấm Đi ngay.');
  await page.check('#game-untimed');
  assert.equal((await storageOf(page, 'lms:b:game')).untimed, true);
  await start(page);
  const q = await boardQuestion(page);
  assert.equal(await page.locator('#game-read').count(), 0);
  await page.waitForTimeout(5000);
  assert.equal(await page.locator('.game-verdict').count(), 0, 'not answered by itself');
  await page.click('#game-go');
  await page.waitForSelector('.game-verdict');
  assert.equal(await page.isVisible('#game-more'), false, 'no answers-below pointer while the verdict shows');
  assert.equal((await storageOf(page, 'lms:b:drill')).length, 1);
  assert.ok(q);
});

test('three wrong answers end the run: Vì sao sai? explains each with Hỏi Google, Kỷ lục stays after a reload, Câu hay sai counts them', async () => {
  const page = await gamePage({ storage: { 'lms:b:pick': 'tt108-2026' } });
  await start(page);
  await answer(page, true);
  const missed = [];
  for (let i = 0; i < 3; i += 1) missed.push(await answer(page, false));
  await page.waitForSelector('#game-again', { timeout: 5000 });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'game-h');
  const text = await page.textContent('.game-over');
  assert.match(text, /Hết lượt[\s\S]*Hết mũ bảo hiểm\.[\s\S]*✓ Kỷ lục mới[\s\S]*Đúng 1\/4[\s\S]*Chuỗi dài nhất/);
  assert.equal(await page.textContent('#game-h'), 'Hết lượt');
  assert.ok(await firstIs(page, '.game-over'), 'Về trò chơi comes first on the end screen');
  assert.equal(await page.locator('.game-confetti').count(), 0);
  assert.equal(await page.locator('.game-miss').count(), 3);
  assert.deepEqual(await page.$$eval('.game-miss .q-text', (nodes) => nodes.map((n) => n.textContent)), missed.map((q) => q.text));
  assert.equal(await page.locator('.game-miss a[href*="google.com/"][target="_blank"]').count(), 3);
  assert.equal(await page.locator('.game-miss .explain').count(), missed.filter((q) => q.explain).length);
  assert.equal(await page.locator('.game-miss .verdict').count(), 6);
  assert.ok(await page.isVisible('#tail'), 'the footer is back');
  assert.equal(await page.locator('#ask-google').count(), 0, 'no repeated id');
  assert.deepEqual((await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations.map((v) => v.id), []);
  const { best } = await storageOf(page, 'lms:b:game');
  assert.ok(best >= 100);
  await page.reload();
  await page.waitForSelector('#game-start');
  assert.match(await page.textContent('.game-best'), new RegExp(`Kỷ lục ${best}`));
  await page.goto(`${URL}#/m/b/weak`);
  await page.waitForSelector('#h-weaklist');
  assert.match(await page.textContent('#h-weaklist'), /Câu hay sai \(3\)/);
  assert.deepEqual(page.errors, []);
});

test('a wrong critical question under a rule set with critical fails ends the run at once', async () => {
  const critical = QUESTIONS.find((q) => q.critical);
  const page = await gamePage({ storage: { 'lms:b:pick': 'tt12-2025', 'lms:b:drill': weakDrill(critical.id, wrongOf(critical)) } });
  assert.match(await page.textContent('.game-start'), /Sai câu điểm liệt là hết lượt ngay\./);
  await start(page);
  const q = await boardQuestion(page);
  assert.equal(q.id, critical.id, 'the weak question comes first');
  assert.match(await page.textContent('.game-board'), /⚠ Điểm liệt/);
  await page.keyboard.press(String(wrongOf(q)));
  await page.keyboard.press(String(wrongOf(q)));
  await page.waitForSelector('#game-again', { timeout: 5000 });
  assert.match(await page.textContent('.game-reason'), new RegExp(`Sai câu điểm liệt \\(câu ${q.id}\\): ở bài thi thật là trượt\\.`));
});

test('Dừng chạy ends the run from the pause screen', async () => {
  const page = await gamePage();
  await start(page);
  await page.keyboard.press('Escape');
  await page.click('#game-stop');
  await page.waitForSelector('#game-again');
  assert.match(await page.textContent('.game-reason'), /Bạn đã dừng chạy\./);
  assert.equal(await page.textContent('#game-h'), 'Đã dừng');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'game-h', 'the end heading has the focus');
  await page.click('#game-again');
  await page.waitForSelector('.game-play');
  assert.equal(await page.getAttribute('#game-lives', 'aria-label'), 'Còn 3 mũ bảo hiểm');
});

test('a run on a map adds its right answers to the total, keeps the map Kỷ lục and names the Gara item it opens', async () => {
  const page = await gamePage({ hash: '#/m/b/game/lang-que', storage: { 'lms:b:pick': 'tt108-2026', 'lms:b:game': { best: 5000, right: 49 } } });
  await start(page);
  await answer(page, true);
  await page.keyboard.press('Escape');
  await page.click('#game-stop');
  await page.waitForSelector('#game-again');
  assert.match(await page.textContent('.game-reason'), /Bạn đã dừng chạy\./);
  assert.deepEqual(await page.$$eval('.game-unlocked li', (nodes) => nodes.map((n) => n.textContent.trim())), ['Mở khóa: Xe ga']);
  assert.equal(await page.locator('.game-unlocked a[href="#/m/b/garage"]').count(), 1);
  assert.match(await page.textContent('.game-facts'), /✓ Kỷ lục mới/, 'the map\'s own Kỷ lục, not the module\'s 5.000');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lms:b:game')));
  assert.equal(saved.right, 50);
  assert.equal(saved.best, 5000);
  assert.ok(saved.maps['lang-que'].best > 0 && saved.maps['lang-que'].cleared === false);
  assert.deepEqual(page.errors, []);
});

test('reduced motion still plays, and nothing scrolls sideways at 320 px', async () => {
  const page = await gamePage({ reducedMotion: 'reduce', viewport: { width: 320, height: 640 } });
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(await sideways(), 0, 'start screen');
  await start(page);
  await answer(page, true);
  assert.equal(await sideways(), 0, 'run');
  await page.evaluate(() => { document.getElementById('game-score').textContent = '99.999'; document.getElementById('game-mult').textContent = '×3'; document.getElementById('game-level').textContent = 'Mức 10'; });
  assert.equal(await sideways(), 0, 'a 5-digit score and Mức 10 fit at 320 px');
  assert.ok(await page.$eval('#game-level', (node) => node.getClientRects().length === 1), 'Mức 10 stays on one line');
  const box = await page.locator('#game-board').boundingBox();
  const field = await page.locator('#game-field').boundingBox();
  assert.ok(box.height <= field.height * 0.68 + 1, 'the board takes at most 68% of the field');
  const buttons = await page.$$eval('.game-option, #game-pause, #game-sound', (nodes) => nodes.map((n) => n.getBoundingClientRect().height));
  assert.ok(buttons.every((h) => h >= 44), 'every control is at least 44 px tall');
  await page.keyboard.press('Escape');
  await page.click('#game-stop');
  await page.waitForSelector('#game-again');
  await page.click('#game-again');
  const go = await page.waitForSelector(BOARD);
  assert.ok(await go.$eval('.lbl', (n) => n.getBoundingClientRect().width <= 1), 'Đi ngay is an icon at 320 px');
  assert.equal(await go.evaluate((n) => n.textContent), 'Đi ngay', 'and keeps its name');
  assert.ok(await page.$eval('.game-board-head', (head) => head.getBoundingClientRect().height <= document.getElementById('game-go').getBoundingClientRect().height + 1), 'the board head stays on one line');
  await page.keyboard.press('Escape');
  await page.click('#game-stop');
  await page.waitForSelector('#game-again');
  assert.equal(await sideways(), 0, 'end screen');
  assert.deepEqual(page.errors, []);
});

test('on a phone the longest 4-answer question with an image shows every answer: a pointer scrolls to the ones below, and the keys help is the touch line only', async () => {
  const long = QUESTIONS.filter((q) => q.options.length === 4 && q.image).sort((x, y) => (y.text + y.options.join('')).length - (x.text + x.options.join('')).length)[0];
  const page = await gamePage({ storage: { 'lms:b:pick': 'tt108-2026', 'lms:b:drill': weakDrill(long.id, wrongOf(long)) }, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  assert.equal(await page.isVisible('.game-keys-board'), false, 'no keyboard help on a touch screen');
  assert.ok(await page.isVisible('#game-to-maps'));
  assert.ok(await firstIs(page, '.game-start'), 'Về trò chơi comes first on the start screen');
  await page.click('#game-to-maps');
  await page.waitForFunction(() => document.getElementById('game-maps-title').getBoundingClientRect().top < innerHeight);
  await page.evaluate(() => scrollTo(0, 0));
  await start(page);
  const q = await boardQuestion(page);
  assert.equal(q.id, long.id);
  await page.locator('.game-q-img').evaluate((img) => img.decode());
  await page.waitForTimeout(100);
  const below = () => page.$$eval('.game-option', (nodes) => { const bottom = document.getElementById('game-board').getBoundingClientRect().bottom; return nodes.filter((n) => n.getBoundingClientRect().top > bottom - 12).length; });
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'game-board-390-top.png') });
  if (await below()) {
    assert.ok(await page.isVisible('#game-more'), 'a pointer names the answers below');
    assert.match(await page.textContent('#game-more'), /^Còn đáp án [\d, ]+ bên dưới$/);
    const [more, board] = [await page.locator('#game-more').boundingBox(), await page.locator('#game-board').boundingBox()];
    assert.ok(more.y >= board.y + board.height, 'the pointer sits just under the board, not over the answers');
    await page.click('#game-more', { force: true });
    await page.waitForFunction(() => document.getElementById('game-more').hidden);
  }
  assert.equal(await below(), 0, 'every answer can be reached');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'game-board-390-bottom.png') });
  await page.$eval('#game-board', (board) => { board.scrollTop = 0; });
  await page.keyboard.press(String(wrongOf(q)));
  await page.keyboard.press(String(wrongOf(q)));
  await page.waitForSelector('.game-verdict');
  const shown = await page.$eval('.game-option.right', (node) => { const board = document.getElementById('game-board').getBoundingClientRect(); const box = node.getBoundingClientRect(); return box.top >= board.top - 1 && box.bottom <= board.bottom + 1; });
  assert.ok(shown, 'the verdict scrolls the right answer into view');
  assert.deepEqual(page.errors, []);
});

test('from 700 px up the question image sits to the right of the text and the answers', async () => {
  const sign = QUESTIONS.find((q) => q.image && q.options.length === 2);
  const page = await gamePage({ storage: { 'lms:b:pick': 'tt108-2026', 'lms:b:drill': weakDrill(sign.id, wrongOf(sign)) }, viewport: { width: 1024, height: 768 } });
  await start(page);
  assert.equal((await boardQuestion(page)).id, sign.id);
  await page.locator('.game-q-img').evaluate((img) => img.decode());
  const box = (selector) => page.$eval(selector, (el) => el.getBoundingClientRect().toJSON());
  const [img, text, options] = [await box('.game-q-img'), await box('.game-q-text'), await box('.game-options')];
  assert.ok(img.left >= text.right && img.left >= options.right, 'the image is right of the text and answers');
  assert.ok(img.top < options.bottom, 'beside them, not below');
  assert.deepEqual(page.errors, []);
});

test('a run that clears a map ends as Về đích! with a fanfare and confetti, and Bản đồ tiếp opens the next map', async () => {
  const page = await gamePage({ hash: '#/m/a1/game/lang-que', storage: { 'lms:a1:pick': 'tt108-2026' } });
  await page.clock.install();
  await start(page);
  for (let i = 0; i < 10; i += 1) {
    const reach = page.waitForSelector(BOARD, { timeout: 60000 });
    await page.clock.runFor(5000);
    await reach;
    await answer(page, true, A1);
  }
  await page.clock.runFor(3000);
  await page.waitForSelector('#game-again');
  assert.equal(await page.textContent('#game-h'), 'Về đích!');
  assert.match(await live(page), /^Về đích! /);
  assert.equal(await page.locator('.game-confetti[aria-hidden="true"]').count(), 1);
  const next = page.locator('a.btn.primary[href="#/m/a1/game/deo-nui"]');
  assert.match(await next.textContent(), /Bản đồ tiếp: Đèo núi/);
  assert.equal(await page.getAttribute('#game-again', 'class'), '');
  await next.click();
  await page.waitForSelector('#game-start');
  assert.match(await page.textContent('.crumbs'), /Đèo núi/);
  assert.deepEqual(page.errors, []);
});

/** Run the fake clock until the board asks, then answer it right or wrong. */
async function answerOnClock(page, right, bank = QUESTIONS) {
  const reach = page.waitForSelector(BOARD, { timeout: 60000 });
  await page.clock.runFor(5000);
  await reach;
  return answer(page, right, bank);
}

test('a combo that comes with a level-up shows both on the flash; the verdict and Mức name the new level and are read out', async () => {
  const page = await gamePage({ storage: { 'lms:b:pick': 'tt108-2026' } });
  await page.clock.install();
  await start(page);
  for (const right of [true, false, true, true]) await answerOnClock(page, right);
  await answerOnClock(page, true);
  assert.equal(await page.textContent('#game-flash'), 'Chuỗi 3! ×2 · Mức 2');
  assert.match(await page.textContent('.game-verdict'), /^✓ Đúng \+\d+ · Mức 2$/);
  assert.match(await live(page), /^✓ Đúng \+\d+ · Mức 2\. Chuỗi 3! ×2$/);
  assert.equal(await page.textContent('#game-level'), 'Mức 2');
  assert.equal(await page.textContent('#game-mult'), '×2');
  assert.deepEqual(page.errors, []);
});

test('reaching the map target mid-run flashes Về đích! ✓, and the end screen keeps Về đích! with the reason after a later loss', async () => {
  const page = await gamePage({ hash: '#/m/a1/game/lang-que', storage: { 'lms:a1:pick': 'tt108-2026', 'lms:a1:game': { best: 0, maps: { 'lang-que': { best: 100, cleared: false } } } } });
  await page.clock.install();
  await start(page);
  await answerOnClock(page, true, A1);
  await page.keyboard.press('Escape');
  await page.click('#game-stop');
  await page.waitForSelector('#game-again');
  assert.equal(await page.textContent('#game-h'), 'Đã dừng', 'short of the target');
  assert.match(await page.textContent('.game-facts'), /✓ Kỷ lục mớitrước: 100/, 'the new record names the one it beat');
  await page.click('#game-again');
  await page.waitForSelector('.game-play');
  let flashed = '';
  for (let i = 0; i < 10 && flashed !== 'Về đích! ✓'; i += 1) {
    await answerOnClock(page, true, A1);
    flashed = await page.textContent('#game-flash');
  }
  assert.equal(flashed, 'Về đích! ✓');
  assert.equal(await page.textContent('#game-goal'), 'Đích ✓ · đường thưởng');
  assert.equal(await page.locator('#game-again').count(), 0, 'mid-run, before the last question');
  assert.match(await live(page), /\. Về đích!$/);
  await page.keyboard.press('Escape');
  await page.click('#game-stop');
  await page.waitForSelector('#game-again');
  assert.equal(await page.textContent('#game-h'), 'Về đích!');
  assert.match(await page.textContent('.game-reason'), /Bạn đã dừng chạy\./);
  assert.equal(await page.locator('.game-confetti').count(), 1);
  assert.deepEqual(page.errors, []);
});

test('↑ is Đi ngay; a 40 px drag on the road changes lane; on a phone a tap on the road goes', async () => {
  const page = await gamePage();
  await start(page);
  await boardQuestion(page);
  const field = await page.locator('#game-field').boundingBox();
  const [x, y] = [field.x + field.width / 2, field.y + field.height - 20];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y);
  await page.mouse.up();
  assert.match(await live(page), /^Làn 1$/);
  await page.keyboard.press('ArrowUp');
  await page.waitForSelector('.game-verdict');
  const phone = await gamePage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  assert.match(await phone.textContent('.game-keys'), /chạm lần nữa hoặc chạm mặt đường để đi ngay/);
  await start(phone);
  const q = await boardQuestion(phone);
  const road = await phone.locator('#game-field').boundingBox();
  await phone.touchscreen.tap(road.x + road.width / 2, road.y + road.height - 20);
  await phone.waitForTimeout(300);
  assert.equal(await phone.locator('.game-verdict').count(), 0, 'a tap on the road before a pick does nothing');
  await phone.tap(`[data-option="${q.answer}"]`);
  await phone.touchscreen.tap(road.x + road.width / 2, road.y + road.height - 20);
  await phone.waitForSelector('.game-verdict.ok');
  assert.deepEqual([...page.errors, ...phone.errors], []);
});

test('at 390 and 320 px the crumbs of a long map name show whole, wrapping instead of scrolling sideways', async () => {
  const crumbsAt = async (width) => {
    const page = await gamePage({ hash: '#/m/b/game/dai-lo', viewport: { width, height: 844 } });
    assert.match(await page.textContent('.crumbs'), /Trò chơi › Đại lộ biển báo/);
    const crumbs = await page.$eval('.crumbs', (node) => ({ wide: node.scrollWidth - node.clientWidth, lines: Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)) }));
    assert.ok(crumbs.wide <= 0, `no sideways scroll at ${width} px`);
    assert.deepEqual(page.errors, []);
    return crumbs.lines;
  };
  assert.equal(await crumbsAt(390), 1);
  assert.ok(await crumbsAt(320) > 1, 'wraps at 320 px');
});

/** On the fake clock, ride from the answer into the cruise, where the ổ gà shows in lane 1, steer `steps` lanes and ride on until it reaches the bike. */
async function meetPothole(page, steps) {
  await page.clock.runFor(1600);
  assert.equal(await live(page), 'Ổ gà ở làn 1');
  const score = Number(await page.textContent('#game-score'));
  for (let i = 0; i < Math.abs(steps); i += 1) await page.keyboard.press(steps < 0 ? 'ArrowLeft' : 'ArrowRight');
  await page.clock.runFor(2500);
  return score;
}

test('between two questions an ổ gà shows and is read out; hitting it costs 50 points and the streak, steering away dodges it', async () => {
  const page = await gamePage({ random: 0, storage: { 'lms:b:pick': 'tt108-2026' } });
  await page.clock.install();
  await start(page);
  await answerOnClock(page, true);
  const before = await meetPothole(page, -3);
  assert.equal(await live(page), 'Vấp ổ gà −50 điểm, mất chuỗi');
  assert.equal(Number(await page.textContent('#game-score')), before - 50);
  assert.equal(await page.textContent('#game-mult'), '');
  await answerOnClock(page, true);
  const kept = await meetPothole(page, 3);
  assert.equal(await live(page), 'Đã né ổ gà');
  assert.equal(Number(await page.textContent('#game-score')), kept);
  assert.equal(await page.getAttribute('#game-lives', 'aria-label'), 'Còn 3 mũ bảo hiểm', 'no helmet lost on the road');
  assert.deepEqual(page.errors, []);
});

test('Chờ tôi đọc xong puts nothing on the road', async () => {
  const page = await gamePage({ random: 0, storage: { 'lms:b:game': { untimed: true } } });
  await page.clock.install();
  await start(page);
  await answerOnClock(page, true);
  await page.clock.runFor(4000);
  assert.doesNotMatch(await live(page), /ổ gà/i);
  assert.deepEqual(page.errors, []);
});
