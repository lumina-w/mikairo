import type { Locator, Page } from '@playwright/test';
import { expect, expectAccessible, test } from '@e2e/fixtures';
import { start } from '@e2e/no-scroll';
import examples from '../src/mocks/examples.gen.json' with { type: 'json' };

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
        if (first)
          Object.assign(first, { status: index ? 'failed' : 'target', times_result: null });
      });
      return new Response(JSON.stringify(week), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      });
    };
  });
}

const LONG = {
  es: 'Caminar treinta minutos después del almuerzo sin mirar el celular',
  en: 'Walk for thirty minutes after lunch without looking at the phone',
};
const AREAS = {
  es: ['Relaciones, familia y comunidad cercana', 'Administración del hogar y las finanzas'],
  en: ['Relationships, family and close community', 'Household administration and finances'],
};
const STATUSES = ['target', 'minimum', 'protected', 'failed', 'not_due'];

/** A week and a month whose days have long habits of two long areas in every result. */
function longDays(lang: 'es' | 'en') {
  const week = examples.getWeek.responses['200'];
  const month = examples.getCalendarMonth.responses['200'];
  const [tree] = examples.getLifeAreaTree.responses['200'];
  const [weekLine] = week.habits;
  const [monthLine] = month.habits;
  if (!tree || !weekLine || !monthLine) throw new Error('The examples of the contract are empty');
  const areas = ['health', 'work'].map((key, index) => ({
    ...tree,
    key,
    name_es: AREAS.es[index],
    name_en: AREAS.en[index],
    categories: tree.categories.map((category) => ({
      ...category,
      key: `${key}.long`,
      subcategories: category.subcategories.map((item) => ({
        ...item,
        id: `id-${key}`,
        category: `${key}.long`,
      })),
    })),
  }));
  const habits = STATUSES.flatMap((status, row) =>
    areas.map(({ key }, index) => ({
      status,
      habit: {
        ...weekLine.habit,
        id: `00000000-0000-4000-8000-0000000000${String(row * 2 + index + 10)}`,
        title: `${LONG[lang]} ${String(row * 2 + index + 1)}`,
        area: key,
        category: `${key}.long`,
        subcategory: `id-${key}`,
      },
    })),
  );
  return {
    '/life-areas/tree': areas,
    '/week': {
      ...week,
      habits: habits.map(({ habit, status }) => ({
        ...weekLine,
        habit,
        cells: weekLine.cells.map((cell) => ({ ...cell, status })),
      })),
    },
    '/calendar/month': {
      ...month,
      habits: habits.map(({ habit, status }) => ({
        ...monthLine,
        habit,
        statuses: [status],
      })),
    },
  };
}

/** What is wider than its place in the dialog of a day, and where its four results are. */
const measure = (dialog: Locator) =>
  dialog.evaluate((node) => {
    const wide = [node, ...node.querySelectorAll('*')].filter(
      (item) =>
        item.clientWidth > 1 &&
        item.scrollWidth - item.clientWidth > 1 &&
        !item.closest('.sr-only, thead'),
    );
    const cells = [...node.querySelectorAll('td')];
    const spilled = cells.flatMap((cell) => {
      const { left, right } = cell.getBoundingClientRect();
      return [...cell.querySelectorAll('li, button, span')].filter((item) => {
        const box = item.getBoundingClientRect();
        return box.width > 0 && (box.left < left - 1 || box.right > right + 1);
      });
    });
    return {
      problems: [...wide, ...spilled].map((item) => `${item.tagName} ${item.className}`),
      tops: new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().top))).size,
      widths: cells.map((cell) => cell.getBoundingClientRect().width),
    };
  });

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
    const day = page.getByRole('dialog', { name: /· Implementar$/ });
    await expect(day.getByRole('table')).toBeVisible();
    await expectAccessible(page);
    await day.getByRole('tab', { name: 'Bloques y sesiones' }).click();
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

  test('shows a figure on the seven days, and says why one is not final', async ({ page }) => {
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    await expect(table.getByRole('button', { name: /^Ver el día: / }).first()).toBeVisible();
    const days = table.getByRole('button', { name: /^Total del día, / });
    await expect(days).toHaveCount(7);
    await days.last().click();
    const detail = page.getByRole('dialog', { name: /· Implementar$/ });
    await expect(detail).toContainText(/aún no es el resultado final|no cuenta en el total/i);
    await expectAccessible(page);
  });

  test('opens the habits behind a percentage', async ({ page }) => {
    await closeFirstDay(page);
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    await table
      .getByRole('button', { name: /^Total del día, / })
      .first()
      .click();
    const detail = page.getByRole('dialog', { name: /· Implementar$/ });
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
    await expect(page.getByRole('dialog', { name: /· Implementar$/ })).toBeVisible();
  });

  test('shows the month and its days by the kind chosen', async ({ page }) => {
    await page.goto('/calendar/month/2026-11');
    await expect(page.getByRole('grid')).toBeVisible();
    await page.getByRole('tab', { name: 'Dejar' }).click();
    await expect(page.getByText('No hay hábitos por dejar este mes.')).toBeVisible();
    await expectAccessible(page);
    await page
      .getByRole('grid')
      .getByRole('button', { name: /8 de noviembre: / })
      .first()
      .click();
    const day = page.getByRole('dialog', { name: /· Dejar$/ });
    await expect(day).toContainText('No hay hábitos por dejar este día.');
    await expectAccessible(page);
  });

  test('shows the month as a list of weeks that open, and remembers it', async ({ page }) => {
    await page.goto('/calendar/month/2026-11');
    await page.getByRole('radio', { name: 'Lista' }).click();
    const table = page.getByRole('table', { name: 'Cumplimiento por semana y día' });
    await expect(table).toBeVisible();
    await expectAccessible(page);
    const week = table.getByRole('button', { name: /^Semana 45 · [^:]*$/ });
    await expect(week).toHaveAttribute('aria-expanded', 'false');
    await week.click();
    await expect(table.getByRole('button', { name: 'Drink water', exact: true })).toBeVisible();
    await expectAccessible(page);
    await page.reload();
    await expect(table).toBeVisible();
    await table.getByRole('button', { name: /^Ver el día: .*8 de noviembre/ }).click();
    await expect(page).toHaveURL(/\/calendar\/month\/2026-11-08$/);
    await expect(page.getByRole('dialog', { name: /· Implementar$/ })).toBeVisible();
  });

  for (const lang of ['es', 'en'] as const)
    for (const width of [360, 768, 1280])
      test(`fits the list of the month without moving the page sideways at ${width} px (${lang})`, async ({
        page,
        isMobile,
      }) => {
        test.skip(isMobile !== width < 768, 'each width runs once, on its kind of device');
        await page.setViewportSize({ width, height: 800 });
        await start(page, lang, {
          responses: longDays(lang),
          storage: { 'kairo.calendarOrganize': JSON.stringify({ month: 'list' }) },
        });
        await page.goto('/calendar/month/2026-11');
        const week = page.getByRole('button', {
          name: lang === 'es' ? /^Semana 45 · [^:]*$/ : /^Week 45 · [^:]*$/,
        });
        await week.click();
        await expect(week).toHaveAttribute('aria-expanded', 'true');
        await expect(
          page.getByRole('radio', { name: lang === 'es' ? 'Lista' : 'List' }),
        ).toBeInViewport();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(0);
      });

  for (const lang of ['es', 'en'] as const)
    for (const width of [360, 768, 1024, 1280])
      test(`fits the results of a day without scrolling sideways at ${width} px (${lang})`, async ({
        page,
        isMobile,
      }) => {
        test.skip(isMobile !== width < 768, 'each width runs once, on its kind of device');
        await page.setViewportSize({ width, height: 800 });
        await start(page, lang, { responses: longDays(lang) });
        for (const path of ['/calendar/month/2026-11-08', '/calendar/week/2026-11-09']) {
          await page.goto(path);
          if (path.includes('week'))
            await page
              .getByRole('button', { name: lang === 'es' ? /^Ver el día: / : /^See the day: / })
              .first()
              .click();
          const day = page.getByRole('dialog');
          await expect(day.getByRole('table')).toBeVisible();
          await expect(day.getByRole('cell')).toHaveCount(4);
          await expect.poll(async () => (await measure(day)).problems).toEqual([]);
          const { tops, widths } = await measure(day);
          // Side by side from 1024 px, all of the same width; one under another below.
          expect(tops).toBe(width >= 1024 ? 1 : 4);
          expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2);
        }
      });
});
