import { test, expect } from '@playwright/test';
import sharp from 'sharp';
test('rain and night shaders render without errors and postcards contain the actual scene', async ({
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
test('a missing model shows a recoverable load error and a retry enters the carriage', async ({
  page,
}) => {
  let fail = true;
  await page.route('**/models/tree-1.glb', (route) => (fail ? route.abort() : route.continue()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'A moment at the station' })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try loading again' }).click();
  await page.locator('.app:not(.is-loading)').waitFor();
  await expect(page.getByRole('button', { name: 'Focus', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A moment at the station' })).toHaveCount(0);
});
