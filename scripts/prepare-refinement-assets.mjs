import sharp from 'sharp';
import fs from 'node:fs/promises';
export async function preparePlants(output) {
  const directory = 'art/alpine-refinement';
  async function extract(sheet, name, box, width, colours = 56) {
    const file = directory + '/refine-' + sheet + '.png';
    const meta = await sharp(file).metadata();
    const img = sharp(file).extract({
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
}
