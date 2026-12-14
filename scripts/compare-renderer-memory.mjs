import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const reports = [];
for (const phase of ['before', 'after']) {
  const browser = await chromium.launch({
    args: ['--use-angle=metal', '--enable-gpu', '--enable-precise-memory-info'],
  });
  const browserCDP = await browser.newBrowserCDPSession();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ speed: 0, seed: 42, position: 0 }),
    ),
  );
  await page.goto(phase === 'before' ? 'http://127.0.0.1:5174' : 'http://127.0.0.1:5173');
  await page.locator('.app:not(.is-loading)').waitFor();
  const listen = page.getByRole('button', { name: 'Listen to the journey', exact: true });
  await listen.click();
  await listen.waitFor({ state: 'hidden' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    );
  const processes = async () => (await browserCDP.send('SystemInfo.getProcessInfo')).processInfo;
  const memory = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const pid = (await processes()).find((p) => p.type === 'renderer').id;
    return {
      collectedHeapBytes: (await metrics()).JSHeapUsedSize,
      rendererRssBytes:
        Number(
          execFileSync('ps', ['-o', 'rss=', '-p', String(pid)])
            .toString()
            .trim(),
        ) * 1024,
      stats: await page.evaluate(() => window.__ontrack.stats()),
    };
  };
  for (let i = 0; i < 150; i++) {
    await page.evaluate((position) => window.__ontrack.set({ position }), i * 640);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  }
  await page.evaluate(() => window.__ontrack.set({ position: 0, speed: 20 }));
  await page.waitForTimeout(12000);
  const initial = await memory();
  const start = await metrics(),
    beforeProcesses = await processes();
  await page.waitForTimeout(20000);
  const end = await metrics(),
    afterProcesses = await processes();
  const seconds = end.Timestamp - start.Timestamp;
  const cpu = afterProcesses.reduce((sum, p) => {
    const old = beforeProcesses.find((q) => q.id === p.id);
    return sum + (old ? Math.max(0, p.cpuTime - old.cpuTime) : 0);
  }, 0);
  const report = {
    phase,
    audio: true,
    warmSeeks: 150,
    seconds,
    mainThreadPercent: (100 * (end.TaskDuration - start.TaskDuration)) / seconds,
    browserProcessCpuPercent: (100 * cpu) / seconds,
    initial,
    final: await memory(),
    errors,
  };
  reports.push(report);
  await browser.close();
  console.log(report);
}
await fs.writeFile(
  '.verification/refinement/memory-comparison.json',
  JSON.stringify(reports, null, 2),
);
if (reports.some((r) => r.errors.length)) process.exitCode = 1;
