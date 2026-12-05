import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { signPairs } from '../../src/web/business/sign-match.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = String(Number(process.env.E2E_PORT ?? 4399) + 3);
const URL = `http://127.0.0.1:${PORT}/`;
const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const PAIRS = signPairs(JSON.parse(fs.readFileSync(path.join(DATA, 'b/questions.json'), 'utf8')));
const BY_IMAGE = new Map(PAIRS.map((pair) => [pair.image, pair.id]));
const BY_TEXT = new Map(PAIRS.map((pair) => [pair.text, pair.id]));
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

/** Counts AudioContext suspends in `window.smSuspends`, so a test can see the sounds go quiet after the game. */
function spyOnSuspend() {
  window.smSuspends = 0;
  const suspend = AudioContext.prototype.suspend;
  AudioContext.prototype.suspend = function countedSuspend() {
    window.smSuspends += 1;
    return suspend.call(this);
  };
}

/** A bank where only the first `n` sign pairs still ask what a sign means, so the higher levels lack pairs. */
async function fewSigns(context, n) {
  const kept = new Set(PAIRS.slice(0, n).map((pair) => pair.id));
  const bank = JSON.parse(fs.readFileSync(path.join(DATA, 'b/questions.json'), 'utf8'));
  const trimmed = bank.map((q) => (BY_TEXT.has(q.options[q.answer - 1]) && !kept.has(q.id) ? { ...q, text: q.text.replace(/như thế nào/, 'ra sao') } : q));
  await context.route('**/b/questions.json', (route) => route.fulfill({ json: trimmed }));
}

async function openSigns(viewport = { width: 1280, height: 720 }, pairs = null, game = null) {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport });
  await context.addInitScript(spyOnSuspend);
  if (game) await context.addInitScript((value) => localStorage.setItem('lms:b:game', value), JSON.stringify(game));
  if (pairs) await fewSigns(context, pairs);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${URL}#/m/b/signs`);
  await page.waitForSelector('#signs');
  return Object.assign(page, { errors });
}

const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const card = (i) => `[data-sm-card="${i}"]`;

/** The question a face-up card belongs to, read from what it shows: the image file or the verbatim answer. */
async function identify(page, i) {
  const face = await page.$eval(`${card(i)} .sm-front`, (el) => el.querySelector('img')?.getAttribute('src') ?? el.querySelector('.sm-text').textContent.trim());
  return face.includes('/images/') ? BY_IMAGE.get(decodeURIComponent(face.split('/').pop())) : BY_TEXT.get(face);
}

/** Play like a person with a perfect memory: flip unseen cards two at a time, and match a card as soon as its partner was seen. */
async function solve(page) {
  const count = await page.locator('[data-sm-card]').count();
  const seen = new Map();
  const done = new Set();
  const flipAndRead = async (i) => {
    await page.click(card(i));
    if (await page.locator('#sm-done').count()) return null;
    const id = await identify(page, i);
    assert.ok(id, `card ${i} shows a pair of the bank`);
    return id;
  };
  for (let i = 0; i < count; i += 1) {
    if (done.has(i)) continue;
    const id = await flipAndRead(i);
    if (id === null) return;
    const partner = seen.get(id);
    if (partner !== undefined && partner !== i) { await page.click(card(partner)); done.add(i).add(partner); continue; }
    seen.set(id, i);
    let k = i + 1;
    while ([...seen.values()].includes(k) || done.has(k)) k += 1;
    if (k >= count) continue;
    const other = await flipAndRead(k);
    if (other === null) return;
    if (other === id) done.add(i).add(k);
    else if (seen.has(other)) { await page.click(card(seen.get(other))); await page.click(card(k)); done.add(seen.get(other)).add(k); }
    else seen.set(other, k);
  }
}

test('a learner matches every sign at level 1, sees the result and the best, and nothing lands in the drills', async () => {
  const page = await openSigns();
  assert.equal(await page.locator('.ad-slot, .consent-bar').count(), 0);
  assert.equal(await page.isVisible('#tail'), true, 'the footer shows on the level pick');
  assert.equal(await page.$eval('#main > :first-child', (el) => el.className), 'back-row');
  await page.click('[data-sm-level="1"]');
  assert.equal(await page.isVisible('#tail'), false, 'the footer hides during a ván');
  assert.equal(await page.locator('[data-sm-card]').count(), 12);
  assert.match(await page.textContent('#sm-matched'), /^0\/6$/);
  await page.click(card(0));
  assert.equal(await page.getAttribute(`${card(0)} .sm-back`, 'aria-hidden'), 'true');
  const alt = await page.$eval(`${card(0)} .sm-front`, (el) => el.querySelector('img')?.alt ?? null);
  if (alt !== null) assert.equal(alt, 'Hình biển báo, chưa ghép');
  await solve(page);
  await page.waitForSelector('#sm-done');
  const main = await page.textContent('#main');
  assert.match(main, /Ghép xong 6 cặp/);
  assert.equal(await page.textContent('.sm-record'), '★ Kỷ lục mới', 'a first Kỷ lục names no earlier one and repeats no score');
  await page.waitForFunction(() => window.smSuspends > 0);
  const saved = await stored(page, 'lms:b:game');
  assert.equal(Object.keys(saved.signs.best).join(), '1');
  assert.ok(saved.signs.best[1].moves >= 6);
  assert.equal(await stored(page, 'lms:b:drill'), null);
  assert.match(await page.textContent('.sm-end [data-sm-level="2"]'), /Lên mức 2/);
  await page.click('.sm-end [data-sm-level="2"]');
  assert.equal(await page.locator('[data-sm-card]').count(), 16);
  assert.match(await page.textContent('.sm-bar .tag'), /Mức 2/);
  assert.match(await page.textContent('#sm-matched'), /^0\/8$/);
  assert.deepEqual(page.errors, []);
});

test('a new Kỷ lục names the one it beat, once', async () => {
  const page = await openSigns(undefined, null, { signs: { best: { 1: { score: 5, seconds: 3599, moves: 99 } } } });
  await page.click('[data-sm-level="1"]');
  await solve(page);
  await page.waitForSelector('#sm-done');
  assert.equal(await page.textContent('.sm-record'), '★ Kỷ lục mới (trước: 5 điểm)');
  assert.doesNotMatch(await page.textContent('.sm-end'), /Kỷ lục:/);
  assert.deepEqual(page.errors, []);
});

test('the board works from the keyboard: arrows move between cards, Enter flips, M mutes', async () => {
  const page = await openSigns();
  await page.click('[data-sm-level="1"]');
  await page.focus(card(0));
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.smCard), '1');
  await page.keyboard.press('ArrowDown');
  const below = await page.evaluate(() => Number(document.activeElement.dataset.smCard));
  assert.ok(below > 1);
  await page.keyboard.press('Enter');
  assert.match(await page.getAttribute(card(below), 'class'), /\bup\b/);
  assert.match(await page.textContent('#live'), new RegExp(`Thẻ ${below + 1}`));
  await page.keyboard.press('m');
  assert.equal(await page.getAttribute('#sm-mute', 'aria-pressed'), 'false', 'Âm thanh is off');
  assert.match(await page.textContent('#live'), /Đã tắt tiếng/);
  assert.equal(await page.getAttribute('#sm-mute', 'aria-label'), 'Âm thanh');
  assert.equal((await stored(page, 'lms:b:game')).muted, true);
  assert.deepEqual(page.errors, []);
});

test('a wrong pair turns back face down and counts a move', async () => {
  const page = await openSigns();
  await page.click('[data-sm-level="1"]');
  let miss = null;
  for (let i = 0; i < 12 && miss === null; i += 2) {
    await page.click(card(i));
    await page.click(card(i + 1));
    if ((await identify(page, i)) !== (await identify(page, i + 1))) miss = i + 1;
  }
  assert.notEqual(miss, null);
  assert.equal(await page.textContent('#sm-moves'), String((miss + 1) / 2));
  await page.waitForFunction((sel) => !document.querySelector(sel).classList.contains('up'), card(miss));
  assert.equal(await page.$eval(`${card(miss)} .sm-front`, (el) => el.innerHTML), '');
  assert.deepEqual(page.errors, []);
});

test('level 1 fits a 390 × 844 phone: 4 columns of 3:4 cards, the HUD on one line, no scrolling', async () => {
  const page = await openSigns({ width: 390, height: 844 });
  await page.click('[data-sm-level="1"]');
  const layout = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.sm-card')].map((c) => c.getBoundingClientRect());
    const bar = [...document.querySelector('.sm-bar').children].map((el) => el.getBoundingClientRect());
    return {
      columns: new Set(cards.map((r) => Math.round(r.left))).size,
      ratio: cards[0].width / cards[0].height,
      lines: Math.max(...bar.map((r) => r.top)) < Math.min(...bar.map((r) => r.bottom)),
      bottom: Math.max(...cards.map((r) => r.bottom)),
      wide: document.documentElement.scrollWidth,
    };
  });
  assert.equal(layout.columns, 4);
  assert.ok(Math.abs(layout.ratio - 3 / 4) < 0.02, `ratio ${layout.ratio}`);
  assert.ok(layout.lines, 'the HUD is one line');
  assert.ok(layout.bottom <= 844, `cards end at ${layout.bottom}`);
  assert.equal(layout.wide, 390);
  assert.deepEqual(page.errors, []);
});

test('on a phone an open, unmatched text card shows its full text on a line above the grid', async () => {
  const page = await openSigns({ width: 390, height: 844 });
  await page.click('[data-sm-level="1"]');
  assert.equal(await page.isVisible('.sm-open-text'), false);
  let text = null;
  for (let i = 0; text === null; i += 1) {
    await page.waitForFunction(() => !document.querySelector('.sm-card.up:not(.matched)') || document.querySelectorAll('.sm-card.up:not(.matched)').length === 1);
    await page.click(card(i));
    const face = page.locator(`${card(i)}:not(.matched) .sm-text`);
    if (await face.count()) text = (await face.textContent()).trim();
  }
  assert.equal(await page.getAttribute('.sm-open', 'aria-hidden'), 'true');
  assert.ok(await page.isVisible('.sm-open-text'));
  assert.ok((await page.locator('.sm-open-text').allTextContents()).map((t) => t.trim()).includes(text));
  const grid = await page.$eval('.sm-grid', (el) => el.getBoundingClientRect().top);
  assert.ok(await page.$eval('.sm-open-text', (el, top) => el.getBoundingClientRect().bottom <= top, grid), 'above the grid');
  await page.setViewportSize({ width: 1024, height: 844 });
  assert.equal(await page.isVisible('.sm-open-text'), false, 'only on a phone');
  assert.deepEqual(page.errors, []);
});

test('a level the bank has too few sign pairs for is disabled and says how many it needs', async () => {
  const page = await openSigns(undefined, 7);
  assert.equal(await page.isDisabled('[data-sm-level="1"]'), false);
  for (const [level, need] of [[2, 8], [3, 10]]) {
    assert.equal(await page.isDisabled(`[data-sm-level="${level}"]`), true);
    assert.match(await page.textContent(`.sm-level:nth-child(${level}) .small`), new RegExp(`^Cần ${need} câu biển báo$`));
  }
  assert.deepEqual(page.errors, []);
});

test('at 320 px the HUD wraps instead of scrolling sideways', async () => {
  const page = await openSigns({ width: 320, height: 700 });
  await page.click('[data-sm-level="1"]');
  assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, document.querySelector('#sm-mute').getBoundingClientRect().right <= 320]), [320, true]);
  assert.deepEqual(page.errors, []);
});

test('on a phone the grid stays put while text cards open above it, and the open fronts pass axe', async () => {
  const page = await openSigns({ width: 390, height: 844 });
  await page.click('[data-sm-level="1"]');
  const top = () => page.$eval('.sm-grid', (el) => el.getBoundingClientRect().top);
  const before = await top();
  const texts = [];
  for (let i = 0; texts.length < 2 && i < 12; i += 1) {
    if (await page.locator('.sm-card.up:not(.matched)').count() === 2) await page.waitForFunction(() => document.querySelectorAll('.sm-card.up:not(.matched)').length < 2);
    await page.click(card(i));
    if (await page.locator(`${card(i)}:not(.matched) .sm-text`).count()) texts.push(i);
    assert.equal(await top(), before, `after card ${i}`);
  }
  assert.equal(await page.$eval('.sm-card.up .sm-front', (el) => getComputedStyle(el).overflowY), 'hidden');
  const { violations } = await new AxeBuilder({ page }).include('.sm-grid').analyze();
  assert.deepEqual(violations.map((v) => v.id), []);
  assert.deepEqual(page.errors, []);
});
