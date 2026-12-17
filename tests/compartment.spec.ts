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
        Object.assign(scene, { seed, scale });
        for (const layer of ['mist', 'peaks', 'hills', 'shore', 'near']) {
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
          else if (layer === 'near') scene.pasture(reference, index, false, 768);
          else scene.distant(reference, index, layer, false, 768);
          reference.setTransform(1, 0, 0, 1, 0, 0);
          // Foreground tiles stop below the last visible row.
          if (layer === 'near')
            reference.clearRect(
              0,
              Math.ceil(491 * scale),
              reference.canvas.width,
              reference.canvas.height,
            );
          if (layer !== 'shore' && layer !== 'near') {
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
      const top = Math.round(c.height * 0.08),
        pixels = c.getContext('2d')!.getImageData(0, 0, c.width, top).data;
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
    // Transparent parts of the sofa must leave the landscape visible.
    ctx.fillStyle = '#62b6cd';
    ctx.fillRect(0, 0, 960, 600);
    train.setPlacements([]);
    train.draw(ctx, 960, 0, false, 0, false);
    const seats = ['seat-russet', 'seat-shade'].map((name) =>
      art
        .raster(name, 166, 182, false, { left: 3, top: 3, width: 166, height: 182 })
        .getContext('2d'),
    );
    const sample = (paint: CanvasRenderingContext2D, x: number, y: number) => [
      ...paint.getImageData(x, y, 1, 1).data,
    ];
    const probes = [
      [29, 33],
      [116, 33],
      [117, 121],
    ].map(([x, y]) => {
      const [left, right] = seats.map((seat) => sample(seat, x, y));
      const match = (at: number, source: number[]) =>
        sample(ctx, at, 426 + y).every((v, i) => source[i] === v);
      return [left[3], match(x - 18, left), match(959 - (x - 18), right), left[0] !== right[0]];
    });
    train.dispose();
    art.dispose();
    return probes;
  });
  expect(orientation).toEqual([
    [255, true, true, true],
    [0, false, false, false],
    [255, true, true, true],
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
      [2880, 1800],
      [1170, 2532],
    ]) {
      c.width = width;
      c.height = height;
      train.draw(ctx, width, 0, false, 0, false);
      const x = Math.round(Math.min((49 * height) / 600, 0.061 * width)),
        y = Math.round(height * 0.42);
      const sample = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data;
      const left = sample(x, y),
        right = sample(width - 1 - x, y);
      // The steam above the mug is translucent and can drift across glass.
      // Check the opaque furnishings before those particles are drawn.
      const frame = train.buffer.getImageData(0, Math.ceil(height / 300), width, height).data;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      train.clipWindow(ctx, 0);
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      const rain = ctx.getImageData(0, 0, width, height).data;
      let gaps = 0;
      for (let i = 3; i < rain.length; i += 4) if (frame[i] + rain[i] !== 255) gaps++;
      views.push({
        gaps,
        lit: left[0] > right[0] && left[1] > right[1] && left[0] < 245,
        opening: sample(width / 2, y)[3],
      });
    }
    train.dispose();
    art.dispose();
    return views;
  });
  expect(views).toEqual(Array(6).fill({ gaps: 0, lit: true, opening: 255 }));
});

test('portrait shows the same ridges, tree line and sky as the centre of a wider view', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({
        speed: 0,
        reducedMotion: true,
        weather: 'clear',
        timeMode: 'fixed',
        hour: 14.5,
        seed: 42,
        position: 1250,
        view: 'immersive',
      }),
    ),
  );
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const view = () =>
    page.locator('canvas').evaluate(async (c) => {
      const strip = c.getContext('2d')!.getImageData(c.width / 2 - 115, 154, 230, 180);
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', strip.data))];
    });
  const landscape = await view();
  for (const width of [360, 498, 500, 960]) {
    await page.setViewportSize({ width, height: 600 });
    await expect.poll(() => page.locator('canvas').evaluate((c) => c.width)).toBe(width);
    await expect.poll(view).toEqual(landscape);
  }
});

test('rain changes the lake and twilight stays continuous in software and native water', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const results = await page.evaluate(async () => {
    const path = '/src/scene/water.ts';
    const { Lake } = await import(path);
    const lake = new Lake();
    const source = document.createElement('canvas'),
      out = document.createElement('canvas');
    source.width = out.width = 480;
    source.height = out.height = 600;
    const ctx = out.getContext('2d', { willReadFrequently: true })!,
      land = source.getContext('2d')!;
    land.fillStyle = '#7d9a69';
    land.fillRect(0, 0, 480, 600);
    const draw = (night: number, rain: number, clock = 2, origin = -270) => {
      ctx.clearRect(0, 0, 480, 600);
      lake.draw(ctx, source, 1, origin, clock, 42, night, rain);
      return ctx.getImageData(10, 310, 460, 160).data;
    };
    const diff = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let sum = 0;
      for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
      return sum / a.length;
    };
    const gl = lake.gl;
    const regular = draw(0, 0),
      wet = draw(0, 1),
      dark = draw(1, 0);
    lake.gl = null;
    const fallback = draw(0, 0);
    const results = {
      repeat: diff(fallback, draw(0, 0, 2.01)),
      wave: diff(fallback, draw(0, 0, 2.4)),
      travel: diff(fallback, draw(0, 0, 2, -269)),
      rain: diff(fallback, draw(0, 1)),
      sunset: diff(draw(0.499, 0), draw(0.501, 0)),
      dayError: diff(regular, fallback),
      rainError: diff(wet, draw(0, 1)),
      nightError: diff(dark, draw(1, 0)),
    };
    lake.gl = gl;
    lake.dispose();
    return results;
  });
  expect(results.repeat).toBe(0);
  expect(results.wave).toBeGreaterThan(0);
  expect(results.travel).toBeGreaterThan(0);
  expect(results.rain).toBeGreaterThan(5);
  expect(results.sunset).toBeLessThan(1);
  for (const error of [results.dayError, results.rainError, results.nightError])
    expect(error).toBeLessThan(2);
});
test('glass beads stay on the upper pane after opening and clear the whole lower view', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const pairs = await page.evaluate(async () => {
    const weather = '/src/scene/weather.ts',
      assets = '/src/scene/assets.ts',
      carriage = '/src/scene/carriage.ts';
    const { drawWeather } = await import(weather),
      { AssetLibrary } = await import(assets),
      { Carriage } = await import(carriage);
    const art = new AssetLibrary();
    await art.load(() => {});
    const train = new Carriage(art);
    const result = [];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    for (const [w, h] of [
      [960, 600],
      [1170, 2532],
      [1708, 960],
    ]) {
      canvas.width = w;
      canvas.height = h;
      const unit = h / 600;
      for (const open of [false, true]) {
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        ctx.scale(unit, unit);
        train.clipWindow(ctx, 0);
        drawWeather(ctx, w / unit, 0, 42, { rain: 0, wetness: 1 }, false, open);
        ctx.restore();
        const d = ctx.getImageData(0, 0, w, h).data;
        let above = 0,
          below = 0;
        for (let i = 3; i < d.length; i += 4)
          if (d[i]) {
            if (Math.floor(i / 4 / w) > 251 * unit) below++;
            else above++;
          }
        result.push({ open, above, below });
      }
    }
    train.dispose();
    art.dispose();
    return result;
  });
  for (const { open, above, below } of pairs) {
    expect(above).toBeGreaterThan(0);
    if (open) expect(below).toBe(0);
    else expect(below).toBeGreaterThan(0);
  }
});

test('repositioning a possession updates the render and preserves the carriage', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const result = await page.evaluate(async () => {
    const assets = '/src/scene/assets.ts',
      carriage = '/src/scene/carriage.ts',
      objects = '/src/scene/possessions.ts';
    const { AssetLibrary } = await import(assets),
      { Carriage } = await import(carriage),
      { defaults } = await import(objects);
    const art = new AssetLibrary();
    await art.load(() => {});
    const train = new Carriage(art);
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    // Match the engine when comparing the animated fabric at identical times.
    ctx.imageSmoothingEnabled = false;
    const render = (t: number) => {
      ctx.clearRect(0, 0, 960, 600);
      train.draw(ctx, 960, 0, false, 0, true, t);
      return ctx.getImageData(0, 0, 960, 600).data;
    };
    const original = render(2);
    const later = render(4);
    train.setPlacements([{ ...defaults[0], surface: 'right' }, defaults[2], defaults[3]]);
    const moved = render(2);
    train.setPlacements(defaults);
    const restored = render(2);
    const diff = (a: Uint8ClampedArray, x: number, y: number, w: number, h: number) => {
      let d = 0;
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) {
          const k = (j * 960 + i) * 4;
          if (
            a[k] !== original[k] ||
            a[k + 1] !== original[k + 1] ||
            a[k + 2] !== original[k + 2] ||
            a[k + 3] !== original[k + 3]
          )
            d++;
        }
      return d;
    };
    train.dispose();
    art.dispose();
    return [
      diff(later, 350, 426, 52, 78),
      diff(later, 812, 514, 142, 85),
      diff(moved, 0, 400, 170, 200),
      diff(moved, 0, 0, 960, 405),
      diff(restored, 0, 0, 960, 600),
    ];
  });
  expect(result[0]).toBeGreaterThan(0);
  expect(result[1]).toBeGreaterThan(0);
  expect(result[2]).toBeGreaterThan(500);
  expect(result.slice(3)).toEqual([0, 0]);
});
