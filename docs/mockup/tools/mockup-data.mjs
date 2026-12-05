#!/usr/bin/env node
/** Write docs/mockup/data/modules.js from an lms-data checkout (LMS_DATA, default ../lms-data) so the mockup opens from file://. */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const MODULES = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const OUT = path.join(ROOT, 'docs/mockup/data/modules.js');

const read = (id, file) => JSON.parse(fs.readFileSync(path.join(MODULES, id, file), 'utf8'));
const modules = JSON.parse(fs.readFileSync(path.join(MODULES, 'index.json'), 'utf8'))
  .map((id) => ({ ...read(id, 'module.json'), id, questions: read(id, 'questions.json') }))
  .sort((a, b) => a.order - b.order);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `window.LMS_DATA_BASE = ${JSON.stringify(path.relative(path.dirname(path.dirname(OUT)), MODULES) + '/')};\nwindow.LMS_MODULES = ${JSON.stringify(modules)};\nwindow.LMS_CLASSES = ${JSON.stringify(JSON.parse(fs.readFileSync(path.join(MODULES, 'classes.json'), 'utf8')))};\n`);
console.log(`${modules.length} modules, ${modules.reduce((n, m) => n + m.questions.length, 0)} questions → ${path.relative(ROOT, OUT)}`);
