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
  const current = page.getByRole('dialog');
  if (await current.count())
    await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
async function addTask(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'New task', exact: true }).fill(name);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
}

test('tasks support creation, editing, ordering, completion, focus association and persistence', async ({
  page,
}) => {
  await ready(page);
  await panel(page, 'Tasks');
  await addTask(page, 'Read the chapter');
  await addTask(page, 'Make notes');
  await addTask(page, 'Review references');
  await page.getByRole('button', { name: 'Edit Make notes', exact: true }).click();
  await page.getByRole('textbox', { name: 'Edit task', exact: true }).fill('Write careful notes');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Move Review references up', exact: true }).click();
  await expect(page.locator('.task-label span')).toHaveText([
    'Read the chapter',
    'Review references',
    'Write careful notes',
  ]);
  await page.getByRole('checkbox', { name: 'Complete Read the chapter', exact: true }).check();
  await page.getByRole('button', { name: 'Focus on Write careful notes', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Unselect Write careful notes', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByText('Taking your seat', { exact: true })).toBeHidden({ timeout: 40_000 });
  await panel(page, 'Tasks');
  await expect(page.locator('.task-label span')).toHaveText([
    'Read the chapter',
    'Review references',
    'Write careful notes',
  ]);
  await expect(
    page.getByRole('checkbox', { name: 'Complete Read the chapter', exact: true }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Delete Review references', exact: true }).click();
  await expect(page.locator('.task-label span')).toHaveText([
    'Read the chapter',
    'Write careful notes',
  ]);
  await panel(page, 'Focus');
  await expect(page.getByLabel('Working on', { exact: true })).toHaveValue(/.+/);
  await expect(page.getByLabel('Working on', { exact: true }).locator('option:checked')).toHaveText(
    'Write careful notes',
  );
  await panel(page, 'Journal');
  await expect(page.locator('.journal-stats').getByText('1', { exact: true })).toBeVisible();
});

test('timer uses wall time across reload and retains a paused session without counting paused time', async ({
  page,
}) => {
  await ready(page);
  await panel(page, 'Focus');
  await page.getByRole('spinbutton', { name: 'Focus minutes', exact: true }).fill('3');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.clock.setSystemTime(new Date(Date.now() + 65_000));
  await expect(page.getByRole('timer')).toHaveText(/^01:5[0-5]$/);
  await page.reload();
  await expect(page.getByText('Taking your seat', { exact: true })).toBeHidden({ timeout: 40_000 });
  await panel(page, 'Focus');
  await expect(page.getByRole('timer')).toHaveText(/^01:[45]\d$/);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const paused = await page.getByRole('timer').textContent();
  await page.clock.setSystemTime(new Date(Date.now() + 300_000));
  await page.reload();
  await expect(page.getByText('Taking your seat', { exact: true })).toBeHidden({ timeout: 40_000 });
  await panel(page, 'Focus');
  await expect(page.getByRole('timer')).toHaveText(paused!);
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveText('03:00');
});

test('focus completion records a real journal session and stopwatch can be finished', async ({
  page,
}) => {
  await ready(page);
  await panel(page, 'Focus');
  await page.getByRole('spinbutton', { name: 'Focus minutes', exact: true }).fill('1');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.setSystemTime(new Date(Date.now() + 62_000));
  await expect(page.getByText('Session complete.', { exact: true })).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText('00:00');
  await panel(page, 'Journal');
  await expect(page.locator('.journal-list li')).toHaveCount(1);
  await expect(page.locator('.journal-list li')).toContainText('1 min');
  await panel(page, 'Focus');
  await page.getByLabel('Session', { exact: true }).selectOption('stopwatch');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.setSystemTime(new Date(Date.now() + 126_000));
  await expect(page.getByRole('timer')).toHaveText(/^0[12]:/);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveText('00:00');
  await panel(page, 'Journal');
  await expect(page.locator('.journal-list li')).toHaveCount(2);
  await expect(page.locator('.journal-list li').first()).toContainText('Stopwatch');
});
