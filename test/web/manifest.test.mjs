import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const WEB = path.join(import.meta.dirname, '../../src/web');
const manifest = JSON.parse(fs.readFileSync(path.join(WEB, 'manifest.webmanifest'), 'utf8'));
const pngSize = (file) => { const png = fs.readFileSync(path.join(WEB, file)); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };

test('the manifest has what Chrome needs to install: name, start, standalone, 192 and 512 px icons, a maskable one', () => {
  assert.equal(manifest.name, 'Ôn thi bằng lái');
  assert.ok(manifest.short_name.length <= 12);
  assert.deepEqual([manifest.start_url, manifest.scope, manifest.display, manifest.lang], ['./', './', 'standalone', 'vi']);
  assert.deepEqual(manifest.icons.map((i) => [i.sizes, i.purpose ?? 'any']), [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]);
});

test('every icon is a PNG of its stated size; the home-screen icon and the preview picture exist at their sizes', () => {
  for (const icon of manifest.icons) assert.deepEqual(pngSize(icon.src), icon.sizes.split('x').map(Number), icon.src);
  assert.deepEqual(pngSize('assets/brand/apple-touch-icon.png'), [180, 180]);
  assert.deepEqual(pngSize('assets/brand/og.png'), [1200, 630]);
});

test('the home page links the manifest, the home-screen icon and the theme colour', () => {
  const home = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  for (const part of ['<link rel="manifest" href="manifest.webmanifest">', '<link rel="apple-touch-icon" href="assets/brand/apple-touch-icon.png">', `<meta name="theme-color" content="${manifest.theme_color}">`]) assert.ok(home.includes(part), part);
});
