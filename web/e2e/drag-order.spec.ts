import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@e2e/fixtures';

const DEEP_WORK = '/habits/5b4c3d2e-1f0a-4987-a654-32fedcba9876';
/** A monthly goal of the example and a day of its month: once it ends it takes no more tasks. */
const GOAL_PLAN = '/goals/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d?tab=plan';
const GOAL_NOW = new Date('2026-12-10T15:00:00Z');

async function centerOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('nothing to drag to');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height };
}

/** Presses the handle and moves it over the target, without letting go. */
async function dragOver(page: Page, handle: Locator, target: Locator) {
  await handle.scrollIntoViewIfNeeded();
  const from = await centerOf(handle);
  const to = await centerOf(target);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, to.y + (to.y > from.y ? 4 : -4), { steps: 12 });
}

async function addTasks(page: Page, titles: string[]) {
  const dialog = page.getByRole('dialog', { name: 'Nueva tarea' });
  for (const title of titles) {
    await page.getByRole('button', { name: 'Añadir tarea' }).click();
    await dialog.getByRole('textbox', { name: /^Tarea/ }).fill(title);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('checkbox', { name: title })).toBeVisible();
  }
}

const handleOf = (page: Page, name: string) => page.getByRole('button', { name: `Mover ${name}` });

test.describe('ordering by dragging (flow 15, flow 22 step 4)', () => {
  test('drags a task over another, and Escape leaves it as it was', async ({ page }) => {
    await page.clock.setFixedTime(GOAL_NOW);
    await page.goto('/goals');
    await page.goto(GOAL_PLAN);
    await addTasks(page, ['Primera', 'Segunda', 'Tercera']);
    // The tab also lists the plans of the habits of the goal, below its own tasks.
    const boxes = page.getByRole('checkbox', { name: /^(Primera|Segunda|Tercera)$/ });
    const names = () =>
      boxes.evaluateAll((all) =>
        all.map((box) => (box as HTMLInputElement).labels?.[0]?.textContent.trim()),
      );

    await dragOver(page, handleOf(page, 'Tercera'), handleOf(page, 'Primera'));
    await expect.poll(names).toEqual(['Tercera', 'Primera', 'Segunda']);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(names).toEqual(['Primera', 'Segunda', 'Tercera']);

    await dragOver(page, handleOf(page, 'Tercera'), handleOf(page, 'Primera'));
    await page.mouse.up();
    await expect.poll(names).toEqual(['Tercera', 'Primera', 'Segunda']);
    await page.waitForTimeout(500);
    expect(await names()).toEqual(['Tercera', 'Primera', 'Segunda']);
  });

  test('drags an item of the plan of a habit into a section', async ({ page }) => {
    await page.goto(DEEP_WORK);
    await page.getByRole('tab', { name: 'Plan' }).click();
    const newItem = page.getByRole('textbox', { name: 'Nuevo elemento' });
    await newItem.fill('Leer el anexo');
    await newItem.press('Enter');
    const newStage = page.getByRole('textbox', { name: 'Nueva sección' });
    await newStage.fill('Revisión');
    await newStage.press('Enter');
    const heading = page.getByRole('heading', { name: /Revisión/ });
    await expect(heading).toBeVisible();

    await dragOver(page, handleOf(page, 'Leer el anexo'), heading);
    await page.mouse.up();
    await expect(
      page.getByRole('list', { name: 'Elementos de Revisión' }).getByText('Leer el anexo'),
    ).toBeVisible();
  });

  test('drags with a finger without scrolling the page', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'only on a touch screen');
    await page.clock.setFixedTime(GOAL_NOW);
    await page.goto('/goals');
    await page.goto(GOAL_PLAN);
    await addTasks(page, ['Primera', 'Segunda']);
    await handleOf(page, 'Segunda').scrollIntoViewIfNeeded();
    const from = await centerOf(handleOf(page, 'Segunda'));
    const to = await centerOf(handleOf(page, 'Primera'));
    const scroll = await page.evaluate(() => window.scrollY);
    const touch = await page.context().newCDPSession(page);
    const at = (y: number) => ({ touchPoints: [{ x: from.x, y }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', ...at(from.y) });
    for (let step = 1; step <= 10; step += 1) {
      const y = from.y + ((to.y - 4 - from.y) * step) / 10;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', ...at(y) });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByRole('checkbox').first()).toHaveAccessibleName('Segunda');
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  });
});
