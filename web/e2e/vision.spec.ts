import type { Locator } from '@playwright/test';
import { expect, expectAccessible, test } from '@e2e/fixtures';

const GUITAR = '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';

test.describe('plan the year (flow 21)', () => {
  test.beforeEach(async ({ page }) => {
    // The first quarter of the example is in its planning window.
    await page.clock.setFixedTime(new Date('2026-12-30T15:00:00Z'));
  });

  test('adds an achievement to the board', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await expect(page.getByRole('region', { name: 'Mi visión para 2027' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Añadir objetivo' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nuevo objetivo' });
    const next = dialog.getByRole('button', { name: 'Siguiente', exact: true });
    const nextPart = dialog.getByRole('button', { name: 'Parte siguiente' });
    // A step that does not fit goes in parts, which are more on a phone.
    const reach = async (field: Locator) => {
      await expect(async () => {
        if (await field.isVisible()) return;
        const part = (await nextPart.isVisible()) && (await nextPart.isEnabled());
        await (part ? nextPart : next).click();
        await expect(field).toBeVisible({ timeout: 1000 });
      }).toPass();
      return field;
    };
    await dialog.getByRole('textbox', { name: /^Título/ }).fill('Conocer el mar');
    await dialog.getByRole('combobox', { name: /Área/ }).click();
    await page.getByRole('option', { name: 'Ocio' }).click();
    await (
      await reach(dialog.getByRole('radio', { name: /Experiencia o logro/ }))
    ).check({
      force: true,
    });
    await expectAccessible(page);
    const write = async (name: string | RegExp, text: string) => {
      await (await reach(dialog.getByRole('textbox', { name }))).fill(text);
      await expectAccessible(page);
    };
    await write(/^Cómo lo verificas/, 'Una foto en la playa');
    await write(/^Con qué cuentas/, 'Dos semanas libres');
    await write(/^Por qué importa/, 'Nunca lo he visto');
    await write('Primer trimestre', 'Reserva confirmada');
    await (await reach(dialog.getByRole('button', { name: 'Guardar objetivo' }))).click();
    await expect(dialog).toBeHidden();
    // It starts in the first column, which a phone shows once chosen.
    const column = page.getByRole('radio', { name: /^Por empezar/ });
    if (await column.isVisible()) await column.check({ force: true });
    await page.getByRole('link', { name: 'Conocer el mar' }).click();
    await expect(page.getByRole('dialog', { name: 'Conocer el mar' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('link', { name: 'Ver detalle completo' }).click();
    await expect(page.getByText('Reserva confirmada', { exact: true })).toBeVisible();
    await expectAccessible(page);
  });

  test('adds an image to an objective with its title and its description', async ({ page }) => {
    await page.goto('/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Añadir imagen' }).click();
    await (await chooser).setFiles('public/brands/icon-192.png');
    const dialog = page.getByRole('dialog', { name: 'Añadir imagen' });
    await dialog.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(dialog.getByText('Escribe el título de la imagen.')).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('textbox', { name: /^Título/ }).fill('Mi rincón');
    await dialog.getByRole('textbox', { name: /^Descripción/ }).fill('Con la luz de la tarde');
    await dialog.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#main').getByText('Con la luz de la tarde')).toBeVisible();
    await expectAccessible(page);
  });

  test('moves an objective from its menu and by dragging it (flow 27)', async ({ page }) => {
    await page.goto('/vision?year=2027');
    const column = (name: string) => page.getByRole('region', { name, exact: true });
    const card = page
      .getByRole('tabpanel', { name: 'Tablero' })
      .getByRole('link', { name: 'Comprar una guitarra' });
    await page.getByRole('button', { name: 'Mover Comprar una guitarra' }).click();
    await expectAccessible(page);
    await page.getByRole('menuitem', { name: 'Mover a Por empezar' }).click();
    await expect(column('Por empezar').getByRole('link')).toBeVisible();
    await expect(page.getByText('Comprar una guitarra: Por empezar, 1 de 1')).toBeAttached();
    // A phone shows one column, so there is nowhere to drag it.
    if (await page.getByRole('radio', { name: /^Por empezar/ }).isVisible()) return;
    await card.dragTo(column('En curso'));
    await expect(column('En curso').getByRole('link')).toBeVisible();
    await card.dragTo(column('Logrado'));
    // It is not met: it goes back to its column and a notice says how far it is.
    await expect(page.getByText(/^Todavía no se cumple: llevas/)).toBeVisible();
    await expect(column('En curso').getByRole('link')).toBeVisible();
    await expect(column('Logrado').getByRole('link')).toBeHidden();
  });

  test('plans an open quarter with its goal', async ({ page }) => {
    await page.goto(GUITAR);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Comprar una guitarra' }),
    ).toBeVisible();
    await expectAccessible(page);
    const plan = page.getByRole('button', { name: 'Más acciones: Primer trimestre' });
    await plan.click();
    await page.getByRole('menuitem', { name: 'Vincular hábitos' }).click();
    await expect(page.getByRole('dialog', { name: 'Vincular hábitos' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    // An objective of a quarter is created at least 48 hours before it starts (R34).
    await page.clock.setFixedTime(new Date('2026-12-28T15:00:00Z'));
    await page.reload();
    await plan.click();
    await page.getByRole('menuitem', { name: 'Hacerlo principal' }).click();
    await expect(
      page.getByText(/Viene de tu objetivo del trimestre: Comprar una guitarra/),
    ).toBeVisible();
    await expectAccessible(page);
  });

  test('gives a period without an objective the value of an even split', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('button', { name: 'Completar periodos' }).click();
    const dialog = page.getByRole('dialog', { name: 'Completar periodos' });
    const left = dialog.getByText(/^Quedan? \d+ periodos? sin objetivo/);
    const before = await left.textContent();
    await expect(dialog.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(left).not.toHaveText(before ?? '');
  });

  test('completes at once every missing period an objective reaches', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('button', { name: 'Completar todos' }).click();
    const dialog = page.getByRole('dialog', { name: 'Completar todos' });
    await expect(dialog.getByRole('spinbutton').first()).not.toHaveValue('');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: /^Guardar \d+ periodos?$/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/^\d+ periodos? completados?\.$/)).toBeVisible();
  });

  test('sees the year by quarters and opens one (flow 28)', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('tab', { name: 'Año' }).click();
    const table = page.getByRole('table');
    await expect(table.getByRole('link', { name: 'Comprar una guitarra' })).toBeVisible();
    await expectAccessible(page);
    await table.getByRole('link', { name: 'T1, Primer trimestre' }).click();
    await expect(page).toHaveURL(/view=plan&quarter=1/);
  });

  test('filters the board by how each objective is going', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('button', { name: 'Filtrar' }).click();
    const sheet = page.getByRole('dialog', { name: 'Filtrar objetivos' });
    await sheet.getByRole('combobox', { name: /^Cómo va/ }).click();
    await page.getByRole('option', { name: /^Descartados \(\d+\)$/ }).click();
    await page.keyboard.press('Escape');
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Aplicar' }).click();
    await page.getByRole('button', { name: 'Cómo va: Descartados' }).click();
    await expect(page.getByRole('button', { name: 'Filtrar', exact: true })).toBeVisible();
  });

  test('sees what each objective has in a quarter and opens one', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('tab', { name: 'Trimestre' }).click();
    await expect(page).toHaveURL(/view=plan&quarter=1/);
    const list = page.getByRole('region', { name: /^Otros objetivos del trimestre/ });
    await expect(list.getByRole('link', { name: 'Comprar una guitarra' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Filtrar' }).click();
    await expect(page.getByRole('dialog', { name: 'Filtrar objetivos' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await list
      .getByRole('button', { name: /^Primer trimestre: / })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: /^Primer trimestre: / })).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe('review the quarter (flow 25)', () => {
  test('decides about an objective from the banner', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-04-05T15:00:00Z'));
    await page.goto('/vision');
    await page.getByRole('button', { name: 'Empezar la revisión' }).click();
    const dialog = page.getByRole('dialog', { name: 'Revisión del trimestre' });
    await expect(dialog.getByText('Periodos no logrados')).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Empezar la revisión' }).click();
    // What does not fit goes in parts, more of them on a phone.
    const reach = async (name: string) => {
      const target = dialog.getByRole('radio', { name });
      const next = dialog.getByRole('button', { name: 'Parte siguiente' });
      await expect(dialog.getByText('Objetivo 1 de 1')).toBeAttached();
      while (!(await target.isVisible()) && (await next.isVisible())) await next.click();
      return target;
    };
    await (await reach('Ajustarlo')).check({ force: true });
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Elegir cómo' }).click();
    await expect(dialog.getByText('¿Cómo lo ajustas?')).toBeAttached();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Atrás' }).click();
    await (await reach('Seguir igual')).check({ force: true });
    await dialog.getByRole('button', { name: 'Guardar decisión' }).click();
    await expect(dialog.getByText('Revisión completa')).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Cerrar' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Visión');
  });

  test('opens from its address over the vision of its year and survives a reload', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2027-04-05T15:00:00Z'));
    await page.goto('/vision/review/2027/1');
    const dialog = page.getByRole('dialog', { name: 'Revisión del trimestre' });
    await dialog.getByRole('button', { name: 'Empezar la revisión' }).click();
    await expect(dialog.getByText('Objetivo 1 de 1')).toBeVisible();
    await expect(page).toHaveURL(/\/vision\?year=2027$/);
    await page.reload();
    await expect(dialog.getByText('Objetivo 1 de 1')).toBeVisible();
  });
});

test.describe('the balance of the year (flow 28)', () => {
  test('writes what was learned beside the figures', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-12-10T15:00:00Z'));
    await page.goto('/vision/2027/balance');
    const figures = page.getByRole('region', { name: 'Cómo fue el año' });
    const learned = page.getByRole('region', { name: 'Lo que aprendiste' });
    await expect(figures.getByRole('progressbar', { name: 'Avance del año' })).toBeVisible();
    await expectAccessible(page);

    const left = await figures.boundingBox();
    const right = await learned.boundingBox();
    if (!left || !right) throw new Error('The first row is not on the page');
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      expect(right.y).toBe(left.y);
      expect(right.x).toBeGreaterThan(left.x + left.width);
    } else expect(right.y).toBeGreaterThan(left.y);

    await learned.getByRole('textbox').fill('Empezar por poco');
    await learned.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Balance guardado.')).toBeVisible();

    await page.getByRole('button', { name: 'Pasar a 2028: Comprar una guitarra' }).click();
    await expect(page.getByRole('dialog', { name: 'Pasar a 2028' })).toBeVisible();
    await expectAccessible(page);
  });
});
