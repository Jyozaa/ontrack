import { test, expect, type Page } from '@playwright/test';

async function ready(page: Page) {
  // Use the supported low graphics preset for deterministic software-rendered
  // CI interactions. Visual quality is inspected separately in real captures.
  await page.addInitScript(() => {
    if (!localStorage.getItem('ontrack.preferences'))
      localStorage.setItem(
        'ontrack.preferences',
        JSON.stringify({ quality: 'low', speed: 8, position: 0, hour: 14.5 }),
      );
  });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByText('Taking your seat', { exact: true })).toBeHidden({ timeout: 40_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
}
async function panel(page: Page, name: string) {
  if (await page.getByRole('dialog').count())
    await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
}
async function range(page: Page, label: string, value: string) {
  await page.getByRole('slider', { name: label, exact: true }).fill(value);
}

test('audio waits for a gesture, mixes independent layers and restores levels across reload', async ({
  page,
}) => {
  const audioRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/audio\/.*\.mp3/.test(request.url())) audioRequests.push(request.url());
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await ready(page);
  expect(audioRequests).toHaveLength(0);
  await panel(page, 'Sound');
  await range(page, 'Train carriage', '0.31');
  await range(page, 'Birds & countryside', '0.72');
  await range(page, 'Quiet typing', '0.15');
  expect(audioRequests).toHaveLength(0);
  await page.getByRole('button', { name: 'Enable sound', exact: true }).click();
  await expect.poll(() => audioRequests.length).toBe(2);
  await expect(page.getByRole('button', { name: 'Enable sound', exact: true })).toHaveCount(0);
  await expect(page.getByRole('slider', { name: 'Train carriage', exact: true })).toHaveValue(
    '0.31',
  );
  await expect(page.getByRole('slider', { name: 'Birds & countryside', exact: true })).toHaveValue(
    '0.72',
  );
  await page.getByRole('checkbox', { name: 'Open the window latch', exact: false }).check();
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('m');
  }
  await expect(page.getByRole('button', { name: 'Mute audio', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Taking your seat', { exact: true })).toBeHidden({ timeout: 40_000 });
  // Preference persistence is deliberately separate from autoplay permission.
  expect(audioRequests).toHaveLength(2);
  await panel(page, 'Sound');
  await expect(page.getByRole('button', { name: 'Enable sound', exact: true })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Train carriage', exact: true })).toHaveValue(
    '0.31',
  );
  await expect(page.getByRole('slider', { name: 'Birds & countryside', exact: true })).toHaveValue(
    '0.72',
  );
  await expect(page.getByRole('slider', { name: 'Quiet typing', exact: true })).toHaveValue('0.15');
  await expect(
    page.getByRole('checkbox', { name: 'Open the window latch', exact: false }),
  ).toBeChecked();
  expect(errors).toEqual([]);
});

test('weather, time, quality, reduced motion and immersive keyboard controls remain functional', async ({
  page,
}) => {
  await ready(page);
  await panel(page, 'Weather');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await page.getByRole('button', { name: 'Rain', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Night', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Rain', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Time follows', { exact: true }).selectOption('local');
  await expect(page.getByRole('slider', { name: 'Time of day', exact: true })).toHaveCount(0);
  await page.getByLabel('Time follows', { exact: true }).selectOption('fixed');
  await page.getByRole('button', { name: 'Day', exact: true }).click();
  await page.getByRole('button', { name: 'Fog', exact: true }).click();
  await panel(page, 'Settings');
  const graphics = page.getByLabel('Graphics quality', { exact: true });
  if (await graphics.isEnabled()) await graphics.selectOption('low');
  else {
    await expect(graphics).toHaveValue('low');
    await expect
      .poll(() => page.evaluate(() => window.__ontrack?.stats()?.waterMode))
      .toBe('canvas-water');
    await expect(
      page.getByText('Reduced resolution while software graphics are active.'),
    ).toBeVisible();
  }
  await page.getByRole('checkbox', { name: 'Reduce environmental motion', exact: false }).check();
  await expect(
    page.getByRole('checkbox', { name: 'Gentle carriage sway', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('main')).toHaveClass(/reduce-motion/);
  await page.reload();
  await expect(page.getByText('Taking your seat', { exact: true })).toBeHidden({ timeout: 40_000 });
  await panel(page, 'Settings');
  await expect(page.getByLabel('Graphics quality', { exact: true })).toHaveValue('low');
  await expect(
    page.getByRole('checkbox', { name: 'Reduce environmental motion', exact: false }),
  ).toBeChecked();
  await panel(page, 'Weather');
  await expect(page.getByRole('button', { name: 'Fog', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await page.keyboard.press('i');
  await expect(page.locator('main')).toHaveClass(/view-immersive/);
  // Keyboard focus keeps essential controls visible. Move focus back to the
  // scenery before checking the deliberate inactivity hide.
  await page.locator('canvas').click({ position: { x: 20, y: 200 } });
  await page.mouse.move(10, 10);
  await expect(
    page.getByRole('button', { name: 'Show carriage controls', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('navigation', { name: 'Carriage controls', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.getByRole('dialog', { name: 'Focus timer', exact: true })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close panel', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByLabel('Working on', { exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close panel', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('i');
  await expect(page.locator('main')).toHaveClass(/view-standard/);
});

test.describe('mobile carriage', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('controls and dialogs fit a narrow viewport and support touch tasks', async ({ page }) => {
    await ready(page);
    await expect(
      page.getByRole('navigation', { name: 'Carriage controls', exact: true }),
    ).toBeInViewport();
    await page.getByRole('button', { name: 'Tasks', exact: true }).tap();
    await page.getByRole('textbox', { name: 'New task', exact: true }).fill('Read on the train');
    await page.getByRole('button', { name: 'Add', exact: true }).tap();
    await expect(
      page.getByRole('checkbox', { name: 'Complete Read on the train', exact: true }),
    ).toBeVisible();
    const bounds = await page.getByRole('dialog').boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(391);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(845);
    await expect(page.getByRole('button', { name: 'Close panel', exact: true })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Tasks', exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
      false,
    );
  });
});
