import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const browser = await chromium.launch({
  headless: true,
  args:
    process.platform === 'darwin'
      ? ['--use-angle=metal', '--enable-gpu', '--enable-precise-memory-info']
      : ['--use-angle=swiftshader', '--enable-webgl', '--enable-precise-memory-info'],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
const errors = [];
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
const began = Date.now();
await page.goto('http://127.0.0.1:5173/');
await page.locator('.app:not(.is-loading)').waitFor();
const readyMs = Date.now() - began;
const renderer = await page.locator('canvas').evaluate((canvas) => {
  const gl = canvas.getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
});
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
const samples = [];
async function frameWait(count = 12) {
  await page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let i = 0;
        function frame() {
          if (++i >= count) resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }),
    count,
  );
}
async function jump(position) {
  await page.evaluate((position) => window.__ontrack.set({ position, speed: 0 }), position);
  await frameWait();
}
async function heap() {
  await cdp.send('HeapProfiler.collectGarbage');
  const m = await cdp.send('Performance.getMetrics');
  return m.metrics.find((m) => m.name === 'JSHeapUsedSize')?.value;
}
// Visit each region before comparing scene residency. GPU upload remains lazy.
for (const position of [0, 1330, 2580, 3830, 5080, 6330, 6900]) await jump(position);
await jump(0);
await page.waitForTimeout(2000);
const baseline = {
  metrics: await page.evaluate(() => window.__ontrack.stats()),
  heap: await heap(),
};
let maxChunks = 0,
  maxGeometries = 0,
  maxTextures = 0;
const stressStarted = Date.now();
for (let step = 0; step < 300; step++) {
  await jump(step * 160);
  if (step % 10 === 0) {
    const m = await page.evaluate(() => window.__ontrack.stats());
    if (m) {
      samples.push(m);
      maxChunks = Math.max(maxChunks, m.chunks);
      maxGeometries = Math.max(maxGeometries, m.geometries);
      maxTextures = Math.max(maxTextures, m.textures);
    }
  }
}
await jump(0);
await page.waitForTimeout(2000);
const afterStress = {
  metrics: await page.evaluate(() => window.__ontrack.stats()),
  heap: await heap(),
};
console.log(
  JSON.stringify({
    stage: 'stress complete',
    seconds: (Date.now() - stressStarted) / 1000,
    baseline,
    afterStress,
    maxChunks,
    maxGeometries,
    maxTextures,
  }),
);
// Continuous foreground operation is measured separately from deliberately accelerated residency churn.
await page.evaluate(() => window.__ontrack.set({ position: 0, speed: 20 }));
const moving = [];
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(2000);
  moving.push(await page.evaluate(() => window.__ontrack.stats()));
}
const afterContinuous = {
  metrics: await page.evaluate(() => window.__ontrack.stats()),
  heap: await heap(),
};
const intervals = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const frames = [];
      let last = performance.now();
      function tick(now) {
        frames.push(now - last);
        last = now;
        if (frames.length === 300) resolve(frames);
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }),
);
const sorted = intervals.slice(1).sort((a, b) => a - b);
const quantile = (q) => sorted[Math.floor((sorted.length - 1) * q)];
await page.evaluate(() => window.__ontrack.set({ speed: 0 }));
await page.waitForTimeout(15000);
await jump(0);
await page.waitForTimeout(2000);
const returnedAfterContinuous = {
  metrics: await page.evaluate(() => window.__ontrack.stats()),
  heap: await heap(),
};
for (let step = 0; step < 300; step++) await jump(step * 160);
await jump(0);
await page.waitForTimeout(2000);
const afterSecondStress = {
  metrics: await page.evaluate(() => window.__ontrack.stats()),
  heap: await heap(),
};
const report = {
  date: new Date().toISOString(),
  renderer,
  viewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
  readyMs,
  stress: {
    streamedPositions: 600,
    distanceMetres: 95680,
    maxChunks,
    maxGeometries,
    maxTextures,
    baseline,
    afterStress,
    afterSecondStress,
  },
  continuous: { durationSeconds: 120, samples: moving, afterContinuous, returnedAfterContinuous },
  frameIntervals: { medianMs: quantile(0.5), p95Ms: quantile(0.95), p99Ms: quantile(0.99) },
  errors,
  scope:
    'Local Vite development build with actual Metal GPU. Accelerated chunk residency stress plus two minutes of continuous foreground operation; two accelerated 48 km passes; not a multi-hour endurance certification.',
};
await fs.mkdir('.verification', { recursive: true });
await fs.writeFile('.verification/performance.json', JSON.stringify(report, null, 2));
console.log(
  JSON.stringify({
    stage: 'complete',
    renderer,
    readyMs,
    frameIntervals: report.frameIntervals,
    errors,
  }),
);
await browser.close();
if (errors.length || maxChunks > 7) process.exitCode = 1;
