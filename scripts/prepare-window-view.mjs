import sharp from 'sharp';
import fs from 'node:fs/promises';
import { preparePlants } from './prepare-refinement-assets.mjs';
import { prepareFittings, writeMetadata } from './prepare-compartment-assets.mjs';

const source = process.argv[2] ?? 'art/alpine-journey';
const output = process.argv[3] ?? 'public/alpine';
const metadataFile = process.argv[4] ?? 'src/world/asset-metadata.json';
await fs.mkdir(output, { recursive: true });
const sheet = (name) => sharp(source + '/' + name + '.png');
const clamp = (n) => Math.round(Math.min(255, Math.max(0, n)));

async function exportArt(name, input, width, height, threshold = 182) {
  const { data, info } = await input
    .resize({ width, height, fit: height ? 'fill' : 'inside', kernel: sharp.kernel.mitchell })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const furniture = name.startsWith('seat-'),
    wall = name === 'wood-reveal';
  for (let i = 0; i < data.length; i += 4) {
    const x = ((i / 4) % info.width) / info.width,
      y = Math.floor(i / 4 / info.width) / info.height;
    if (data[i + 3] < threshold) {
      data.fill(0, i, i + 4);
      continue;
    }
    data[i + 3] = 255;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (wall) {
      // Diffuse walnut highlights, deeper below the projecting sill.
      const contact =
        1 -
        0.09 * Math.min(1, Math.max(0, (y - 0.709) * 30)) -
        0.22 * Math.exp(-Math.abs(y - 0.733) * 96);
      const light = (0.97 - 0.15 * Math.max(0, (r - 154) / 101)) * contact;
      data[i] = clamp(9 + light * r * 0.89);
      data[i + 1] = clamp(9 + light * g * 0.98);
      data[i + 2] = clamp(10 + light * (b * 0.92 + g * 0.1));
    } else if (furniture) {
      // Occlusion on the side away from the afternoon sun. Keep the
      // seams, but remove the sun patch on the cushion in the shade.
      const back = Math.max(0, 1 - y * 2);
      const beam = Math.max(0, 1 - Math.abs(y + 0.14 * x - 0.59) * 11);
      const light = name === 'seat-shade' ? 0.88 - 0.12 * x - 0.21 * beam - 0.08 * back : 1;
      const velvet = g < r * 0.48;
      data[i] = clamp(9 + r * light * (velvet ? 0.87 : 0.86));
      data[i + 1] = clamp(10 + g * light * 0.86 + r * 0.074);
      data[i + 2] = clamp(9 + b * light * 0.91 + r * 0.025);
    } else if (g > b && g > r) {
      data[i] = clamp(r * 0.92 + 8);
      data[i + 1] = clamp(g * 0.94 + 5);
      data[i + 2] = clamp(b * 0.94 + 0.08 * g + 2);
    }
  }
  // Flat registration at the base prevents gaps under overlapping slopes.
  if (/^(ridge|massif|glacier|green-|crags|slope-|meadow-)/.test(name)) {
    for (let x = 0; x < info.width; x++) {
      let first = 0;
      const offset = (y) => (y * info.width + x) * 4;
      while (first < info.height && !data[offset(first) + 3]) first++;
      for (let y = first + 1; y < info.height; y++) {
        const j = offset(y);
        if (!data[j + 3]) data.copy(data, j, j - 4, j);
      }
    }
  }
  const image = sharp(data, { raw: info });
  if (wall || furniture)
    image.extend({ top: 3, bottom: 3, left: 3, right: 3, background: '#00000000' });
  // Quantise locally, with no diffusion across adjoining colour planes.
  await image
    .png({ palette: name !== 'overcast', colours: wall ? 80 : furniture ? 56 : 96, dither: 0 })
    .toFile(output + '/' + name + '.png');
}

await preparePlants(output);
await prepareFittings(output);
await exportArt('wood-reveal', sheet('walnut'), 960, 600, 134);
for (const name of ['seat-russet', 'seat-shade'])
  await exportArt(
    name,
    sheet('sofa').extract({ left: 164, top: 111, width: 930, height: 1070 }),
    266,
    282,
    157,
  );
for (const [file, names, cuts, width] of [
  ['summits', ['ridge', 'massif', 'glacier'], [28, 230, 492, 685], 1140],
  ['passes', ['green-1', 'crags', 'green-2'], [0, 300, 565, 854], 1072],
  ['hills', ['slope-1', 'slope-2', 'slope-3'], [20, 243, 493, 699], 1024],
  ['meadows', ['meadow-bank', 'meadow-wood', 'meadow-valley'], [20, 234, 488, 692], 880],
]) {
  const meta = await sheet(file).metadata();
  for (let row = 0; row < 3; row++) {
    const top = cuts[row];
    const image = sheet(file).extract({
      left: 0,
      top,
      width: meta.width,
      height: cuts[row + 1] - top,
    });
    await exportArt(names[row], image, width, undefined, 174);
  }
}

async function cells(file, columns, rows, names, width) {
  for (let j = 0; j < names.length; j++) {
    const i = j % (columns.length - 1),
      row = Math.floor(j / (columns.length - 1));
    const image = sheet(file).extract({
      left: columns[i],
      top: rows[row],
      width: columns[i + 1] - columns[i],
      height: rows[row + 1] - rows[row],
    });
    if (file === 'trees') {
      const cut = await image.png().toBuffer();
      const trimmed = await sharp(cut)
        .trim({ background: '#00000000', threshold: 125 })
        .png()
        .toBuffer();
      await exportArt(names[j], sharp(trimmed), width, undefined, 155);
    } else await exportArt(names[j], image, width, undefined, 155);
  }
}
await cells(
  'sky',
  [0, 628, 1254],
  [0, 523, 914, 1188],
  Array.from({ length: 6 }, (_, i) => 'cloud-' + (i + 1)),
  370,
);
await cells(
  'trees',
  [10, 392, 715, 1104, 1448],
  [26, 389, 722, 990],
  ['spruce', 'fir', 'bank'].flatMap((name) => [1, 2, 3, 4].map((i) => name + '-' + i)),
  110,
);
await exportArt('overcast', sheet('rain'), 1224, 408);
await writeMetadata(output, metadataFile);
