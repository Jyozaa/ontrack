import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const seconds = Number(process.argv[2] ?? 45);
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ speed: 8, seed: 42, position: 0, view: 'immersive' }),
    ),
  );
  await page.goto('http://127.0.0.1:5173');
  await page.locator('.app:not(.is-loading)').waitFor();
  await page.keyboard.press('i');
  await page.getByRole('button', { name: 'Listen to the journey', exact: true }).click();
  await page.keyboard.press('i');
  await page.waitForTimeout(5000);
  const report = await page.evaluate(
    (seconds) =>
      new Promise((resolve) => {
        const bins = new Uint32Array(2001),
          begin = performance.now(),
          slow = [];
        let previous = begin,
          count = 0,
          max = 0;
        const tick = (now) => {
          const dt = now - previous;
          previous = now;
          bins[Math.min(2000, Math.round(dt * 10))]++;
          count++;
          max = Math.max(max, dt);
          if (dt > 25 && slow.length < 64)
            slow.push({ seconds: (now - begin) / 1000, intervalMs: dt });
          if (now - begin < seconds * 1000) requestAnimationFrame(tick);
          else {
            const quantile = (p) => {
              let total = 0;
              for (let i = 0; i < bins.length; i++) {
                total += bins[i];
                if (total >= count * p) return i / 10;
              }
              return 200;
            };
            resolve({
              seconds: (now - begin) / 1000,
              count,
              median: quantile(0.5),
              p95: quantile(0.95),
              p99: quantile(0.99),
              max,
              slow,
              stats: window.__ontrack.stats(),
            });
          }
        };
        requestAnimationFrame(tick);
      }),
    seconds,
  );
  await fs.mkdir('.verification/compartment/after', { recursive: true });
  await fs.writeFile(
    '.verification/compartment/after/pacing-uninterrupted.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(report);
} finally {
  await browser.close();
}
