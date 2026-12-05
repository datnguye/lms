#!/usr/bin/env node
/** Assemble the static site into _site/ from src/web/, with .nojekyll and a CNAME of config.json's `site` for the gh-pages branch, plus the pages for Google built from lms-data (LMS_DATA, default ../lms-data) and the bank's pictures; the app itself fetches data at run time from config.json's URL.
 *  Run: npm run site */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { buildCatalog } from '../../../src/web/business/catalog.js';
import { BANK, fillServiceWorker, homeMeta, robots, sitePages, sitemap } from '../../../src/site/pages.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const OUT = path.join(ROOT, '_site');
const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/web/config.json'), 'utf8'));
const { site } = config;

const read = (...parts) => JSON.parse(fs.readFileSync(path.join(DATA, ...parts), 'utf8'));
const entries = read('index.json').map((id) => {
  const module = read(id, 'module.json');
  return { id, module, questions: read(module.bank ?? id, 'questions.json'), course: module.simulator ? read(id, module.simulator.course) : null };
});
const catalog = buildCatalog({ classes: read('classes.json'), entries });
if (catalog.refused.length) throw new Error(`lms-data refused: ${JSON.stringify(catalog.refused)}`);

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'src/web'), OUT, { recursive: true });
fs.cpSync(path.join(DATA, BANK, 'images'), path.join(OUT, 'hinh'), { recursive: true });
const appFiles = fs.readdirSync(path.join(ROOT, 'src/web'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(path.join(ROOT, 'src/web'), path.join(f.parentPath, f.name))).filter((f) => !['sw.js', 'ads.txt', 'assets/brand/og.png', 'assets/fonts/OFL.txt'].includes(f)).sort();
const head = (cwd) => execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
const version = `${head(ROOT)}-${head(DATA)}`;
fs.writeFileSync(path.join(OUT, 'sw.js'), fillServiceWorker(fs.readFileSync(path.join(ROOT, 'src/web/sw.js'), 'utf8'), { version, files: appFiles, data: config.data }));
const home = fs.readFileSync(path.join(ROOT, 'src/web/index.html'), 'utf8');
fs.writeFileSync(path.join(OUT, 'index.html'), home.replace('<!-- home-meta -->', homeMeta(site, home.match(/<meta name="description" content="([^"]*)">/)[1])));
const logo = fs.readFileSync(path.join(ROOT, 'src/web/index.html'), 'utf8').match(/<template id="logo">([\s\S]*?)<\/template>/)[1];
const pages = sitePages({ modules: catalog.modules, classes: catalog.classes, site, logo, news: config.news });
for (const { path: dir, html } of pages) {
  fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  fs.writeFileSync(path.join(OUT, dir, 'index.html'), html);
}
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sitemap(pages.map((p) => p.path), site));
fs.writeFileSync(path.join(OUT, 'robots.txt'), robots(site));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'CNAME'), `${site}\n`);
console.log(`_site/ ready for ${site}: ${pages.length} pages for Google`);
