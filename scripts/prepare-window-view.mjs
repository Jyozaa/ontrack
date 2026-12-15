import sharp from 'sharp';
import fs from 'node:fs/promises';

const source = process.argv[2] ?? 'art/window-view';
const output = process.argv[3] ?? 'public/alpine';
const metadataPath = process.argv[4] ?? 'src/world/asset-metadata.json';
const metadata = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
const wood = [
  [0, '2b1c19'],
  [46, '473027'],
  [79, '61412d'],
  [116, '805637'],
  [159, 'a16b43'],
  [210, 'c69763'],
  [255, 'dfb47a'],
];
const fabric = [
  [0, '2e1c1b'],
  [38, '4b2223'],
  [73, '73332b'],
  [112, '98503e'],
  [154, 'b67456'],
  [203, 'c28c69'],
  [255, 'd2a584'],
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
    if (!ramp) continue;
    // The velvet is lit in red. Keep detail in its folds when mapping to russet.
    const value =
      options.ramp === fabric
        ? data[i] * 0.76 + data[i + 1] * 0.18 + data[i + 2] * 0.06
        : data[i] * 0.3 + data[i + 1] * 0.57 + data[i + 2] * 0.13;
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
    .resize(192, 182, { fit: 'fill' })
    .blur(0.5),
  'seat-russet',
  {
    threshold: 224,
    ramp: fabric,
    exposure: 1.13,
    pad: true,
  },
);
await processPixels(atlas('reveal', 24, 36, 2072, 664, 550).blur(0.5), 'wood-reveal', {
  threshold: 168,
  ramp: wood,
  exposure: 1.2,
  pad: true,
});
await processPixels(atlas('meadow', 18, 278, 2142, 212, 720), 'meadow-bank', {
  threshold: 224,
  pad: true,
  colours: 96,
});

await processPixels(atlas('valley', 8, 263, 2164, 246, 760), 'meadow-valley', {
  threshold: 224,
  pad: true,
  colours: 96,
});
await processPixels(atlas('saddle', 10, 285, 1859, 311, 1120), 'saddle', {
  threshold: 224,
  pad: true,
  colours: 128,
});

// Mirror a quiet grass swatch on both axes so joins agree without stamping visible rock shapes.
const grass = await atlas('valley', 665, 451, 595, 40, 193)
  .blur(0.65)
  .ensureAlpha()
  .png()
  .toBuffer();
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
  { turf: true },
);

for (const name of ['wood-wall', 'wood-panel']) {
  const original = await fs.readFile(output + '/' + name + '.png');
  await processPixels(sharp(original), name, { ramp: wood, exposure: 1.22 });
}
for (const name of ['seat-taupe', 'wood-rail', 'wood-jamb', 'wood-sill']) {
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
