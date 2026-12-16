import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { spriteNames } from '../src/world/catalog.ts';
const files = await readdir('public/alpine');
assert.deepEqual(files.sort(), spriteNames.map((name) => name + '.png').sort());
const metadata = JSON.parse(await readFile('src/world/asset-metadata.json', 'utf8'));
assert.deepEqual(Object.keys(metadata).sort(), [...spriteNames].sort());
let bytes = 0;
let seatMask;
for (const file of files) {
  const png = await readFile('public/alpine/' + file);
  bytes += png.length;
  const meta = await sharp(png).metadata();
  const name = file.slice(0, -4);
  assert.equal(meta.width, metadata[name].width, file);
  assert.equal(meta.height, metadata[name].height, file);
  if (name.startsWith('seat-')) {
    const alpha = await sharp(png).extractChannel('alpha').raw().toBuffer();
    if (seatMask) assert.deepEqual(alpha, seatMask, 'Both seat silhouettes must match');
    seatMask = alpha;
  }
  const { channels } = await sharp(png).stats();
  assert(meta.hasAlpha && meta.width > 20 && meta.height >= 8, file);
  assert.equal(channels[3].min, file === 'overcast.png' ? 255 : 0, file);
  assert.equal(channels[3].max, 255, file);
  if (file.startsWith('terrain-')) {
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const right = [],
      bottom = [];
    for (let y = 0; y < info.height; y++) {
      let last = -1;
      for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3]) last = x;
      right.push(last);
      assert.equal(data[y * info.width * 4 + 3], 0, file + ' left edge');
      assert.equal(data[(y * info.width + info.width - 1) * 4 + 3], 0, file + ' right edge');
    }
    for (let x = 0; x < info.width; x++) {
      let last = -1;
      for (let y = 0; y < info.height; y++) if (data[(y * info.width + x) * 4 + 3]) last = y;
      bottom.push(last);
      assert.equal(data[x * 4 + 3], 0, file + ' upper edge');
      assert.equal(data[((info.height - 1) * info.width + x) * 4 + 3], 0, file + ' lower edge');
    }
    const run = (values) => {
      let previous = -1,
        count = 0,
        longest = 0;
      for (const v of values) {
        count = v >= 0 && v === previous ? count + 1 : v >= 0 ? 1 : 0;
        previous = v;
        longest = Math.max(longest, count);
      }
      return longest;
    };
    assert(run(right) < info.height * 0.35, file + ' straight side cutoff');
    assert(run(bottom) < info.width * 0.3, file + ' flat lower cutoff');
  }
}
console.log({ sprites: files.length, bytes });
