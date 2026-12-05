import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { voiceCatalogue } from '../../../src/web/business/catalog.js';
import { DATA, dataIds, readData } from '../../helpers.mjs';

const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const SAMPLE_RATES = [44100, 48000, 32000];

/** Walk the MPEG-1 Layer III frames after an ID3v2 tag: format, frame count, duration, and whether any frame carries sound. */
function readMp3(bytes) {
  let at = bytes.subarray(0, 3).toString('latin1') === 'ID3' ? 10 + ((bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9]) : 0;
  const found = { frames: 0, rates: new Set(), mono: true, sound: false, broken: false };
  while (at + 4 <= bytes.length) {
    const [b0, b1, b2, b3] = bytes.subarray(at, at + 4);
    const bitrate = BITRATES[b2 >> 4];
    const rate = SAMPLE_RATES[(b2 >> 2) & 3];
    if (b0 !== 0xff || (b1 & 0xfe) !== 0xfa || !bitrate || !rate) {
      found.broken = true;
      break;
    }
    const side = at + 4 + (b1 & 1 ? 0 : 2);
    const bigValues = ((bytes[side + 3] & 0x03) << 7) | (bytes[side + 4] >> 1);
    found.sound ||= bigValues > 0;
    found.mono &&= b3 >> 6 === 3;
    found.rates.add(rate);
    found.frames += 1;
    at += Math.floor((144000 * bitrate) / rate) + ((b2 >> 1) & 1);
  }
  return { ...found, seconds: (found.frames * 1152) / [...found.rates][0] };
}

for (const id of dataIds) {
  const module = readData(id, 'module.json');
  if (!module.simulator?.voice) continue;
  const folder = path.join(DATA, id, 'voice');
  const catalogue = voiceCatalogue(module.simulator, readData(id, module.simulator.course).car);

  test(`lms-data/${id}/voice has exactly one file per line of the voice catalogue`, () => {
    assert.deepEqual(fs.readdirSync(folder).sort(), catalogue.map((clip) => `${clip.id}.mp3`).sort());
  });

  for (const clip of catalogue) {
    test(`lms-data/${id}/voice/${clip.id}.mp3 is mono 44.1 kHz MP3, decodable, 0.3–8 s, not silent`, () => {
      const mp3 = readMp3(fs.readFileSync(path.join(folder, `${clip.id}.mp3`)));
      assert.ok(!mp3.broken, 'a frame header does not parse');
      assert.deepEqual([...mp3.rates], [44100]);
      assert.ok(mp3.mono, 'not mono');
      assert.ok(mp3.seconds >= 0.3 && mp3.seconds <= 8, `${mp3.seconds} s`);
      assert.ok(mp3.sound, 'every frame is silent');
    });
  }
}

test('the frame walker reports a file that is not MP3', () => {
  assert.ok(readMp3(Buffer.from('not an mp3 file')).broken);
});
