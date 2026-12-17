import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const duration = Number(process.argv[2] ?? 3600);
const out = process.env.ONTRACK_ENDURANCE_DIR ?? '.verification/refinement/endurance';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--enable-precise-memory-info'],
});
const browserCDP = await browser.newBrowserCDPSession();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
const errors = [];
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
    JSON.stringify({ position: 0, speed: 0, seed: 42, view: 'standard' }),
  ),
);
await page.goto(process.env.ONTRACK_RENDER_URL ?? 'http://127.0.0.1:4277');
await page.locator('.app:not(.is-loading)').waitFor();
await page.getByRole('button', { name: 'Listen to the journey', exact: true }).click();
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const read = async () =>
  Object.fromEntries(
    (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
  );
const processes = async () => {
  const { processInfo } = await browserCDP.send('SystemInfo.getProcessInfo');
  return processInfo.map((p) => ({ id: p.id, type: p.type, cpuTime: p.cpuTime }));
};
const heap = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  return (await read()).JSHeapUsedSize;
};
async function seek(position) {
  await page.evaluate((position) => window.__ontrack.set({ position, speed: 0 }), position);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}
for (let i = 0; i < 150; i++) await seek(i * 640);
await seek(0);
await page.waitForTimeout(1000);
const initial = {
  metrics: await read(),
  processes: await processes(),
  heap: await heap(),
  stats: await page.evaluate(() => window.__ontrack.stats()),
};
await page.evaluate(() => window.__ontrack.set({ speed: 20 }));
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
const started = Date.now(),
  samples = [];
let previous = initial;
while (Date.now() - started < duration * 1000) {
  await page.waitForTimeout(Math.min(10000, duration * 1000 - (Date.now() - started)));
  const metrics = await read(),
    proc = await processes();
  const elapsed = metrics.Timestamp - previous.metrics.Timestamp;
  const cpu = proc.reduce((sum, p) => {
    const before = previous.processes.find((q) => q.id === p.id);
    return sum + (before ? Math.max(0, p.cpuTime - before.cpuTime) : 0);
  }, 0);
  let rss = null;
  try {
    const pid = proc.find((p) => p.type === 'renderer')?.id;
    if (pid)
      rss =
        Number(
          execFileSync('ps', ['-o', 'rss=', '-p', String(pid)])
            .toString()
            .trim(),
        ) * 1024;
  } catch {}
  const sample = {
    seconds: (Date.now() - started) / 1000,
    mainThreadPercent: (100 * (metrics.TaskDuration - previous.metrics.TaskDuration)) / elapsed,
    browserProcessCpuPercent: (100 * cpu) / elapsed,
    rssBytes: rss,
    heapBytes: metrics.JSHeapUsedSize,
    stats: await page.evaluate(() => window.__ontrack.stats()),
  };
  if (samples.length % 30 === 0) sample.collectedHeapBytes = await heap();
  samples.push(sample);
  previous = { metrics, processes: proc };
  const report = {
    state: 'running',
    requestedSeconds: duration,
    startedAt: new Date(started).toISOString(),
    elapsedSeconds: sample.seconds,
    initial,
    samples,
    errors,
  };
  await fs.writeFile(out + '/progress.json', JSON.stringify(report, null, 2));
  if (samples.length % 6 === 0)
    console.log({
      minute: Math.floor(sample.seconds / 60),
      fps: sample.stats?.fps,
      tiles: sample.stats?.chunks,
      cpu: sample.mainThreadPercent,
      rss,
    });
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
await page.screenshot({ path: out + '/end.png' });
const final = {
  heap: await heap(),
  processes: await processes(),
  stats: await page.evaluate(() => window.__ontrack.stats()),
};
for (let i = 0; i < 150; i++) await seek(i * 640);
await seek(0);
await page.waitForTimeout(1000);
const returned = { heap: await heap(), stats: await page.evaluate(() => window.__ontrack.stats()) };
await page.evaluate(() => window.__ontrack.set({ speed: 0, reducedMotion: true }));
await page.waitForTimeout(1000);
const idleStart = await read(),
  idleFrames = await page.evaluate(() => window.__ontrack.stats()?.renderedFrames);
await page.waitForTimeout(20000);
const idleEnd = await read();
const idle = {
  seconds: idleEnd.Timestamp - idleStart.Timestamp,
  mainThreadPercent:
    (100 * (idleEnd.TaskDuration - idleStart.TaskDuration)) /
    (idleEnd.Timestamp - idleStart.Timestamp),
  framesBefore: idleFrames,
  framesAfter: await page.evaluate(() => window.__ontrack.stats()?.renderedFrames),
};
const report = {
  state: 'complete',
  frameIntervals,
  requestedSeconds: duration,
  startedAt: new Date(started).toISOString(),
  durationSeconds: (Date.now() - started) / 1000,
  continuousSeconds: samples.at(-1).seconds,
  initial,
  samples,
  final,
  returned,
  idle,
  errors,
};
await fs.writeFile(out + '/result.json', JSON.stringify(report, null, 2));
console.log({ state: 'complete', continuousSeconds: report.continuousSeconds, idle, errors });
await browser.close();
if (errors.length) process.exitCode = 1;
