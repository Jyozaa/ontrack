import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const out = '.verification/refinement';
for (const phase of ['before', 'after']) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ speed: 0, reducedMotion: true, position: 0, view: 'immersive' }),
    ),
  );
  await page.goto(phase === 'before' ? 'http://127.0.0.1:5174' : 'http://127.0.0.1:5173');
  await page.locator('.app:not(.is-loading)').waitFor();
  await page.waitForTimeout(1700);
  for (const position of [0, 140, 546, 1000, 1250, 2700]) {
    await page.evaluate((position) => window.__ontrack.set({ position }), position);
    await page.waitForTimeout(350);
    await page.screenshot({ path: out + '/' + phase + '/position-' + position + '.png' });
  }
  if (phase === 'after') {
    await page.evaluate(() => window.__ontrack.set({ position: 0, view: 'standard' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: out + '/after/walnut.png' });
    for (const [name, width, height] of [
      ['portrait', 390, 844],
      ['tablet', 820, 1180],
      ['landscape-mobile', 844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(300);
      await page.screenshot({ path: out + '/after/' + name + '-composed.png' });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() =>
      window.__ontrack.set({
        position: 140,
        reducedMotion: false,
        hour: 0,
        weather: 'clear',
        readingLight: true,
      }),
    );
    await page.waitForTimeout(22000);
    await page.screenshot({ path: out + '/after/night.png' });
    await page.evaluate(() => window.__ontrack.set({ weather: 'rain' }));
    await page.waitForTimeout(10000);
    await page.screenshot({ path: out + '/after/rain.png' });
    await page.evaluate(() =>
      window.__ontrack.set({ hour: 14.5, weather: 'fog', readingLight: false }),
    );
    await page.waitForTimeout(22000);
    await page.screenshot({ path: out + '/after/fog.png' });
  }
  await context.close();
}
await browser.close();
console.log('paired and responsive captures complete');
