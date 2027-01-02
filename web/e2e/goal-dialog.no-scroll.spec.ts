import { expect, test } from '@e2e/fixtures';
import { goalHabits, start } from '@e2e/no-scroll';
import type { Page } from '@playwright/test';
import examples from '../src/mocks/examples.gen.json' with { type: 'json' };

/**
 * No step of the goal form scrolls, in both languages: 360x640 in the mobile project, where it
 * rises from the bottom edge, and 1280x720 in the desktop one, where it is a centered card of
 * 640 by 560 px on every step, so its buttons never move.
 */

const dialogOf = (page: Page) => page.getByRole('dialog');

/** How far a box of the dialog goes past what it shows, down or to the side. */
async function fits(page: Page, step: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  // Past the change of height of the card; a late layout, such as a message that fades in, counts.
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
  // On the card nothing goes in parts either: a step that needs them has to be split.
  if ((page.viewportSize()?.width ?? 0) < 768) return;
  const box = await dialogOf(page).boundingBox();
  const size = [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
  expect.soft(size, `${step}, size`).toEqual([640, 560]);
  await expect.soft(dialogOf(page).locator('[data-part=parts]'), `${step}, parts`).toHaveCount(0);
}

const submit = (page: Page) => dialogOf(page).locator('button[type=submit]').click();
const back = (page: Page) =>
  dialogOf(page).locator('button:has(.lucide-chevron-left)').last().click();
const long = 'Correr una carrera de diez kilómetros sin parar antes de que termine el año nuevo';

async function choose(page: Page, field: number, option: number): Promise<void> {
  await dialogOf(page).getByRole('combobox').nth(field).click();
  await page.getByRole('option').nth(option).click();
}

/** Opens the search of habits, tries a name that no habit has and chooses three of the list. */
async function chooseHabits(page: Page): Promise<void> {
  await dialogOf(page).getByRole('combobox').click();
  // On a phone the list is a sheet over the form, with a field of its own.
  const search = page.getByRole('combobox').last();
  const options = page.getByRole('option');
  await options.first().waitFor();
  await search.fill('zzz');
  await expect(options).toHaveCount(0);
  await search.fill('');
  for (const index of [0, 1, 2]) await options.nth(index).click();
  await search.press('Escape');
  await expect(options).toHaveCount(0);
  await expect(dialogOf(page)).toHaveCount(1);
}

async function fillGoal(page: Page): Promise<void> {
  await dialogOf(page).locator('input:not([type=date])').first().fill(long.slice(0, 80));
  await submit(page);
  await fits(page, 'reason');
  const texts = dialogOf(page).locator('textarea');
  await texts.nth(0).focus();
  await texts.nth(1).focus();
  await texts.nth(0).focus();
  await fits(page, 'reason, both missing');
  await texts.nth(0).fill('Quiero sentirme fuerte');
  await texts.nth(1).fill('El registro oficial de la carrera');
}

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 360, height: 640 } : { width: 1280, height: 720 },
  );
});

for (const lang of ['es', 'en'] as const) {
  test(`a new goal fits ${lang}`, async ({ page }) => {
    await start(page, lang, { responses: goalHabits });
    await page.goto('/goals/new?horizon=monthly');
    await dialogOf(page).locator('button:has(.lucide-shopping-bag)').waitFor();
    await fits(page, 'period, locked');
    await dialogOf(page).getByRole('radio').nth(0).click();
    await fits(page, 'period');
    await submit(page);
    await dialogOf(page).getByRole('combobox').first().waitFor();
    await fits(page, 'place');
    await choose(page, 1, 0);
    await fits(page, 'place, no category');
    await choose(page, 2, 0);
    await submit(page);

    const title = dialogOf(page).locator('input:not([type=date])').first();
    await fits(page, 'goal');
    await title.fill('123');
    await title.blur();
    await fits(page, 'goal, only digits');
    await title.fill('');
    await title.blur();
    await fits(page, 'goal, no title');
    await fillGoal(page);
    await submit(page);

    await dialogOf(page).getByRole('combobox').waitFor();
    await fits(page, 'habits');
    await chooseHabits(page);
    await expect(dialogOf(page).getByRole('button', { name: /^(Quitar|Remove) / })).toHaveCount(3);
    await fits(page, 'habits, three chosen');
    await submit(page);

    // A metric of the result, then one of a habit, then the list of five.
    const numbers = dialogOf(page).locator('input[type=number]');
    await fits(page, 'metric');
    await choose(page, 0, 1);
    await dialogOf(page).getByRole('textbox').first().fill('Kilómetros por semana');
    for (const index of [0, 1, 2]) await numbers.nth(index).fill('9');
    await fits(page, 'metric, wrong order');
    await numbers.nth(0).fill('');
    await numbers.nth(0).blur();
    await fits(page, 'metric, missing number');
    for (const [index, value] of ['0', '15', '25'].entries()) await numbers.nth(index).fill(value);
    for (let count = 2; count <= 5; count += 1) {
      await dialogOf(page).locator('button:has(.lucide-plus)').click();
      await dialogOf(page).getByRole('radio').nth(1).click();
      await dialogOf(page).getByRole('textbox').first().fill(long.slice(0, 80));
      await choose(page, 0, 0);
      await choose(page, 1, 0);
      await numbers.nth(0).fill('60');
      await numbers.nth(1).fill('50');
      await fits(page, `habit metric ${String(count)}, wrong order`);
      await numbers.nth(1).fill('80');
      await dialogOf(page).locator('button:has(.lucide-list)').click();
      await fits(page, `${String(count)} metrics`);
    }
    await back(page);
    await fits(page, 'habits, back');
  });

  test(`a full period fits ${lang}`, async ({ page }) => {
    const [goal] = examples.listGoals.responses['200'];
    await start(page, lang, {
      responses: {
        ...goalHabits,
        '/goals/locks': [],
        '/goals': ['a', 'b', 'c'].map((id) => ({ ...goal, id })),
      },
    });
    await page.goto('/goals/new?horizon=monthly');
    // On a phone it can be in the second part, which stays in the page unseen.
    await dialogOf(page).locator('button:has(.lucide-folder-open)').waitFor({ state: 'attached' });
    await fits(page, 'period, full');
  });

  test(`a goal in edition and a sub-goal fit ${lang}`, async ({ page }) => {
    const id = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
    await start(page, lang, { responses: goalHabits });
    await page.goto(`/goals/${id}/edit`);
    await dialogOf(page).locator('input:not([type=date])').first().waitFor();
    await fits(page, 'edit, goal');
    await fillGoal(page);
    await submit(page);
    await fits(page, 'edit, place');
    await page.goto(`/goals/new?subgoal_of_id=${id}`);
    await dialogOf(page).getByRole('combobox').waitFor();
    await fits(page, 'sub-goal, goal with its category');
  });
}
