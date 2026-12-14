import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const phase = process.argv[2] ?? 'after';
const out = '.verification/refinement/' + phase;
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--enable-precise-memory-info'],
});
const scenarios = [
  { name: 'slow', speed: 0.5, width: 1440, height: 900, dpr: 2 },
  { name: 'default', speed: 8, width: 1440, height: 900, dpr: 2 },
  { name: 'maximum', speed: 20, width: 1440, height: 900, dpr: 2 },
  { name: 'portrait', speed: 8, width: 390, height: 844, dpr: 3 },
  { name: 'laptop', speed: 8, width: 1280, height: 800, dpr: 1 },
  { name: 'stationary', speed: 0, width: 1440, height: 900, dpr: 2 },
];
const results = [];
for (const s of scenarios) {
  const context = await browser.newContext({
    viewport: { width: s.width, height: s.height },
    deviceScaleFactor: s.dpr,
    recordVideo: { dir: out, size: { width: s.width, height: s.height } },
  });
  const page = await context.newPage();
  await page.addInitScript(
    ({ speed }) =>
      localStorage.setItem(
        'ontrack.preferences',
        JSON.stringify({ speed, seed: 42, position: 546, view: 'immersive', reducedMotion: false }),
      ),
    s,
  );
  await page.goto(phase === 'before' ? 'http://127.0.0.1:5174' : 'http://127.0.0.1:5173');
  await page.locator('.app:not(.is-loading)').waitFor();
  await page.waitForTimeout((s.speed / 1.8) * 1000 + 800);
  await page.screenshot({ path: out + '/' + s.name + '.png' });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const read = async () =>
    Object.fromEntries(
      (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    );
  const start = await read();
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let previous = performance.now();
        const samples = [];
        function tick(now) {
          samples.push(now - previous);
          previous = now;
          if (samples.length >= 360) resolve(samples);
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }),
  );
  const end = await read();
  const sorted = frames.slice(1).sort((a, b) => a - b);
  results.push({
    ...s,
    median: sorted[Math.floor(sorted.length * 0.5)],
    p95: sorted[Math.floor(sorted.length * 0.95)],
    mainThreadPercent:
      (100 * (end.TaskDuration - start.TaskDuration)) / (end.Timestamp - start.Timestamp),
    stats: await page.evaluate(() => window.__ontrack?.stats()),
  });
  await context.close();
  await fs.rename(await page.video().path(), out + '/' + s.name + '.webm');
  console.log(s.name);
}
await fs.writeFile(out + '/metrics.json', JSON.stringify(results, null, 2));
await browser.close();
