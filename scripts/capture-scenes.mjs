import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const output = '.verification/screenshots';
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args:
    process.platform === 'darwin'
      ? ['--use-angle=metal', '--enable-gpu']
      : ['--use-angle=swiftshader', '--enable-webgl'],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const errors = [];
const metrics = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
});
await page.addInitScript(() =>
  localStorage.setItem(
    'ontrack.preferences',
    JSON.stringify({
      seed: 42,
      position: 0,
      speed: 0,
      hour: 14.5,
      weather: 'clear',
      quality: 'balanced',
      reducedMotion: false,
      view: 'standard',
    }),
  ),
);
await page.goto('http://127.0.0.1:5173/');
await page.screenshot({ path: `${output}/loading.png` });
await page.locator('.app:not(.is-loading)').waitFor();
await page.waitForTimeout(1800);
async function capture(name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${output}/${name}.png` });
  const raw = await page.locator('.scene-host').getAttribute('data-metrics');
  metrics.push({ name, ...JSON.parse(raw ?? '{}') });
  console.log(name);
}
async function set(patch) {
  await page.evaluate((patch) => window.__ontrack.set(patch), patch);
  await page.waitForTimeout(1600);
}
await capture('initial');
for (const [name, position] of [
  ['farmland', 1330],
  ['village', 2580],
  ['station', 2730],
  ['woodland', 3830],
  ['lakeside', 5080],
  ['mountains', 6330],
  ['tunnel', 6900],
  ['passing-train', 0],
]) {
  if (name === 'passing-train')
    await page.evaluate(async () => {
      const { hash } = await import('/src/world/generation.ts');
      for (let block = 0; block < 10; block++)
        if (hash(block, 41, 42) > 0.28) {
          window.__ontrack.set({ position: block * 2000 + 760 + hash(block, 40, 42) * 540 + 15 });
          break;
        }
    });
  else await set({ position });
  await capture(name);
}
await set({ position: 0, weather: 'rain' });
await page.waitForTimeout(9000);
await capture('rain');
await set({ weather: 'fog' });
await page.waitForTimeout(9000);
await capture('fog');
await set({ weather: 'clear', hour: 17.5 });
await page.waitForTimeout(14000);
await capture('golden');
await set({ hour: 23, readingLight: true, position: 2580 });
await page.waitForTimeout(16000);
await capture('night');
await set({ hour: 14.5, readingLight: false, position: 0 });
await page.waitForTimeout(16000);
for (const panel of ['Focus', 'Tasks', 'Sound', 'Journey', 'Weather', 'Journal', 'Settings']) {
  await page.getByRole('button', { name: panel, exact: true }).click();
  await capture(`panel-${panel.toLowerCase()}`);
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
}
await set({ view: 'minimal' });
await capture('minimal');
await set({ view: 'immersive' });
await page.waitForTimeout(4100);
await capture('immersive');
await set({ view: 'standard' });
await page.setViewportSize({ width: 390, height: 844 });
await capture('mobile');
await page.getByRole('button', { name: 'Weather', exact: true }).click();
await capture('mobile-weather');
await fs.writeFile(
  '.verification/capture-report.json',
  JSON.stringify({ date: new Date().toISOString(), metrics, errors }, null, 2),
);
await browser.close();
if (errors.length) process.exitCode = 1;
