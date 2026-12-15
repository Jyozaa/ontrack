import { test, expect } from '@playwright/test';

test('padded scenery cores match an unclipped region at fractional backing scales', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('ontrack.preferences', JSON.stringify({ speed: 0, reducedMotion: true })),
  );
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const results = await page.evaluate(async () => {
    const assetUrl = '/src/scene/assets.ts',
      sceneUrl = '/src/scene/scenery.ts';
    const { AssetLibrary } = await import(assetUrl),
      { Scenery } = await import(sceneUrl);
    const art = new AssetLibrary();
    await art.load(() => {});
    const results = [];
    for (const scale of [1.5, 2.25, 4.22])
      for (const seed of [17, 42]) {
        const scene = new Scenery(art);
        Object.assign(scene, { seed, scale, portrait: false });
        for (const layer of ['mist', 'peaks', 'hills', 'shore']) {
          const index = 3,
            start = Math.round(index * 384 * scale),
            end = Math.round((index + 2) * 384 * scale);
          const make = () => {
            const c = document.createElement('canvas');
            c.width = end - start;
            c.height = Math.ceil(600 * scale);
            const ctx = c.getContext('2d', { willReadFrequently: true })!;
            ctx.imageSmoothingEnabled = false;
            return ctx;
          };
          const reference = make(),
            actual = make();
          reference.setTransform(scale, 0, 0, scale, -start, 0);
          if (layer === 'shore') scene.bank(reference, index, false, 768);
          else scene.distant(reference, index, layer, false, 768);
          reference.setTransform(1, 0, 0, 1, 0, 0);
          if (layer !== 'shore') {
            reference.globalCompositeOperation = 'source-atop';
            reference.globalAlpha = layer === 'mist' ? 0.29 : layer === 'peaks' ? 0.055 : 0.085;
            reference.fillStyle = '#78badc';
            reference.fillRect(0, 0, reference.canvas.width, reference.canvas.height);
          }
          for (let i = index; i < index + 2; i++) {
            const t = scene.tile(i, layer);
            actual.drawImage(
              t.day,
              t.sourceLeft,
              0,
              t.coreWidth,
              t.day.height,
              Math.round(i * 384 * scale) - start,
              t.top,
              t.coreWidth,
              t.day.height,
            );
          }
          const copy = make();
          copy.drawImage(reference.canvas, 0, 0);
          const cut = Math.round((index + 1) * 384 * scale) - start,
            strip = Math.ceil(12 * scale);
          const a = actual.getImageData(cut - strip, 0, strip * 2, actual.canvas.height).data,
            b = copy.getImageData(cut - strip, 0, strip * 2, reference.canvas.height).data;
          let differences = 0,
            maxDelta = 0,
            alphaDifferences = 0,
            maxPremultiplied = 0,
            maxAlpha = 0;
          for (let i = 0; i < a.length; i++)
            if (a[i] !== b[i]) {
              differences++;
              maxDelta = Math.max(maxDelta, Math.abs(a[i] - b[i]));
              if (i % 4 === 3) alphaDifferences++;
            }
          for (let i = 0; i < a.length; i += 4) {
            maxAlpha = Math.max(maxAlpha, Math.abs(a[i + 3] - b[i + 3]));
            for (let k = 0; k < 3; k++)
              maxPremultiplied = Math.max(
                maxPremultiplied,
                Math.abs((a[i + k] * a[i + 3]) / 255 - (b[i + k] * b[i + 3]) / 255),
              );
          }
          results.push({
            seed,
            scale,
            layer,
            differences,
            maxDelta,
            alphaDifferences,
            maxPremultiplied,
            maxAlpha,
          });
          copy.canvas.width = 1;
          actual.canvas.width = 1;
          reference.canvas.width = 1;
        }
        scene.dispose();
      }
    art.dispose();
    return results;
  });
  expect(results.filter((r) => r.differences)).toEqual([]);
});

test('frame, weather aperture and furniture stay aligned while resizing', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('ontrack.preferences', JSON.stringify({ speed: 0, reducedMotion: true })),
  );
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1280, 800],
    [820, 1180],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect
      .poll(() => page.locator('canvas').evaluate((c) => c.width / c.height))
      .toBeCloseTo(width / height, 2);
    const data = await page.locator('canvas').evaluate((c) => {
      const ctx = c.getContext('2d')!;
      const points = [
        [0, 0],
        [c.width - 1, 0],
        [0, c.height - 1],
        [c.width - 1, c.height - 1],
      ];
      return points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
    });
    expect(data.every((p) => p[3] === 255 && p.slice(0, 3).some((v) => v > 10))).toBe(true);
  }
});

test('the compartment remains pixel-stationary while the landscape travels', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ speed: 8, carriageMotion: false, view: 'immersive' }),
    ),
  );
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const signature = () =>
    page.locator('canvas').evaluate(async (c) => {
      const top = Math.round(c.height * 0.82),
        pixels = c.getContext('2d')!.getImageData(0, top, c.width, c.height - top).data;
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', pixels))]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('');
    });
  const before = await signature(),
    position = await page.evaluate(() => window.__ontrack!.stats()!.position);
  await page.waitForTimeout(1800);
  expect(await signature()).toBe(before);
  await expect
    .poll(() => page.evaluate(() => window.__ontrack!.stats()!.position))
    .toBeGreaterThan(position);
});

test('the exposed lake extends beneath the sill across the former near bank', async ({ page }) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const samples = await page.evaluate(async () => {
    const module = '/src/scene/water.ts';
    const { Lake } = await import(module);
    const source = document.createElement('canvas');
    const output = document.createElement('canvas');
    source.width = output.width = 768;
    source.height = output.height = 480;
    const land = source.getContext('2d')!;
    land.fillStyle = '#809894';
    land.fillRect(0, 0, source.width, source.height);
    const paint = output.getContext('2d')!;
    const lake = new Lake();
    const alpha: number[] = [];
    for (const origin of [-450, 0, 1250, 2700]) {
      paint.clearRect(0, 0, output.width, output.height);
      lake.draw(paint, source, 0.8, origin, 0, 42, 0, 0);
      for (const x of [44, 242, 452, 722])
        for (const y of [110, 355, 415, 479]) alpha.push(paint.getImageData(x, y, 1, 1).data[3]);
    }
    lake.dispose();
    return alpha;
  });
  expect(samples).toEqual(Array.from({ length: 16 }, () => [0, 255, 255, 255]).flat());
});

test('the upholstered backs sit on the outer edges and the cushions project inward', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const orientation = await page.evaluate(async () => {
    const assets = '/src/scene/assets.ts',
      carriage = '/src/scene/carriage.ts';
    const { AssetLibrary } = await import(assets);
    const { Carriage } = await import(carriage);
    const art = new AssetLibrary();
    await art.load(() => {});
    const train = new Carriage(art);
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    train.draw(ctx, 960, 0, false, 0, false);
    const seat = art
      .raster('seat-russet', 192, 182, false, { left: 3, top: 3, width: 192, height: 182 })
      .getContext('2d');
    const sample = (paint: CanvasRenderingContext2D, x: number, y: number) => [
      ...paint.getImageData(x, y, 1, 1).data,
    ];
    // At unit scale the frame crops eleven pixels at the back and seven at the base.
    const probes = [
      [25, 65],
      [138, 65],
      [138, 141],
    ].map(([x, y]) => {
      const source = sample(seat, x, y);
      const match = (at: number) => sample(ctx, at, 425 + y).every((v, i) => source[i] === v);
      return [source[3], match(x - 11), match(959 - (x - 11))];
    });
    train.dispose();
    art.dispose();
    return probes;
  });
  expect(orientation).toEqual([
    [255, true, true],
    [0, false, false],
    [255, true, true],
  ]);
});

test('daylight catches the left return and the rain mask follows the new opening', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const views = await page.evaluate(async () => {
    const assets = '/src/scene/assets.ts',
      carriage = '/src/scene/carriage.ts';
    const { AssetLibrary } = await import(assets);
    const { Carriage } = await import(carriage);
    const art = new AssetLibrary();
    await art.load(() => {});
    const train = new Carriage(art);
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const views = [];
    for (const [width, height] of [
      [960, 600],
      [390, 844],
      [1440, 900],
      [1708, 960],
    ]) {
      c.width = width;
      c.height = height;
      train.draw(ctx, width, 0, false, 0, false);
      const x = Math.round(Math.min((55 * height) / 600, 0.09 * width)),
        y = Math.round(height * 0.42);
      const sample = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data;
      const left = sample(x, y),
        right = sample(width - 1 - x, y);
      const frame = ctx.getImageData(0, 0, width, height).data;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      train.clipWindow(ctx, 0);
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      const rain = ctx.getImageData(0, 0, width, height).data;
      let gaps = 0;
      for (let i = 3; i < rain.length; i += 4) if (frame[i] + rain[i] !== 255) gaps++;
      views.push({ gaps, lit: left[0] > right[0] + 75, opening: sample(width / 2, y)[3] });
    }
    train.dispose();
    art.dispose();
    return views;
  });
  expect(views).toEqual(Array(4).fill({ gaps: 0, lit: true, opening: 255 }));
});
