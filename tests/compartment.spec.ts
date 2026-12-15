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
          if (layer === 'near' || layer === 'shore')
            scene.bank(reference, index, layer === 'near', false, 768);
          else scene.distant(reference, index, layer, false, 768);
          reference.setTransform(1, 0, 0, 1, 0, 0);
          if (layer === 'mist' || layer === 'hills') {
            reference.globalCompositeOperation = 'source-atop';
            reference.globalAlpha = layer === 'mist' ? 0.2 : 0.12;
            reference.fillStyle = '#b7d2df';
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
