import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { spriteNames } from '../src/world/catalog.ts';
const files = await readdir('public/alpine');
assert.deepEqual(files.sort(), spriteNames.map((name) => name + '.png').sort());
let bytes = 0;
for (const file of files) {
  const png = await readFile('public/alpine/' + file);
  bytes += png.length;
  const meta = await sharp(png).metadata();
  const { channels } = await sharp(png).stats();
  assert(meta.hasAlpha && meta.width > 20 && meta.height >= 8, file);
  assert.equal(channels[3].min, file.startsWith('grass-') ? 255 : 0, file);
  assert.equal(channels[3].max, 255, file);
}
console.log({ sprites: files.length, bytes });
