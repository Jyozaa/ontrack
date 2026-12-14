import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    __renderLifecycle?: {
      visibility: (hidden: boolean) => void;
      stats: () => { requested: number; fired: number; pending: number; maxPending: number };
    };
  }
}

test('visibility changes while assets load cannot start duplicate rendering loops', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ontrack.preferences',
      JSON.stringify({ quality: 'low', speed: 0, position: 0, hour: 14.5 }),
    );
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Set<number>();
    let requested = 0,
      fired = 0,
      maxPending = 0;
    window.requestAnimationFrame = (callback) => {
      requested++;
      const id = request((time) => {
        pending.delete(id);
        fired++;
        callback(time);
      });
      pending.add(id);
      maxPending = Math.max(maxPending, pending.size);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
    // Browser visibility is simulated explicitly so headless and native runs
    // exercise the same loading race without relying on OS window activation.
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (hidden ? 'hidden' : 'visible'),
    });
    window.__renderLifecycle = {
      visibility: (value) => {
        hidden = value;
        document.dispatchEvent(new Event('visibilitychange'));
      },
      stats: () => ({ requested, fired, pending: pending.size, maxPending }),
    };
  });
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let intercepted = false;
  await page.route('**/alpine/spruce-1.png', async (route) => {
    intercepted = true;
    await blocked;
    await route.continue();
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => intercepted).toBe(true);
    await expect(page.getByText('Taking your seat', { exact: true })).toBeVisible();
    await page.evaluate(() => {
      const lifecycle = window.__renderLifecycle!;
      lifecycle.visibility(true);
      lifecycle.visibility(false);
      lifecycle.visibility(true);
      lifecycle.visibility(false);
    });
    expect(await page.evaluate(() => window.__renderLifecycle!.stats().requested)).toBe(0);
    release();
    await expect(page.locator('.app:not(.is-loading)')).toBeVisible({ timeout: 40_000 });
    await expect
      .poll(() => page.evaluate(() => window.__renderLifecycle!.stats().fired))
      .toBeGreaterThan(5);
    const active = await page.evaluate(() => window.__renderLifecycle!.stats());
    expect(active.pending).toBe(1);
    expect(active.maxPending).toBe(1);
    await page.evaluate(() => window.__renderLifecycle!.visibility(true));
    expect(await page.evaluate(() => window.__renderLifecycle!.stats().pending)).toBe(0);
    await page.evaluate(() => window.__renderLifecycle!.visibility(false));
    await expect.poll(() => page.evaluate(() => window.__renderLifecycle!.stats().pending)).toBe(1);
    expect(await page.evaluate(() => window.__renderLifecycle!.stats().maxPending)).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    release();
  }
});
