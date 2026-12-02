#!/usr/bin/env node
/** Screenshot every mockup view and list layout, console and accessibility problems, then walk the journeys.
 *  Run: npm run shots [-- --only <view>] [-- --no-axe] */
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { JOURNEYS, VIEWS } from './mockup-routes.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const MOCKUP = pathToFileURL(path.join(ROOT, 'docs/mockup/lms.html')).href;
const OUT = path.join(ROOT, 'temp/shots');
const WIDTHS = [390, 1024, 1440];
const THEMES = ['dark', 'light'];
const AXE_WIDTH = 1024;
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const LAYOUT_JS = fs.readFileSync(path.join(import.meta.dirname, 'mockup-layout.js'), 'utf8');
const shot = (name) => path.join(OUT, `${name}.png`);

async function openView(page, scenario, theme, route, clicks) {
  await page.goto('about:blank');
  await page.goto(`${MOCKUP}?scenario=${scenario}&theme=${theme}${route}`);
  await page.evaluate(() => document.fonts.ready);
  for (const selector of clicks) await page.click(selector);
  await page.waitForTimeout(150);
  await page.evaluate(() => scrollTo(0, 0));
}

async function axeProblems(page, label) {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  return violations.flatMap((v) => v.nodes.slice(0, 3).map((n) => `${label}: axe ${v.id} (${v.impact}): ${n.target} ${(n.failureSummary ?? '').slice(0, 150)}`));
}

async function shootViews(pages, only, runAxe) {
  const problems = [];
  for (const [name, scenario, route, clicks] of VIEWS.filter(([name]) => !only || name.includes(only))) {
    for (const theme of THEMES) {
      for (const width of WIDTHS) {
        const label = `${name}-${theme}-${width}`;
        const page = /^(drive|demo)/.test(name) ? pages.gpu : pages.plain;
        await page.setViewportSize({ width, height: 900 });
        await openView(page, scenario, theme, route, clicks);
        await page.screenshot({ path: shot(label), fullPage: true });
        problems.push(...(await page.evaluate(`(${LAYOUT_JS.trim()})()`)).map((p) => `${label}: ${p}`));
        if (runAxe && width === AXE_WIDTH) problems.push(...(await axeProblems(page, label)));
      }
    }
  }
  return problems;
}

const PHONES = [['phone-land', 844, 390], ['phone-port', 390, 844], ['phone-se', 667, 375], ['phone-short', 750, 320]];

async function shootPhones(browser, only) {
  const problems = [];
  for (const [kind, width, height] of PHONES) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    for (const [name, scenario, route, clicks, theme] of VIEWS.filter(([name]) => /^(drive|sim|demo)/.test(name) && (!only || name.includes(only))).flatMap((v) => ['dark', 'light'].map((th) => [...v, th]))) {
      const label = `${name}-${kind}${theme === 'light' ? '-light' : ''}`;
      await openView(page, scenario, theme, route, []);
      if (name !== 'drive-rotate' && (await page.isVisible('#portrait-ok'))) await page.click('#portrait-ok');
      for (const selector of clicks) await page.click(selector);
      await page.waitForTimeout(150);
      await page.screenshot({ path: shot(label) });
      problems.push(...(await page.evaluate(`(${LAYOUT_JS.trim()})()`)).map((p) => `${label}: ${p}`));
    }
    await context.close();
  }
  return problems;
}

async function step(page, problems, label, selector, action = 'click', value = '') {
  try {
    await page.waitForSelector(selector, { state: 'visible', timeout: 6000 });
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error;
    problems.push(`journey ${label}: \`${selector}\` never appeared`);
    await page.screenshot({ path: shot(`journey-fail-${label.replace('/', '-')}`), fullPage: true });
    return false;
  }
  if (action === 'fill') await page.fill(selector, value);
  else if (action === 'select') await page.selectOption(selector, value);
  else if (action !== 'see') await page.click(selector);
  return true;
}

async function walk(page, [name, scenario, route, steps], problems) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openView(page, scenario, 'dark', route, []);
  for (const [label, selector, ...rest] of steps) {
    if (selector.startsWith('route:')) {
      await page.evaluate((hash) => { location.hash = hash; }, selector.slice(6));
      await page.waitForTimeout(100);
    } else if (selector.startsWith('wait:')) {
      await page.waitForTimeout(Number(selector.slice(5)));
    } else if (selector.startsWith('absent:')) {
      if (await page.isVisible(selector.slice(7))) problems.push(`journey ${name}/${label}: \`${selector.slice(7)}\` shows but should not`);
    } else if (!(await step(page, problems, `${name}/${label}`, selector, ...rest))) {
      return;
    }
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot(`journey-${name}-end`), fullPage: true });
}

const { values } = parseArgs({ options: { only: { type: 'string' }, 'no-axe': { type: 'boolean' } } });
fs.mkdirSync(OUT, { recursive: true });
const problems = [];
const browser = await chromium.launch();
const gpuBrowser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const watch = (page) => { page.on('console', (message) => { if (message.type() === 'error') problems.push(`console: ${message.text()}`); }); page.on('pageerror', (error) => problems.push(`page error: ${error.message}`)); return page; };
const page = watch(await (await browser.newContext()).newPage());
const gpu = watch(await (await gpuBrowser.newContext()).newPage());
problems.push(...(await shootViews({ plain: page, gpu }, values.only, !values['no-axe'])));
problems.push(...(await shootPhones(gpuBrowser, values.only)));
if (!values.only) for (const journey of JOURNEYS) await walk(page, journey, problems);
await browser.close();
await gpuBrowser.close();
const unique = [...new Set(problems)];
unique.forEach((p) => console.log(p));
console.log(`${fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).length} screenshots in temp/shots; ${unique.length} problems`);
process.exitCode = unique.length ? 1 : 0;
