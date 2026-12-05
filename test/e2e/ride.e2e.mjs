import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = String(Number(process.env.E2E_PORT ?? 4399) + 5);
const URL = `http://127.0.0.1:${PORT}/`;
const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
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

async function ridePage(module, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.addInitScript(AUDIO_SPY);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${URL}#/m/${module}/ride`);
  await page.waitForSelector('#ride-start');
  return Object.assign(page, { errors });
}

const start = async (page) => {
  await page.click('#ride-start');
  await page.waitForSelector('#ride-play:not([hidden])');
};

const worldTransform = (page) => page.getAttribute('#ride-world', 'transform');

test('A1: pick an exercise and a speed, steer off the figure, and the result says why it failed', async () => {
  const page = await ridePage('a1');
  assert.ok(await page.evaluate(() => document.querySelector('main .back-row')?.compareDocumentPosition(document.querySelector('main h1')) === Node.DOCUMENT_POSITION_FOLLOWING));
  assert.match(await page.textContent('main .back-row'), /Về trò chơi/);
  assert.match(await page.textContent('#ride-intro'), /Chậm 4 km\/h/);
  assert.deepEqual(await page.$$eval('input[name="ride-no"]', (inputs) => inputs.map((i) => i.value)), ['1', '3']);
  assert.equal(await page.locator('#tail-ad .ad-slot, .consent-bar').count(), 0);
  await page.check('input[name="ride-no"][value="3"]');
  await page.check('input[name="ride-level"][value="3"]');
  await start(page);
  assert.equal(await page.isVisible('#tail'), false);
  assert.match(await page.textContent('#ride-title'), /^Bài 3/);
  assert.equal(await page.textContent('#ride-score'), '100 điểm');
  assert.deepEqual([await page.isVisible('.ride-keys'), await page.isVisible('.ride-touch')], [true, false]);
  await page.keyboard.down('ArrowRight');
  await page.waitForSelector('#ride-end:not([hidden])', { timeout: 15000 });
  await page.keyboard.up('ArrowRight');
  assert.match(await page.textContent('#ride-end h1'), /✕ Không đạt/);
  assert.match(await page.textContent('#ride-end'), /Đình chỉ/);
  assert.ok(await page.locator('.ride-faults li').count() >= 1);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ride-end-h');
  await page.waitForFunction(() => window.__audio.every((ac) => ac.state === 'suspended'));
  await page.click('#ride-again');
  await page.waitForSelector('#ride-play:not([hidden])');
  await page.keyboard.press('p');
  await page.click('#ride-stop');
  assert.equal(await page.isVisible('#ride-intro'), true);
  assert.equal(await page.evaluate(() => window.__audio.length), 1);
  assert.deepEqual(page.errors, []);
});

test('the view follows the vehicle; under reduced motion it stays north up', async () => {
  for (const [reducedMotion, turns] of [['no-preference', true], ['reduce', false]]) {
    const page = await ridePage('a1', { reducedMotion });
    await start(page);
    await page.waitForTimeout(300);
    const first = await worldTransform(page);
    await page.waitForTimeout(300);
    assert.notEqual(await worldTransform(page), first, reducedMotion);
    assert.equal(first.includes('rotate('), turns, reducedMotion);
  }
});

test('the tab hiding pauses the ride, which stands still until Chạy tiếp', async () => {
  const page = await ridePage('a1');
  await start(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForSelector('#ride-paused:not([hidden])');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ride-resume');
  assert.deepEqual(await page.evaluate(() => [document.querySelector('#ride-paused').getAttribute('role'), document.querySelector('#ride-paused').getAttribute('aria-modal'), document.querySelector('header').inert, document.querySelector('.ride-hud').inert, document.querySelector('#ride-live').inert]), ['dialog', 'true', true, true, false]);
  for (const [key, id] of [['Tab', 'ride-stop'], ['Tab', 'ride-resume'], ['Shift+Tab', 'ride-stop'], ['Shift+Tab', 'ride-resume']]) {
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => document.activeElement.id), id, key);
  }
  const held = await worldTransform(page);
  await page.waitForTimeout(400);
  assert.equal(await worldTransform(page), held);
  await page.click('#ride-resume');
  await page.waitForTimeout(300);
  assert.notEqual(await worldTransform(page), held);
  for (const key of ['p', 'Escape']) {
    await page.keyboard.press(key);
    assert.equal(await page.isVisible('#ride-paused'), true, key);
    await page.keyboard.press(key);
    assert.equal(await page.isVisible('#ride-paused'), false, key);
    assert.equal(await page.evaluate(() => document.querySelector('header').inert), false, key);
  }
  await page.keyboard.press('p');
  await page.click('#ride-stop');
  assert.equal(await page.isVisible('#ride-intro'), true);
  assert.equal(await page.evaluate(() => document.querySelector('header').inert), false);
});

test('Đường đi mẫu shows until hidden with its button or G; M mutes; holding the right half of the stage steers right', async () => {
  const page = await ridePage('a1', { hasTouch: true, viewport: { width: 390, height: 844 } });
  await start(page);
  assert.equal(await page.isVisible('.ride-keys'), false);
  assert.match(await page.textContent('.ride-touch'), /nửa trái hay nửa phải/);
  assert.equal(await page.locator('#ride-car image.ride-rider').count(), 1);
  assert.equal(await page.isVisible('.ride-ghost'), true);
  await page.click('#ride-ghost');
  assert.equal(await page.getAttribute('#ride-ghost', 'aria-pressed'), 'false');
  assert.equal(await page.isVisible('.ride-ghost'), false);
  await page.keyboard.press('g');
  assert.equal(await page.getAttribute('#ride-ghost', 'aria-pressed'), 'true');
  await page.keyboard.press('m');
  assert.equal(await page.getAttribute('#ride-sound', 'aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lms:a1:game')).muted), true);
  const box = await page.locator('#ride-stage').boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.ride-pad.right.on').count(), 1);
  await page.mouse.up();
  await page.waitForTimeout(50);
  assert.equal(await page.locator('.ride-pad.on').count(), 0);
});

test('B: bài 6 quanh co rides a car on the real course', async () => {
  const page = await ridePage('b');
  assert.deepEqual(await page.$$eval('input[name="ride-no"]', (inputs) => inputs.map((i) => i.value)), ['6']);
  await start(page);
  assert.equal(await page.locator('#ride-car .car').count(), 1);
  assert.match(await page.textContent('#ride-title'), /Bài 6 · Quanh co/);
});

test('a header swapped in while paused is walled off again; after Chạy tiếp the call does nothing', async () => {
  const page = await ridePage('a1');
  await start(page);
  await page.keyboard.press('p');
  const swapAndRewall = () => page.evaluate(async () => {
    const fresh = document.querySelector('header').cloneNode(true);
    fresh.inert = false;
    document.querySelector('header').replaceWith(fresh);
    (await import('./presentation/ride-page.js')).rewallRide();
    return document.querySelector('header').inert;
  });
  assert.equal(await swapAndRewall(), true);
  assert.equal(await page.isVisible('#ride-paused'), true);
  await page.click('#ride-resume');
  assert.equal(await swapAndRewall(), false);
  assert.equal(await page.evaluate(() => document.querySelector('header').inert), false);
});

test('at 320×844 the driving view drops Về trò chơi and fits the screen', async () => {
  const page = await ridePage('a1', { viewport: { width: 320, height: 844 } });
  await start(page);
  assert.equal(await page.isVisible('main .back-row'), false);
  const { scrollWidth, clientWidth, bottom } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, bottom: document.querySelector('#ride-play').getBoundingClientRect().bottom }));
  assert.ok(scrollWidth <= clientWidth, `${scrollWidth} > ${clientWidth}`);
  assert.ok(bottom <= 844, `driving view ends at ${bottom}`);
  await page.keyboard.press('p');
  await page.click('#ride-stop');
  assert.equal(await page.isVisible('main .back-row'), true);
});
