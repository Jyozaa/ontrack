import sharp from 'sharp';
import { join } from 'node:path';

// Each cell records its own bounds. Strip artwork spans the entire sheet.
export async function prepareVintage(output) {
  const read = (name) => sharp('art/vintage/' + name + '.png');
  async function cut(file, name, box, width, height, strip = false) {
    const input = read(file);
    if (box) {
      const [x, y, x1, y1] = box;
      input.extract({ left: x, top: y, width: x1 - x, height: y1 - y });
    }
    const { data, info } = await input.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let l = info.width,
      r = 0,
      t = info.height,
      b = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 165) {
        data.fill(0, i, i + 4);
        continue;
      }
      data[i + 3] = 255;
      const x = (i / 4) % info.width,
        y = Math.floor(i / 4 / info.width);
      l = Math.min(x, l);
      r = Math.max(x, r);
      t = Math.min(t, y);
      b = Math.max(b, y);
      const red = data[i],
        green = data[i + 1],
        blue = data[i + 2];
      const set = (a, g, c) => {
        data[i] = Math.min(255, Math.round(a));
        data[i + 1] = Math.min(255, Math.round(g));
        data[i + 2] = Math.min(255, Math.round(c));
      };
      if (file === 'cabin') {
        // Keep the lit glass bright. Bring the timber midtones towards chestnut.
        if (green < 172 || red < 202)
          set(red * 0.79 + 14, green * 0.79 + red * 0.104 + 9, blue * 0.77 + red * 0.083 + 19);
      } else if (file === 'furniture') {
        const light = name === 'seat-shade' ? 0.8 - (0.1 * x) / 740 : 1;
        set(
          12 + red * 0.91 * light,
          8 + (green * 0.94 + red * 0.053) * light,
          12 + blue * 0.93 * light,
        );
      } else if (file === 'pasture' || file === 'valley') {
        if (green > blue) set(7 + red * 0.87, 7 + green * 0.89, 9 + blue * 0.89 + green * 0.09);
      }
    }
    if (strip) {
      l = 0;
      r = info.width - 1;
    }
    const { data: pixels, info: size } = await sharp(data, { raw: info })
      .extract({ left: l, top: t, width: r - l + 1, height: b - t + 1 })
      .resize({
        width,
        height: height ?? Math.round((width * (b - t + 1)) / (r - l + 1)),
        fit: 'fill',
        kernel: 'mitchell',
      })
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let x = 0; x < size.width; x++) {
      let inside = false;
      for (let y = 0; y < size.height; y++) {
        const i = (y * size.width + x) * 4;
        if (pixels[i + 3] < 132) {
          if (strip && inside && name !== 'verge' && name !== 'hedge' && name !== 'fields')
            pixels.copy(pixels, i, i - 4 * size.width, i - 4 * size.width + 4);
          else pixels.fill(0, i, i + 4);
        } else {
          pixels[i + 3] = 255;
          inside = true;
        }
      }
    }
    if (file === 'valley') taper(pixels, size);
    const image = sharp(pixels, { raw: size });
    if (name === 'print')
      image.extend({ top: 1, left: 1, bottom: 1, right: 1, background: '#00000000' });
    if (name.startsWith('seat-') || file === 'cabin')
      image.extend({ top: 3, left: 3, bottom: 3, right: 3, background: '#00000000' });
    await image
      .png({ palette: true, colours: width > 160 ? 96 : 56, dither: 0 })
      .toFile(join(output, name + '.png'));
  }
  await cut('cabin', 'wood-reveal', null, 960, 600);
  for (const seat of ['seat-russet', 'seat-shade'])
    await cut('furniture', seat, [0, 0, 768, 520], 166, 182);
  await cut('furniture', 'table', [768, 0, 1536, 520], 356);
  await cut('furniture', 'pillow', [0, 520, 768, 1024], 90);
  await cut('furniture', 'scarf', [768, 520, 1536, 1024], 93);
  await cut('keepsakes', 'cup', [0, 0, 515, 510], 54);
  await cut('keepsakes', 'journal', [515, 0, 1024, 510], 100, 55);
  await cut('keepsakes', 'print', [0, 510, 510, 1024], 55);
  for (const [sheet, rows, names, widths] of [
    [
      'life',
      [0, 340, 718, 1086],
      [
        'mallard',
        'hen',
        'trout',
        'butterfly',
        'angler',
        'walk-a',
        'walk-b',
        'walk-c',
        'oxeye',
        'lupine',
        'rush',
        'bush',
      ],
      [38, 36, 45, 26, 31, 37, 22, 37, 45, 45, 44, 57],
    ],
    [
      'village',
      [0, 336, 786, 1024],
      ['chalet', 'inn', 'cottage', 'barn', 'chapel', 'lodge', 'fence', 'pier', 'bridge'],
      [103, 111, 102, 116, 70, 106, 94, 95, 119],
    ],
    ['skies', [0, 530, 1024], ['cloud-7', 'cloud-8', 'cloud-9', 'cloud-10'], [383, 346, 374, 335]],
    ['valley', [0, 227, 478, 724], ['limestone', 'forest', 'orchard'], [1240, 1160, 970]],
    ['pasture', [0, 231, 476, 724], ['fields', 'hedge', 'verge'], [1008, 951, 870]],
  ]) {
    const { width } = await read(sheet).metadata(),
      n = names.length / (rows.length - 1);
    for (let i = 0; i < names.length; i++) {
      const row = Math.floor(i / n),
        col = i % n;
      const xs =
        sheet === 'village' && row === 1
          ? [0, 548, 988, 1536]
          : Array.from({ length: n + 1 }, (_, k) => Math.round((k * width) / n));
      await cut(
        sheet,
        names[i],
        [xs[col], rows[row], xs[col + 1], rows[row + 1]],
        widths[i],
        undefined,
        n === 1,
      );
    }
  }
}

// Lower the silhouette where adjacent ranges overlap, preserving the painted
// treeline instead of slicing through the tops of the trees.
export function taper(data, { width, height }) {
  const original = Buffer.from(data);
  for (let x = 0; x < width; x++) {
    const u = Math.min(1, Math.min(x, width - 1 - x) / (0.14 * width));
    if (u === 1) continue;
    const scale = 0.01 + 0.99 * u * u * (3 - 2 * u);
    for (let y = 0; y < height; y++) {
      const offset = (y * width + x) * 4;
      const sy = height - 1 - Math.round((height - 1 - y) / scale);
      if (sy < 0) data.fill(0, offset, offset + 4);
      else {
        const i = (sy * width + x) * 4;
        original.copy(data, offset, i, i + 4);
      }
    }
  }
}
