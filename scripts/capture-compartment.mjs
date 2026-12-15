import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const phase = process.argv[2] ?? 'after';
const out = (process.env.ONTRACK_CAPTURE_ROOT ?? '.verification/compartment') + '/' + phase;
const positions = process.env.ONTRACK_CAPTURE_POSITIONS?.split(',').map(Number) ?? [
  0, 140, 546, 1000, 1250, 2700,
];
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
await page.addInitScript(() =>
  localStorage.setItem(
    'ontrack.preferences',
    JSON.stringify({ speed: 0, reducedMotion: true, seed: 42, position: 0, view: 'immersive' }),
  ),
);
await page.goto(phase === 'before' ? 'http://127.0.0.1:5175' : 'http://127.0.0.1:5173');
await page.locator('.app:not(.is-loading)').waitFor();
await page.waitForTimeout(1000);
for (const position of positions) {
  await page.evaluate((position) => window.__ontrack.set({ position }), position);
  await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/position-' + position + '.png' });
}
for (const [name, width, height] of [
  ['wide', 1920, 1080],
  ['narrow', 1366, 768],
  ['laptop', 1280, 800],
  ['tablet', 820, 1180],
  ['portrait', 390, 844],
]) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => window.__ontrack.set({ position: 0 }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/' + name + '.png' });
}
await page.setViewportSize({ width: 1440, height: 900 });
for (const [name, hour, weather, readingLight] of [
  ['night', 0, 'clear', true],
  ['rain', 14.5, 'rain', false],
]) {
  await page.evaluate((p) => window.__ontrack.set(p), {
    hour,
    weather,
    readingLight,
    reducedMotion: false,
  });
  await page.waitForTimeout(24000);
  await page.screenshot({ path: out + '/' + name + '.png' });
}
if (phase === 'after') {
  const stats = [];
  for (const [label, width, height, dpr] of [
    ['dpr125', 1366, 768, 1.25],
    ['dpr150', 1280, 800, 1.5],
    ['dpr200', 1440, 900, 2],
    ['dpr300', 390, 844, 3],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: dpr,
    });
    const current = await context.newPage();
    await current.addInitScript(() =>
      localStorage.setItem(
        'ontrack.preferences',
        JSON.stringify({ speed: 0, reducedMotion: true, seed: 42, position: 0, view: 'immersive' }),
      ),
    );
    await current.goto('http://127.0.0.1:5173');
    await current.locator('.app:not(.is-loading)').waitFor();
    await current.waitForTimeout(400);
    await current.screenshot({ path: out + '/' + label + '.png' });
    stats.push({
      label,
      width,
      height,
      dpr,
      stats: await current.evaluate(() => window.__ontrack.stats()),
    });
    await context.close();
  }
  await fs.writeFile(out + '/display-matrix.json', JSON.stringify(stats, null, 2));
}
await browser.close();
console.log(phase + ' captures complete');
