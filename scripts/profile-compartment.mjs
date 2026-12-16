import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const phase = process.argv[2] ?? 'after',
  seconds = Number(process.argv[3] ?? 180),
  out = (process.env.ONTRACK_PROFILE_ROOT ?? '.verification/compartment') + '/' + phase;
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  args:
    process.env.ONTRACK_SOFTWARE_RENDERING === '1'
      ? ['--disable-webgl', '--enable-precise-memory-info']
      : ['--use-angle=metal', '--enable-gpu', '--enable-precise-memory-info'],
});
const browserCDP = await browser.newBrowserCDPSession();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  recordVideo:
    process.env.ONTRACK_VIDEO === '0'
      ? undefined
      : { dir: out, size: { width: 1280, height: 800 } },
});
const page = await context.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await page.addInitScript(() =>
  localStorage.setItem(
    'ontrack.preferences',
    JSON.stringify({ speed: 8, position: 0, seed: 42, view: 'immersive' }),
  ),
);
await page.goto(
  process.env.ONTRACK_RENDER_URL ??
    (phase === 'before' ? 'http://127.0.0.1:5175' : 'http://127.0.0.1:5173'),
);
await page.locator('.app:not(.is-loading)').waitFor();
await page.keyboard.press('i');
await page.getByRole('button', { name: 'Listen to the journey', exact: true }).click();
await page.keyboard.press('i');
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
const read = async () =>
  Object.fromEntries(
    (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
  );
const processes = async () => (await browserCDP.send('SystemInfo.getProcessInfo')).processInfo;
const heap = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  return (await read()).JSHeapUsedSize;
};
await page.evaluate(() => {
  const state = { bins: new Uint32Array(2001), count: 0, last: 0, max: 0, raf: 0 };
  const tick = (now) => {
    if (state.last) {
      const dt = now - state.last;
      state.bins[Math.min(2000, Math.round(dt * 10))]++;
      state.count++;
      state.max = Math.max(state.max, dt);
    }
    state.last = now;
    state.raf = requestAnimationFrame(tick);
  };
  window.__pacingProbe = state;
  state.raf = requestAnimationFrame(tick);
});
const initialHeap = await heap(),
  samples = [],
  start = Date.now();
let last = await read(),
  lastProcesses = await processes(),
  birdCapture = false;
while (Date.now() - start < seconds * 1000) {
  await page.waitForTimeout(Math.min(1000, seconds * 1000 - (Date.now() - start)));
  const now = await read(),
    proc = await processes(),
    elapsed = now.Timestamp - last.Timestamp;
  const cpu = proc.reduce((sum, p) => {
    const old = lastProcesses.find((q) => q.id === p.id);
    return sum + (old ? Math.max(0, p.cpuTime - old.cpuTime) : 0);
  }, 0);
  const pid = proc.find((p) => p.type === 'renderer').id;
  const sample = {
    seconds: (Date.now() - start) / 1000,
    mainThreadPercent: (100 * (now.TaskDuration - last.TaskDuration)) / elapsed,
    browserCpuPercent: (100 * cpu) / elapsed,
    rssBytes:
      Number(
        execFileSync('ps', ['-o', 'rss=', '-p', String(pid)])
          .toString()
          .trim(),
      ) * 1024,
    heapBytes: now.JSHeapUsedSize,
    stats: await page.evaluate(() => window.__ontrack.stats()),
  };
  samples.push(sample);
  last = now;
  lastProcesses = proc;
  if (process.env.ONTRACK_SNAPSHOT_BIRDS !== '0' && sample.stats?.birds > 0 && !birdCapture) {
    await page.screenshot({ path: out + '/birds.png' });
    birdCapture = true;
  }
  if (samples.length % 30 === 0)
    console.log(phase, Math.round(sample.seconds), sample.stats?.fps, sample.stats?.chunks);
}
const frameIntervals = await page.evaluate(() => {
  const state = window.__pacingProbe;
  cancelAnimationFrame(state.raf);
  const quantile = (p) => {
    let total = 0;
    for (let i = 0; i < state.bins.length; i++) {
      total += state.bins[i];
      if (total >= state.count * p) return i / 10;
    }
    return 200;
  };
  const result = {
    count: state.count,
    median: quantile(0.5),
    p95: quantile(0.95),
    p99: quantile(0.99),
    max: state.max,
  };
  delete window.__pacingProbe;
  return result;
});
await page.screenshot({ path: out + '/travel-end.png' });
const travelHeap = await heap();
await page.evaluate(() => window.__ontrack.set({ speed: 0, reducedMotion: true }));
await page.waitForTimeout(5000);
const passes = [];
for (let pass = 0; pass < 2; pass++) {
  for (let i = 0; i < 200; i++) {
    await page.evaluate((position) => window.__ontrack.set({ position }), i * 640);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  }
  await page.evaluate(() => window.__ontrack.set({ position: 0 }));
  await page.waitForTimeout(1100);
  passes.push({ heap: await heap(), stats: await page.evaluate(() => window.__ontrack.stats()) });
}
const idleStart = await read(),
  idleFrames = await page.evaluate(() => window.__ontrack.stats().renderedFrames);
await page.waitForTimeout(10000);
const idleEnd = await read();
const idle = {
  seconds: idleEnd.Timestamp - idleStart.Timestamp,
  frames: await page.evaluate(
    (start) => window.__ontrack.stats().renderedFrames - start,
    idleFrames,
  ),
  mainThreadPercent:
    (100 * (idleEnd.TaskDuration - idleStart.TaskDuration)) /
    (idleEnd.Timestamp - idleStart.Timestamp),
};
const report = {
  phase,
  requestedSeconds: seconds,
  continuousSeconds: samples.at(-1).seconds,
  viewport: { width: 1440, height: 900, dpr: 2 },
  audio: true,
  recording: Boolean(page.video()),
  initialHeap,
  travelHeap,
  passes,
  idle,
  frameIntervals,
  samples,
  errors,
};
await fs.writeFile(out + '/performance.json', JSON.stringify(report, null, 2));
const video = page.video();
await context.close();
if (video) await fs.rename(await video.path(), out + '/journey-raw.webm');
await browser.close();
console.log(phase, 'complete', idle, errors);
if (errors.length) process.exitCode = 1;
