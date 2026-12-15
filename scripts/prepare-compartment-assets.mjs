import sharp from 'sharp';
import fs from 'node:fs/promises';
const source = process.argv[2] ?? 'art/compartment';
const output = process.argv[3] ?? 'public/alpine';
await fs.mkdir(output, { recursive: true });
const ramps = {
  wood: [
    [0, '302820'],
    [55, '46392E'],
    [105, '67523E'],
    [160, '92775C'],
    [230, 'B9A48A'],
    [255, 'CEBCA4'],
  ],
  fabric: [
    [0, '494034'],
    [60, '716453'],
    [105, '8E806C'],
    [150, 'AB9C85'],
    [195, 'C7B89F'],
    [255, 'D8C9B0'],
  ],
  brass: [
    [0, '453A29'],
    [70, '665337'],
    [140, '9F8350'],
    [220, 'C6AB72'],
    [255, 'DBC797'],
  ],
};
function colour(luma, material) {
  const ramp = ramps[material];
  let i = 0;
  while (i < ramp.length - 2 && luma > ramp[i + 1][0]) i++;
  const t = Math.max(0, Math.min(1, (luma - ramp[i][0]) / (ramp[i + 1][0] - ramp[i][0])));
  const a = ramp[i][1].match(/../g).map((s) => parseInt(s, 16)),
    b = ramp[i + 1][1].match(/../g).map((s) => parseInt(s, 16));
  return a.map((v, j) => Math.round(v + (b[j] - v) * t));
}
async function prepare(file, name, box, width, material) {
  const { data, info } = await sharp(source + '/' + file + '.png')
    .extract(box)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] = data[i + 3] >= 225 ? 255 : 0;
    if (material && data[i + 3]) {
      const kind =
        material === 'fabric' && Math.floor(i / 4 / info.width) > info.height * 0.93
          ? 'wood'
          : material;
      const c = colour(data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722, kind);
      for (let j = 0; j < 3; j++) data[i + j] = c[j];
    }
  }
  let trimmed = await sharp(data, { raw: info })
    .trim({ background: '#00000000', threshold: 1 })
    .resize({ width, kernel: 'nearest' })
    .png({ palette: true, colours: material ? 32 : 64, dither: 0 })
    .toBuffer();
  if (!material) {
    const raw = await sharp(trimmed).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const seen = new Uint8Array(raw.info.width * raw.info.height),
      w = raw.info.width,
      h = raw.info.height;
    for (let n = 0; n < seen.length; n++) {
      if (seen[n] || !raw.data[n * 4 + 3]) continue;
      const group = [n];
      seen[n] = 1;
      let maxY = 0;
      for (let j = 0; j < group.length; j++) {
        const k = group[j],
          x = k % w,
          y = Math.floor(k / w);
        maxY = Math.max(maxY, y);
        for (const [nx, ny] of [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ])
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const next = ny * w + nx;
            if (!seen[next] && raw.data[next * 4 + 3]) {
              seen[next] = 1;
              group.push(next);
            }
          }
      }
      if (group.length < 4 || (group.length < 14 && maxY < h * 0.75))
        for (const k of group) raw.data[k * 4 + 3] = 0;
    }
    trimmed = await sharp(raw.data, { raw: raw.info })
      .png({ palette: true, colours: 64, dither: 0 })
      .toBuffer();
  }
  const m = await sharp(trimmed).metadata();
  await sharp(trimmed)
    .extend({ top: 3, bottom: 3, left: 3, right: 3, background: '#00000000' })
    .png({ palette: true, colours: material ? 32 : 64, dither: 0 })
    .toFile(output + '/' + name + '.png');
  return m;
}
await prepare(
  'seat-source',
  'seat-taupe',
  { left: 0, top: 0, width: 1200, height: 1310 },
  230,
  'fabric',
);
const parts = [
  ['wood-rail', { left: 16, top: 200, width: 548, height: 54 }, 256, 'wood'],
  ['wood-jamb', { left: 722, top: 103, width: 100, height: 365 }, 24, 'wood'],
  ['wood-sill', { left: 988, top: 195, width: 532, height: 143 }, 180, 'wood'],
  ['wood-panel', { left: 33, top: 594, width: 506, height: 373 }, 220, 'wood'],
  ['brass-latch', { left: 622, top: 720, width: 369, height: 108 }, 46, 'brass'],
  ['wood-wall', { left: 1080, top: 590, width: 400, height: 370 }, 128, 'wood'],
];
for (const [name, box, width, material] of parts)
  await prepare('joinery-source', name, box, width, material);
const meta = await sharp(source + '/outcrops-source.png').metadata();
for (let i = 0; i < 2; i++)
  await prepare(
    'outcrops-source',
    'terrain-' + (i + 1),
    { left: 0, top: i ? 400 : 0, width: meta.width, height: i ? meta.height - 400 : 395 },
    420,
    null,
  );
const patterns = JSON.parse(await fs.readFile(source + '/bird-frames.json', 'utf8'));
const pixels = Buffer.alloc(16 * patterns.length * 12 * 4);
patterns.forEach((rows, f) =>
  rows.forEach((row, y) =>
    [...row].forEach((v, x) => {
      if (v !== '#') return;
      const j = (y * 16 * patterns.length + f * 16 + x) * 4;
      const c = y === 5 && x > 5 && x < 11 ? [108, 127, 134] : [58, 77, 88];
      c.forEach((v, k) => (pixels[j + k] = v));
      pixels[j + 3] = 255;
    }),
  ),
);
await sharp(pixels, { raw: { width: 16 * patterns.length, height: 12, channels: 4 } })
  .png()
  .toFile(output + '/bird-flight.png');
// Contacts are measured again after replacing terrain, with wider rock support bands.
const metadata = {};
for (const file of (await fs.readdir(output))
  .filter((s) => s.endsWith('.png') && s !== 'walnut.png')
  .sort()) {
  const { data, info } = await sharp(output + '/' + file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let left = info.width,
    right = 0,
    sum = 0,
    count = 0;
  const band = /^(terrain-|bank-)/.test(file) ? 0.25 : 0.07;
  for (let y = Math.floor(info.height * (1 - band)); y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] < 128) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      sum += x;
      count++;
    }
  const contacts = [];
  if (file.startsWith('terrain-'))
    for (let x = 3; x < info.width - 3; x += 8) {
      for (let y = info.height - 1; y >= 0; y--) {
        if (data[(y * info.width + x) * 4 + 3] > 127) {
          contacts.push([
            +((x + 0.5) / info.width).toFixed(5),
            +((y + 1) / info.height).toFixed(5),
          ]);
          break;
        }
      }
    }
  metadata[file.slice(0, -4)] = {
    width: info.width,
    height: info.height,
    contacts,
    anchorX: +(count ? sum / count / info.width : 0.5).toFixed(4),
    footWidth: +(count ? (right - left + 1) / info.width : 1).toFixed(4),
  };
}
await fs.writeFile(
  process.argv[4] ?? 'src/world/asset-metadata.json',
  JSON.stringify(metadata, null, 2) + '\n',
);
