import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
const fingerprint = (png: string) => createHash('sha256').update(png).digest('hex');
test('rain and night palettes render without errors and postcards contain the actual scene', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  await page.getByRole('button', { name: 'Weather', exact: true }).click();
  await page.getByRole('button', { name: 'Rain', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__ontrack?.stats()?.rain), { timeout: 15000 })
    .toBeGreaterThan(0.85);
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__ontrack?.stats()?.night), { timeout: 25000 })
    .toBeGreaterThan(0.9);
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'Journey', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a postcard', exact: true }).click();
  const file = await (await download).path();
  expect(file).toBeTruthy();
  const { width, height } = await sharp(file!).metadata();
  expect(width).toBeGreaterThan(500);
  expect(height).toBeGreaterThan(400);
  const stats = await sharp(file!).stats();
  expect(stats.channels.slice(0, 3).reduce((s, c) => s + c.mean, 0)).toBeGreaterThan(30);
  expect(stats.entropy).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});
test('a missing sprite shows a recoverable load error and a retry enters the carriage', async ({
  page,
}) => {
  let fail = true;
  await page.route('**/alpine/spruce-1.png', (route) => (fail ? route.abort() : route.continue()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'A moment at the station' })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try loading again' }).click();
  await page.locator('.app:not(.is-loading)').waitFor();
  await expect(page.getByRole('button', { name: 'Focus', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A moment at the station' })).toHaveCount(0);
});
test('stopped scenery remains alive and the reduced-motion postcard stays still', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ position: 123, speed: 0, reducedMotion: false }),
    ),
  );
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  const pixels = () => page.locator('canvas').evaluate((c) => c.toDataURL());
  const first = await pixels();
  await page.waitForTimeout(650);
  expect(await pixels()).not.toBe(first);
  await expect.poll(() => page.evaluate(() => window.__ontrack?.stats()?.position)).toBe(123);
  await page.evaluate(() => window.__ontrack!.set({ reducedMotion: true }));
  await page.waitForTimeout(150);
  const resting = await pixels();
  await page.waitForTimeout(350);
  expect(await pixels()).toBe(resting);
  await page.evaluate(() => window.__ontrack!.set({ speed: 8 }));
  await expect
    .poll(() => page.evaluate(() => window.__ontrack?.stats()?.position))
    .toBeGreaterThan(123);
  await page.evaluate(() => window.__ontrack!.set({ speed: 0 }));
  await expect.poll(() => page.evaluate(() => window.__ontrack?.stats()?.speed)).toBe(0);
  const stop = await page.evaluate(() => window.__ontrack!.stats()!.position);
  await page.waitForTimeout(1100);
  expect(await page.evaluate(() => window.__ontrack!.stats()!.position)).toBe(stop);
});
test('streamed raster caches stay bounded and revisiting a section reproduces the pixels', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ position: 55, speed: 0, reducedMotion: true }),
    ),
  );
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  await expect.poll(() => page.evaluate(() => window.__ontrack?.stats()?.position)).toBe(55);
  const output = await page.locator('canvas').evaluate((c) => c.toDataURL());
  await page.evaluate(async () => {
    for (let i = 0; i < 160; i++) {
      window.__ontrack!.set({ position: i * 615 });
      await new Promise(requestAnimationFrame);
    }
    window.__ontrack!.set({ position: 55 });
    await new Promise(requestAnimationFrame);
  });
  expect(fingerprint(await page.locator('canvas').evaluate((c) => c.toDataURL()))).toBe(
    fingerprint(output),
  );
  const stats = await page.evaluate(() => window.__ontrack!.stats()!);
  expect(stats.chunks).toBeLessThanOrEqual(
    4 * (Math.ceil((stats.width * 600) / stats.height / 384) + 1),
  );
});

test('fully still scenery suspends RAF and preferences wake a single render loop', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ speed: 0, reducedMotion: true, timeMode: 'fixed' }),
    ),
  );
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  await expect.poll(() => page.evaluate(() => window.__ontrack?.stats()?.idle)).toBe(true);
  const frames = await page.evaluate(() => window.__ontrack!.stats()!.renderedFrames);
  await page.waitForTimeout(1400);
  expect(await page.evaluate(() => window.__ontrack!.stats()!.renderedFrames)).toBe(frames);
  const before = await page.locator('canvas').evaluate((c) => c.toDataURL());
  await page.evaluate(() => window.__ontrack!.set({ readingLight: true }));
  await expect
    .poll(() => page.evaluate(() => window.__ontrack!.stats()!.renderedFrames))
    .toBeGreaterThan(frames);
  expect(await page.locator('canvas').evaluate((c) => c.toDataURL())).not.toBe(before);
  await page.evaluate(() => window.__ontrack!.set({ speed: 8 }));
  await expect
    .poll(() => page.evaluate(() => window.__ontrack!.stats()!.position))
    .toBeGreaterThan(0);
});

test('a graphics interruption recovers without accumulating canvases', async ({ page }) => {
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  await page.locator('canvas').dispatchEvent('contextlost');
  await expect(page.getByRole('heading', { name: 'A moment at the station' })).toBeVisible();
  await page.getByRole('button', { name: 'Try loading again' }).click();
  await page.locator('.app:not(.is-loading)').waitFor();
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('software water recovery remains readable when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl') return null;
      return original.call(this, type, ...args);
    } as typeof original;
  });
  await page.goto('/');
  await page.locator('.app:not(.is-loading)').waitFor();
  await expect
    .poll(() => page.evaluate(() => window.__ontrack?.stats()?.waterMode))
    .toBe('canvas-water');
  const png = await page.locator('canvas').evaluate((c) => c.toDataURL().split(',')[1]);
  expect((await sharp(Buffer.from(png, 'base64')).stats()).entropy).toBeGreaterThan(2);
});
