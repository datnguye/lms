#!/usr/bin/env node
/** Dev static server for src/web/. With --data <dir>, serves that lms-data checkout at /lms-data/ and points config.json at it.
 *  Run: npm start [-- --port 4321] [-- --data ../lms-data] */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const { values } = parseArgs({ options: { port: { type: 'string', default: '4321' }, data: { type: 'string' } } });
const DATA = values.data && path.resolve(values.data);

function resolve(urlPath) {
  let clean;
  try {
    clean = decodeURIComponent(urlPath.split('?')[0]);
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
  const [root, rest] = DATA && clean.startsWith('/lms-data/') ? [DATA, clean.slice('/lms-data/'.length)] : [path.join(ROOT, 'src/web'), clean.slice(1) || 'index.html'];
  const file = path.join(root, rest);
  return file.startsWith(root + path.sep) ? file : null;
}

http.createServer((req, res) => {
  if (DATA && req.url.split('?')[0] === '/config.json') {
    res.writeHead(200, { 'content-type': TYPES['.json'] }).end(JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(ROOT, 'src/web/config.json'), 'utf8')), data: 'lms-data/', ads: null, news: null }));
    return;
  }
  const file = resolve(req.url);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(Number(values.port), '127.0.0.1', () => console.log(`http://127.0.0.1:${values.port}/${DATA ? ` (data: ${DATA})` : ''}`));
