import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = String(Number(process.env.E2E_PORT ?? 4399) + 4);
const URL = `http://127.0.0.1:${PORT}/`;
const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const KEY = 'lms:b:game';
const SAVED = { best: 12000, right: 60, cleared: [], unlocks: { bike: 'xe-so', outfit: 'mu-do', trail: 'khong', seen: [] } };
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

async function openAt(hash, saved = SAVED) {
  const context = await browser.newContext();
  await context.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, [KEY, JSON.stringify(saved)]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${URL}${hash}`);
  await page.waitForSelector('.loading', { state: 'detached' });
  return Object.assign(page, { errors });
}

const savedGame = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
const painted = (page) => page.evaluate(() => [...document.querySelectorAll('canvas[data-sprite]')].every((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v)));

test('Trò chơi lists every game with its state, and Gara opens from it', async () => {
  const page = await openAt('#/m/b/play');
  for (const id of ['game', 'daily', 'signs', 'ride', 'garage']) assert.equal(await page.locator(`#play-${id}`).count(), 1, id);
  assert.match(await page.textContent('#play-game'), /Kỷ lục 12\.000 điểm/);
  assert.match(await page.textContent('#play-daily'), /Hôm nay chưa làm/);
  assert.match(await page.textContent('#play-garage'), /Đã mở 6\/17 món · 3 món mới/);
  assert.equal(await page.locator('.consent-bar').count(), 0);
  await page.click('#play-garage');
  await page.waitForSelector('.garage-hero');
  assert.ok(page.url().endsWith('#/m/b/garage'));
  assert.deepEqual(page.errors, []);
});

test('Gara: open items have Chọn, locked ones say how to open them; a choice is saved and kept after reload', async () => {
  const page = await openAt('#/m/b/garage');
  assert.ok(await painted(page));
  assert.equal(await page.locator('[data-garage="mo-to"]').count(), 0);
  const moto = page.locator('.garage-item.locked', { hasText: 'Mô tô phân khối lớn' });
  assert.match(await moto.textContent(), /Chưa mở\. Đạt kỷ lục 20\.000 điểm ở Chạy Bằng Lái/);
  assert.doesNotMatch(await moto.textContent(), /còn/);
  assert.equal(await moto.locator('.garage-progress span').textContent(), '12.000/20.000');
  assert.deepEqual(await moto.locator('.garage-progress progress').evaluate((bar) => [bar.value, bar.max]), [12000, 20000]);
  assert.match(await page.locator('.garage-item', { hasText: 'Xe ga' }).textContent(), /Mới/);
  await page.click('[data-garage="xe-ga"]');
  await page.waitForSelector('.garage-item.current:has-text("Xe ga")');
  assert.equal((await savedGame(page)).unlocks.bike, 'xe-ga');
  assert.equal(await page.locator('.garage-item .tag.new').count(), 3, 'Mới stays for the whole visit');
  await page.reload();
  await page.waitForSelector('.garage-hero');
  assert.equal(await page.locator('.garage-item .tag.new').count(), 0, 'a new visit: already seen');
  assert.match(await page.textContent('.garage-look'), /Xe ga/);
  assert.match(await page.locator('.garage-item.current', { hasText: 'Xe ga' }).textContent(), /✓ Đang dùng/);
  assert.deepEqual(page.errors, []);
});

test('Gara: Về trò chơi comes first, and the Trò chơi page no longer counts the items seen there as new', async () => {
  const page = await openAt('#/m/b/garage');
  assert.ok(await page.evaluate(() => document.querySelector('main .back-row')?.compareDocumentPosition(document.querySelector('main h1')) === Node.DOCUMENT_POSITION_FOLLOWING));
  await page.click('main .back-row a');
  await page.waitForSelector('#play-garage');
  assert.doesNotMatch(await page.textContent('#play-garage'), /món mới/);
  assert.deepEqual(page.errors, []);
});

test('Gara: a saved choice that is still locked falls back to the starting item', async () => {
  const page = await openAt('#/m/b/garage', { ...SAVED, unlocks: { bike: 'mo-to', outfit: 'mu-ca-ham', trail: 'cau-vong' } });
  assert.match(await page.textContent('.garage-look'), /Xe số.*Mũ bảo hiểm đỏ.*Không vệt/s);
});
