import { expect, test } from '@e2e/fixtures';
import { start } from '@e2e/no-scroll';
import type { Page } from '@playwright/test';
import examples from '../src/mocks/examples.gen.json' with { type: 'json' };

/**
 * No page of the habit form scrolls, in both languages: 360x640 in the mobile project, where it
 * rises from the bottom edge, and 1280x720 in the desktop one, where it is a centered card. Its
 * height is the one of the page, up to a limit. Next stays disabled until the page is complete.
 */

const habit = examples.getHabit.responses['200'];
const dialogOf = (page: Page) => page.getByRole('dialog');
const submit = (page: Page) => dialogOf(page).locator('button[type=submit]');
const nextPart = (page: Page) =>
  dialogOf(page).getByRole('button', { name: /^(Parte siguiente|Next part)$/ });

/** How far a box of the dialog goes past what it shows, down or to the side. */
async function fits(page: Page, step: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  // Past the change of height of the card, and any late layout.
  await page.waitForTimeout(300);
  await dialogOf(page).evaluate((dialog) =>
    Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished)),
  );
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

/** On the wide card a page is never split in parts: the tallest one fits in its limit. */
async function whole(page: Page, step: string): Promise<void> {
  if (test.info().project.name !== 'mobile') await expect.soft(nextPart(page), step).toHaveCount(0);
}

/** Every page from here to the last one. */
async function walk(page: Page, from: string): Promise<void> {
  for (let index = 1; index < 20; index += 1) {
    await fits(page, `${from}, page ${String(index)}`);
    await whole(page, `${from}, page ${String(index)}`);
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

  test(`the reminder and its button share a row on the card ${lang}`, async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'A phone has no room for both');
    await start(page, lang);
    await page.goto('/habits/new');
    await pickWater(page);
    await dialogOf(page).getByRole('textbox').first().fill('Tomar agua');
    const time = dialogOf(page).locator('input[type=time]');
    while (!(await time.isVisible())) await submit(page).click();
    const add = dialogOf(page).getByRole('button', {
      name: /^(Agregar recordatorio|Add reminder)$/,
    });
    const [field, button] = [await time.boundingBox(), await add.boundingBox()];
    expect(button?.x).toBeGreaterThan((field?.x ?? 0) + (field?.width ?? 0));
    expect(Math.abs((button?.y ?? 0) - (field?.y ?? 0))).toBeLessThanOrEqual(2);
    expect(field?.width).toBeGreaterThan(button?.width ?? 0);
  });

  test(`every frequency fits ${lang}`, async ({ page }) => {
    await start(page, lang);
    await page.goto('/habits/new');
    await pickWater(page);
    await dialogOf(page).getByRole('textbox').first().fill('Tomar agua');
    // The wide card has fewer pages than the phone before the frequency.
    const weekly = dialogOf(page).getByRole('button', { name: /^(Semanal|Weekly)$/ });
    while (!(await weekly.isVisible())) await submit(page).click();
    const back = dialogOf(page).getByRole('button', { name: /^(Atrás|Back)$/ });
    const pageAndNext = async (name: string) => {
      await fits(page, name);
      await whole(page, name);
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

  test(`the goal and five labels of a calendar habit fit ${lang}`, async ({ page }, info) => {
    const [goal] = examples.listGoals.responses['200'];
    const [label] = examples.listLabels.responses['200'].results;
    const [series] = examples.listCalendarSeries.responses['200'].results;
    // Five labels take two rows of the card.
    const others = [
      ['Trabajo', 'Work'],
      ['Familia', 'Family'],
      ['Estudio', 'Study'],
      ['Viajes', 'Travel'],
    ].map(([name, name_alt], index) => ({
      ...label,
      id: `5c3d2e1f-0a9b-4c8d-b7e6-f5a4b3c2d1e${String(index + 1)}`,
      name,
      name_alt,
    }));
    await start(page, lang, {
      responses: {
        '/goals': [goal],
        '/labels': { count: 5, next: null, previous: null, results: [label, ...others] },
        '/calendar/series': {
          count: 1,
          next: null,
          previous: null,
          results: [{ ...series, held_by: habit.id }],
        },
        [`/habits/${habit.id}`]: {
          ...habit,
          subcategory: 'id-health.physical.hydration',
          link_type: 'calendar',
          calendar_series: series?.id,
          goal: goal?.id,
          label: label?.id,
          unit: 'minutes',
          serving: null,
          repeatable: false,
        },
      },
    });
    await page.goto(`/habits/${habit.id}/edit`);
    await dialogOf(page).getByRole('textbox').first().waitFor();
    if (info.project.name !== 'mobile') {
      const goalField = dialogOf(page).getByRole('combobox', { name: /^(Meta|Goal)/ });
      const labels = dialogOf(page).getByRole('group', { name: /^(Etiqueta|Label)$/ });
      const description = dialogOf(page).getByRole('textbox', {
        name: /^(Descripción|Description)/,
      });
      await expect(labels.getByRole('button', { name: /^(Viajes|Travel)$/ })).toBeVisible();
      await fits(page, 'calendar edit, name');
      const [left, right, below] = [
        await description.boundingBox(),
        await goalField.boundingBox(),
        await labels.boundingBox(),
      ];
      expect(right?.x).toBeGreaterThanOrEqual((left?.x ?? 0) + (left?.width ?? 0));
      expect(Math.abs((right?.y ?? 0) - (left?.y ?? 0))).toBeLessThanOrEqual(1);
      expect(below?.y).toBeGreaterThanOrEqual((left?.y ?? 0) + (left?.height ?? 0));
      expect(below?.width).toBeGreaterThan((left?.width ?? 0) + (right?.width ?? 0));
      await whole(page, 'calendar edit, name');
    }
    const next = dialogOf(page).getByRole('button', { name: /^(Siguiente|Next)$/ });
    for (let index = 1; index < 20; index += 1) {
      await fits(page, `calendar edit, page ${String(index)}`);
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
