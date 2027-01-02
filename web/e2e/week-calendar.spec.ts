import type { Locator, Page } from '@playwright/test';
import { expect, expectAccessible, test } from '@e2e/fixtures';

/** The example week with its first day closed: the one of the contract has no result yet. */
async function closeFirstDay(page: Page) {
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await real(input, init);
      const url = new URL(input instanceof Request ? input.url : String(input), location.href);
      if (!url.pathname.endsWith('/week') || !response.ok) return response;
      const week = (await response.json()) as {
        habits: { cells: { status: string; times_result: string | null }[] }[];
      };
      week.habits.forEach(({ cells: [first] }, index) => {
        if (first) Object.assign(first, { status: index ? 'failed' : 'target', times_result: null });
      });
      return new Response(JSON.stringify(week), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      });
    };
  });
}

/** Whether a panel shows whole, once its entrance has ended. */
async function expectWhole(panel: Locator) {
  await expect
    .poll(() => panel.evaluate((node) => node.scrollHeight - node.clientHeight))
    .toBeLessThanOrEqual(0);
  const box = await panel.boundingBox();
  const height = panel.page().viewportSize()?.height ?? 0;
  if (!box) throw new Error('The panel has no box');
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

test.describe('calendar, Week and Month tabs', () => {
  test('opens on the Week tab with accessible cells and navigates weeks', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Semana' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('group', { name: 'Semana' })).toContainText(/Semana \d+/);
    await expect(page.getByRole('table', { name: 'Cumplimiento por hábito y día' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Semana anterior' }).click();
    await expect(page).toHaveURL(/\/calendar\/week\/\d{4}-\d{2}-\d{2}$/);
  });

  test('opens a habit and a whole day in place, only to look at', async ({ page }) => {
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    await table.getByRole('rowheader').getByRole('button', { name: 'Drink water' }).click();
    const habit = page.getByRole('dialog', { name: 'Drink water' });
    await expect(habit.getByRole('link', { name: 'Ver detalle completo' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(habit).toBeHidden();
    await table
      .getByRole('button', { name: /^Ver el día: / })
      .first()
      .click();
    await expect(page.getByRole('dialog').getByRole('tab', { name: 'Implementar' })).toBeVisible();
    await expectAccessible(page);
    await expect(page).toHaveURL(/\/calendar$/);
  });

  test('explains how the week is worked out from the info button', async ({ page }) => {
    await page.goto('/calendar');
    const name = 'Cómo se calculan el día y la semana';
    const info = page.getByRole('button', { name, exact: true });
    await info.click();
    const guide = page.getByRole('dialog', { name });
    await expect(guide).toContainText('3 veces por semana');
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(guide).toBeHidden();
    await expect(info).toBeFocused();
  });

  test('explains each icon in the second tab of the info button', async ({ page }) => {
    await page.goto('/calendar');
    const name = 'Cómo se calculan el día y la semana';
    await page.getByRole('button', { name, exact: true }).click();
    const guide = page.getByRole('dialog', { name });
    await guide.getByRole('tab', { name: 'Qué significa cada icono' }).click();
    const icons = guide.getByRole('table', { name: /^Leer: / });
    await expect(icons).toBeVisible();
    await expect(icons).toContainText('Mapa de calor');
    await expectAccessible(page);
  });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
  ])
    test(`shows every explanation whole at ${viewport.width}x${viewport.height}`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'on a phone the explanation is a sheet that may scroll');
      await closeFirstDay(page);
      await page.setViewportSize(viewport);
      for (const path of ['/calendar', '/calendar/month/2026-11']) {
        await page.goto(path);
        const triggers = page
          .getByRole('main')
          .getByRole('button', { name: /^(Cómo se calcula|Qué es un día)/ });
        await expect(triggers.first()).toBeVisible();
        for (const trigger of await triggers.all()) {
          await trigger.click();
          const panel = page.getByRole('dialog');
          await expect(panel).toBeVisible();
          await expectWhole(panel);
          for (const tab of await panel.getByRole('tab').all()) {
            await tab.click();
            await expectWhole(panel);
          }
          await page.keyboard.press('Escape');
          await expect(panel).toBeHidden();
        }
      }
    });

  test('folds the rows of a group and unfolds them again', async ({ page }) => {
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    const habit = table.getByRole('button', { name: 'Drink water', exact: true });
    const group = table.getByRole('button', { name: 'Salud', exact: true });
    await expect(habit).toBeVisible();
    await group.click();
    await expect(habit).toHaveCount(0);
    await group.click();
    await expect(habit).toBeVisible();
    await expectAccessible(page);
  });

  test('leaves a day with no result blank, and opens it from its header', async ({ page }) => {
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    await expect(table.getByRole('button', { name: /^Ver el día: / }).first()).toBeVisible();
    await expect(table.getByRole('button', { name: /^Total del día, / })).toHaveCount(0);
    await expect(table.getByText(/^(Aún abierto|Aún no ha llegado)$/).first()).toBeAttached();
  });

  test('opens the habits behind a percentage', async ({ page }) => {
    await closeFirstDay(page);
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    await table
      .getByRole('button', { name: /^Total del día, / })
      .first()
      .click();
    const detail = page.getByRole('dialog', { name: /^Total del día, / });
    await expect(detail.getByRole('table')).toContainText('Drink water');
    await expect(detail.getByRole('table')).toContainText('No cumplido');
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
  });

  test('shows the detail of a period of the trend chart under the pointer', async ({ page }) => {
    await page.goto('/calendar');
    const chart = page.getByRole('img', { name: 'Cumplimiento por implementar' });
    await chart.scrollIntoViewIfNeeded();
    const bubble = chart.locator('[data-part="tooltip"]');
    await expect(bubble).toBeHidden();
    await chart.hover();
    await expect(bubble).toContainText(/\d+ de \d+ cumplidos/);
    await expect(bubble).toContainText(/mínimo/i);
    await page.mouse.move(0, 0);
    await expect(bubble).toBeHidden();
    await expect(page.getByText(/^Mínimo 90/).first()).toBeVisible();
  });

  test('keeps the old week links working', async ({ page }) => {
    await page.goto('/week/2026-11-09');
    await expect(page).toHaveURL(/\/calendar\/week\/2026-11-09$/);
    await expect(page.getByRole('table', { name: 'Cumplimiento por hábito y día' })).toBeVisible();
  });

  test('moves through the month with the keyboard and opens the day detail', async ({ page }) => {
    await page.goto('/calendar/2026-11');
    await expect(page).toHaveURL(/\/calendar\/month\/2026-11$/);
    const grid = page.getByRole('grid');
    await expect(grid).toBeVisible();
    await expectAccessible(page);
    const focusable = grid.locator('button[tabindex="0"]');
    await focusable.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/calendar\/month\/2026-11-\d{2}$/);
  });
});
