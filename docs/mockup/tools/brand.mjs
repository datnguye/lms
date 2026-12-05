#!/usr/bin/env node
/** Render the home-screen icons and the link preview picture from the goat logo into src/web/assets/brand/.
 *  Run: npm run brand */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const BRAND = path.join(ROOT, 'src/web/assets/brand');
const FONTS = pathToFileURL(path.join(ROOT, 'src/web/assets/fonts')).href;
const LOGO = fs.readFileSync(path.join(BRAND, 'goat-licence.svg'), 'utf8').replace(/ width="32" height="32"/, ' width="100%" height="100%"');
const PAPER = '#fbf3e8';
const INK = '#141110';

const icon = (size, logoShare) => ({
  size: [size, size],
  html: `<div style="width:${size}px;height:${size}px;background:${PAPER};display:grid;place-items:center"><div style="width:${size * logoShare}px;height:${size * logoShare}px">${LOGO}</div></div>`,
});

const PREVIEW = {
  size: [1200, 630],
  html: `<style>@font-face{font-family:M;src:url(${FONTS}/montserrat-vietnamese.woff2)}@font-face{font-family:M;src:url(${FONTS}/montserrat-latin.woff2)}</style>
<div style="width:1200px;height:630px;background:${INK};color:${PAPER};font-family:M,sans-serif;display:flex;align-items:center;gap:60px;padding:0 70px;box-sizing:border-box">
  <div style="flex:none;width:300px;height:300px;background:${PAPER};border-radius:56px;display:grid;place-items:center"><div style="width:230px;height:230px">${LOGO}</div></div>
  <div><div style="font-size:76px;font-weight:800;line-height:1.05">Ôn thi bằng lái</div>
  <div style="font-size:34px;font-weight:700;margin-top:24px;color:#e08a7a;line-height:1.25">Thi thử lý thuyết mọi hạng, từ A1 tới DE</div>
  <div style="font-size:27px;font-weight:500;margin-top:16px;color:#b9aa9a;line-height:1.3">Bộ 600 câu chính thức, đề đúng cấu trúc, miễn phí</div></div>
</div>`,
};

const OUTPUTS = {
  'icon-192.png': icon(192, 0.78),
  'icon-512.png': icon(512, 0.78),
  'icon-maskable-512.png': icon(512, 0.6),
  'apple-touch-icon.png': icon(180, 0.78),
  'og.png': PREVIEW,
};

const browser = await chromium.launch();
for (const [file, { size: [width, height], html }] of Object.entries(OUTPUTS)) {
  const page = await browser.newPage({ viewport: { width, height } });
  const pageFile = path.join(os.tmpdir(), `lms-brand-${file}.html`);
  fs.writeFileSync(pageFile, `<!doctype html><meta charset="utf-8"><body style="margin:0">${html}</body>`);
  await page.goto(pathToFileURL(pageFile).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(BRAND, file) });
  await page.close();
  fs.rmSync(pageFile);
}
await browser.close();
console.log(`${Object.keys(OUTPUTS).join(', ')} → src/web/assets/brand/`);
