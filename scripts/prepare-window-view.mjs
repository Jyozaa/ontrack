import sharp from 'sharp';
import fs from 'node:fs/promises';

const source = process.argv[2] ?? 'art/window-view';
const output = process.argv[3] ?? 'public/alpine';
const metadataPath = process.argv[4] ?? 'src/world/asset-metadata.json';
const metadata = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
const wood = [
  [0, '100c1a'],
  [11, '221327'],
  [17, '3a1d29'],
  [30, '46262e'],
  [41, '5a2c33'],
  [69, '904133'],
  [112, 'ce693d'],
  [167, 'ffbe74'],
  [205, 'ffe4af'],
  [255, 'fff7d9'],
];
const brass = [
  [0, '1d1019'],
  [58, '4c211c'],
  [103, 'ae622b'],
  [154, 'ecab53'],
  [205, 'ffe398'],
  [255, 'fff7d3'],
];
const fabric = [
  [0, '160b1c'],
  [38, '3d0d22'],
  [73, '811a2d'],
  [112, 'bf3934'],
  [154, 'e4613e'],
  [203, 'f89152'],
  [255, 'ffd58a'],
];
const rgb = (hex) => hex.match(/../g).map((channel) => Number.parseInt(channel, 16));
function pigment(t, ramp) {
  const upper = ramp.findIndex(([stop]) => stop >= t);
  if (upper <= 0) return rgb(ramp[upper === 0 ? 0 : ramp.length - 1][1]);
  const [lo, lower] = ramp[upper - 1],
    [hi, higher] = ramp[upper];
  const mix = (t - lo) / (hi - lo),
    b = rgb(higher);
  return rgb(lower).map((a, i) => Math.round(a + (b[i] - a) * mix));
}
async function processPixels(input, filename, options = {}) {
  const { data, info } = await input.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (options.threshold) data[i + 3] = data[i + 3] >= options.threshold ? 255 : 0;
    if (!data[i + 3]) {
      data.fill(0, i, i + 3);
      continue;
    }
    const y = Math.floor(i / 4 / info.width) / info.height;
    const ramp = options.ramp === fabric && y > 0.865 ? wood : options.ramp;
    if (!ramp) {
      // Give the sunny grass a yellow-green bias, preserving stone and snow colours.
      if (options.grass) {
        const g = data[i + 1],
          b = data[i + 2];
        const slope = Math.min(1, Math.max(0, (g - b - 8) / 46)) * Math.min(1, g / 145);
        data[i] = Math.round(data[i] * (1 - 0.04 * slope));
        data[i + 1] = Math.min(255, Math.round(g + (255 - g) * 0.22 * slope));
        data[i + 2] = Math.round(b * (1 - 0.36 * slope));
      }
      continue;
    }
    // The velvet is lit in red. Keep detail in its folds when mapping to russet.
    let value =
      options.ramp === fabric
        ? data[i] * 0.76 + data[i + 1] * 0.18 + data[i + 2] * 0.06
        : data[i] * 0.3 + data[i + 1] * 0.57 + data[i + 2] * 0.13;
    // Let the grain recede in the shadow below the sill.
    if (options.ramp === wood && y > 0.68) {
      const depth = Math.min(1, (y - 0.68) * 9);
      value += (20 - value) * depth * 0.72;
    }
    const color = pigment(Math.min(255, Math.round(value * (options.exposure ?? 1))), ramp);
    color.forEach((v, channel) => (data[i + channel] = v));
  }
  const image = sharp(data, { raw: info });
  if (options.pad) image.extend({ top: 3, right: 3, bottom: 3, left: 3, background: '#00000000' });
  const file = output + '/' + filename + '.png';
  await image
    .png({ palette: !options.turf, colours: options.colours ?? 64, dither: 0 })
    .toFile(file);
  const { width, height } = await sharp(file).metadata();
  metadata[filename] ??= { contacts: [], anchorX: 0.5, footWidth: 1 };
  Object.assign(metadata[filename], { width, height });
}

const atlas = (name, left, top, width, height, pixels) =>
  sharp(source + '/' + name + '-source.png')
    .extract({ left, top, width, height })
    .resize({ width: pixels, kernel: 'nearest' });
await processPixels(
  sharp(source + '/seat-source.png')
    .extract({ left: 16, top: 54, width: 1504, height: 928 })
    .resize(192, 182, { fit: 'fill' }),
  'seat-russet',
  {
    threshold: 224,
    ramp: fabric,
    exposure: 1.02,
    pad: true,
  },
);
// Keep the original grain at native density above the header and below the sill.
// Mirror the outermost wood rows to extend the wall without stretching their pixels.
const frame = await atlas('reveal', 0, 0, 2172, 724, 810).png().toBuffer();
const margin = async (top, height) =>
  sharp(frame)
    .extract({ left: 0, top, width: 810, height: 12 })
    .extend({
      top: top ? 0 : height,
      bottom: top ? height : 0,
      left: 0,
      right: 0,
      extendWith: 'mirror',
    })
    .png()
    .toBuffer();
const wall = sharp({
  create: { width: 810, height: 430, channels: 4, background: '#00000000' },
}).composite([
  { input: await margin(0, 32), left: 0, top: 0 },
  { input: frame, left: 0, top: 32 },
  { input: await margin(258, 128), left: 0, top: 290 },
]);
await processPixels(wall, 'wood-reveal', {
  threshold: 143,
  ramp: wood,
  exposure: 1,
  colours: 128,
  pad: true,
});
await processPixels(atlas('meadow', 18, 278, 2142, 212, 720), 'meadow-bank', {
  threshold: 224,
  pad: true,
  colours: 96,
  grass: true,
});

await processPixels(atlas('valley', 8, 263, 2164, 246, 760), 'meadow-valley', {
  threshold: 224,
  pad: true,
  colours: 96,
  grass: true,
});
await processPixels(atlas('saddle', 10, 285, 1859, 311, 1120), 'saddle', {
  threshold: 224,
  pad: true,
  colours: 128,
});

// Mirror a quiet grass swatch on both axes so joins agree without stamping visible rock shapes.
const grass = await atlas('valley', 665, 451, 595, 40, 193).ensureAlpha().png().toBuffer();
const { width: gw, height: gh } = await sharp(grass).metadata();
const lawn = sharp({
  create: { width: gw * 2, height: gh * 2, channels: 4, background: '#80845aff' },
});
await processPixels(
  lawn.composite([
    { input: grass, top: 0, left: 0 },
    { input: await sharp(grass).flop().png().toBuffer(), top: 0, left: gw },
    { input: await sharp(grass).flip().png().toBuffer(), top: gh, left: 0 },
    { input: await sharp(grass).flip().flop().png().toBuffer(), top: gh, left: gw },
  ]),
  'grass-2',
  { turf: true, grass: true },
);

const latch = await fs.readFile(output + '/brass-latch.png');
await processPixels(sharp(latch), 'brass-latch', { ramp: brass });
for (const name of ['green-1', 'green-2']) {
  const original = await fs.readFile(output + '/' + name + '.png');
  await processPixels(sharp(original), name, { grass: true, colours: 64 });
}
for (const name of [
  'wood-wall',
  'wood-panel',
  'seat-taupe',
  'wood-rail',
  'wood-jamb',
  'wood-sill',
]) {
  await fs.rm(output + '/' + name + '.png', { force: true });
  delete metadata[name];
}
await fs.writeFile(
  metadataPath,
  JSON.stringify(
    Object.fromEntries(Object.entries(metadata).sort(([a], [b]) => a.localeCompare(b))),
    null,
    2,
  ) + '\n',
);
