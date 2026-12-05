#!/usr/bin/env node
/** Assemble the static site into _site/ from src/web/, with .nojekyll and a CNAME of config.json's `site` for the gh-pages branch, plus the pages for Google built from lms-data (LMS_DATA, default ../lms-data) and the bank's pictures; the app itself fetches data at run time from config.json's URL.
 *  Run: npm run site */
import fs from 'node:fs';
import path from 'node:path';
import { buildCatalog } from '../../../src/web/business/catalog.js';
import { BANK, robots, sitePages, sitemap } from '../../../src/site/pages.js';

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
