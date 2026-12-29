import { expect, test } from '@e2e/fixtures';
import { start } from '@e2e/no-scroll';
import type { Page } from '@playwright/test';
import examples from '../src/mocks/examples.gen.json' with { type: 'json' };

/**
 * No page of the habit form scrolls, in both languages: 360x640 in the mobile project, where it
 * takes the whole screen, and 1280x720 in the desktop one, where it is a centered card. Next stays
 * disabled until the page is complete.
 */

const habit = examples.getHabit.responses['200'];
const dialogOf = (page: Page) => page.getByRole('dialog');
const submit = (page: Page) => dialogOf(page).locator('button[type=submit]');
const nextPart = (page: Page) =>
  dialogOf(page).getByRole('button', { name: /^(Parte siguiente|Next part)$/ });

/** How far a box of the dialog goes past what it shows, down or to the side. */
async function fits(page: Page, step: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const past = await dialogOf(page).evaluate((dialog) =>
    Math.max(
      ...[dialog, ...dialog.querySelectorAll('*')]
        .filter((item) => /auto|scroll/.test(getComputedStyle(item).overflowY))
        .map((item) =>
          Math.max(item.scrollHeight - item.clientHeight, item.scrollWidth - item.clientWidth),
        ),
    ),
  );
  expect.soft(past, step).toBeLessThanOrEqual(0);
}

/** Picks hydration, the subcategory with most fields, and goes on to the name. */
async function pickWater(page: Page): Promise<void> {
  await dialogOf(page)
    .getByRole('button', { name: /Salud|Health/ })
    .first()
    .click();
  await dialogOf(page)
    .getByRole('button', { name: /Física|Physical/ })
    .click();
  const water = dialogOf(page).getByRole('radio', { name: /Hidratación|Hydration/ });
  while (!(await water.isVisible())) await nextPart(page).click();
  await water.click();
  await submit(page).click();
}

/** Every page from here to the last one. */
async function walk(page: Page, from: string): Promise<void> {
  for (let index = 1; index < 20; index += 1) {
    await fits(page, `${from}, page ${String(index)}`);
    if (await submit(page).locator('.lucide-check').count()) return;
    await submit(page).click();
  }
  throw new Error('The form has no last page');
}

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 360, height: 640 } : { width: 1280, height: 720 },
  );
});

for (const lang of ['es', 'en'] as const) {
  test(`a new habit fits and opens step by step ${lang}`, async ({ page }) => {
    await start(page, lang);
    await page.goto('/habits/new');
    const areas = dialogOf(page).getByRole('button', { name: /Salud|Health/ });
    await areas.first().waitFor();
    await fits(page, 'areas');
    await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
    await areas.first().click();
    await fits(page, 'categories');
    await dialogOf(page)
      .getByRole('button', { name: /Física|Physical/ })
      .click();
    await fits(page, 'subcategories');
    const water = dialogOf(page).getByRole('radio', { name: /Hidratación|Hydration/ });
    while (!(await water.isVisible())) {
      await nextPart(page).click();
      await fits(page, 'subcategories, next part');
    }
    await water.click();
    await expect(submit(page)).not.toHaveAttribute('aria-disabled', 'true');
    await submit(page).click();

    const title = dialogOf(page).getByRole('textbox').first();
    await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
    await title.fill('123');
    await title.blur();
    await fits(page, 'name, wrong');
    await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
    await title.fill(lang === 'es' ? 'Tomar agua' : 'Drink water');
    await walk(page, 'new');
  });

  test(`every frequency fits ${lang}`, async ({ page }) => {
    await start(page, lang);
    await page.goto('/habits/new');
    await pickWater(page);
    await dialogOf(page).getByRole('textbox').first().fill('Tomar agua');
    for (let index = 0; index < 3; index += 1) await submit(page).click();
    const back = dialogOf(page).locator('button:has(.lucide-chevron-left)');
    const pageAndNext = async (name: string) => {
      await fits(page, name);
      await submit(page).click();
      await fits(page, `${name}, next`);
      await back.click();
    };
    await dialogOf(page)
      .getByRole('button', { name: /^(Semanal|Weekly)$/ })
      .click();
    await pageAndNext('weekly');
    await dialogOf(page)
      .getByRole('button', { name: /^(Mensual|Monthly)$/ })
      .click();
    for (let mode = 0; mode < 4; mode += 1) {
      await dialogOf(page).getByRole('combobox').first().click();
      await page.getByRole('option').nth(mode).click();
      await pageAndNext(`monthly ${String(mode)}`);
    }
  });

  test(`a habit in edition fits ${lang}`, async ({ page }) => {
    await start(page, lang, {
      responses: {
        [`/habits/${habit.id}`]: { ...habit, subcategory: 'id-health.physical.hydration' },
      },
    });
    await page.goto(`/habits/${habit.id}/edit`);
    await dialogOf(page).getByRole('textbox').first().waitFor();
    const next = dialogOf(page).getByRole('button', { name: /^(Siguiente|Next)$/ });
    for (let index = 1; index < 20; index += 1) {
      await fits(page, `edit, page ${String(index)}`);
      if ((await next.count()) === 0) return;
      await next.click();
    }
  });

  test(`the series of a calendar habit fits ${lang}`, async ({ page }) => {
    const [series] = examples.listCalendarSeries.responses['200'].results;
    const results = Array.from({ length: 12 }, (_, index) => ({
      ...series,
      id: `d18d9fa0-1c2e-4fd0-8b5c-6d7e8f9a0b${String(index + 10)}`,
      title: `Serie ${String(index + 1)}`,
      held_by: null,
    }));
    await start(page, lang, {
      responses: {
        '/calendar/series': { count: 12, next: null, previous: null, results },
        [`/habits/${habit.id}`]: {
          ...habit,
          subcategory: 'id-health.physical.hydration',
          link_type: 'calendar',
          calendar_series: null,
          calendar_link_broken: true,
          unit: 'minutes',
          serving: null,
          repeatable: false,
        },
      },
    });
    await page.goto(`/habits/${habit.id}/edit`);
    await dialogOf(page).getByRole('radio').first().waitFor();
    await fits(page, 'series');
  });
}
