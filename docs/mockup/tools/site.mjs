#!/usr/bin/env node
/** Assemble the static site into _site/ from src/web/, with CNAME and .nojekyll for the gh-pages branch; data is fetched at run time from config.json's URL.
 *  Run: npm run site [-- --cname host] */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const OUT = path.join(ROOT, '_site');
const { values } = parseArgs({ options: { cname: { type: 'string' } } });

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'src/web'), OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
if (values.cname) fs.writeFileSync(path.join(OUT, 'CNAME'), `${values.cname}\n`);
console.log(`_site/ ready${values.cname ? ` for ${values.cname}` : ''}`);
