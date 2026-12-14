import sharp from 'sharp';
import fs from 'node:fs/promises';
const directory = process.argv[2] ?? 'art/alpine-refinement';
const output = process.argv[3] ?? 'public/alpine';
const metadataFile = process.argv[4] ?? 'src/world/asset-metadata.json';
await fs.mkdir(output, { recursive: true });
async function extract(sheet, name, box, width, colours = 56) {
  const file = directory + '/refine-' + sheet + '.png';
  const meta = await sharp(file).metadata();
  let img = sharp(file).extract({
    left: Math.round(box[0] * meta.width),
    top: Math.round(box[1] * meta.height),
    width: Math.round((box[2] - box[0]) * meta.width),
    height: Math.round((box[3] - box[1]) * meta.height),
  });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width,
    top = info.height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      data[i + 3] = data[i + 3] > (sheet === 'plants' ? 238 : 155) ? 255 : 0;
      if (data[i + 3]) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  await sharp(data, { raw: info })
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize({ width, kernel: 'nearest' })
    .png({ palette: true, colours, dither: 0 })
    .toFile(output + '/' + name + '.png');
}
await extract('walnut', 'walnut', [0, 0, 1, 1], 1000, 48);
for (let row = 0; row < 2; row++) {
  await extract('summits', 'green-' + (row + 1), [0, row * 0.5, 1, (row + 1) * 0.5], 1050, 64);
  await extract('terrain', 'terrain-' + (row + 1), [0, row * 0.5, 1, (row + 1) * 0.5], 650, 56);
}
for (let y = 0; y < 2; y++)
  for (let x = 0; x < 4; x++) {
    const name = [
      'daisies',
      'buttercups',
      'alpine-red',
      'wildflowers',
      'fern',
      'sedge',
      'reeds',
      'branch',
    ][y * 4 + x];
    if (name === 'sedge') continue;
    await extract('plants', name, [x / 4, y / 2, (x + 1) / 4, (y + 1) / 2], y ? 46 : 36, 24);
  }
for (let x = 0; x < 4; x++)
  await extract('spruces', 'spruce-' + (x + 1), [x / 4, 0, (x + 1) / 4, 1], 155, 48);
for (const [name, left, top] of [
  ['grass-1', 95, 115],
  ['grass-2', 300, 77],
]) {
  await sharp(output + '/terrain-2.png')
    .extract({ left, top, width: 64, height: 18 })
    .png()
    .toFile(output + '/' + name + '.png');
}
const metadata = {};
for (const filename of (await fs.readdir(output)).filter((s) => s.endsWith('.png')).sort()) {
  const { data, info } = await sharp(output + '/' + filename)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let left = info.width,
    right = 0,
    sum = 0,
    count = 0;
  for (let y = Math.floor(info.height * 0.96); y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] < 128) continue;
      sum += x;
      count++;
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  metadata[filename.slice(0, -4)] = {
    width: info.width,
    height: info.height,
    anchorX: +(count ? sum / count / info.width : 0.5).toFixed(4),
    footWidth: +((right - left + 1) / info.width).toFixed(4),
  };
}
await fs.writeFile(metadataFile, JSON.stringify(metadata, null, 2) + '\n');
